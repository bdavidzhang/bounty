// ---------------------------------------------------------------------------
// Submission verification
//
// Decides whether a delivered Submission satisfies a Bounty's AcceptanceSpec.
//
// In production, verification dispatches the bounty's acceptance tests to CI
// (GitHub Actions) and reads back pass/fail. For this MVP we ship a PLUGGABLE
// verifier abstraction with a deterministic SIMULATED backend (the default),
// alongside a clearly-marked stub for the real GitHub Actions backend to be
// filled in later (see `GitHubActionsVerifier`).
//
// Selection is controlled by the CB_VERIFIER env var; anything other than
// "github" falls back to the simulated backend.
// ---------------------------------------------------------------------------

import type { Bounty, Submission, VerificationStatus } from "./types";

/** The result shape every verifier (and the public entrypoint) returns. */
export interface VerificationResult {
  status: VerificationStatus;
  detail: string;
}

/**
 * A pluggable verification backend. Implementations decide how to turn a
 * (bounty, submission) pair into a pass/fail/error outcome.
 */
export interface Verifier {
  /** Human-readable backend name, useful for logging/telemetry. */
  name: string;
  run(bounty: Bounty, submission: Submission): Promise<VerificationResult>;
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/**
 * Simple, dependency-free string hash → non-negative 32-bit integer.
 * Deterministic: the same input always yields the same output. (djb2 variant.)
 */
export function stableHash(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    // hash * 33 + charCode, kept in 32-bit range via bit ops.
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  // Coerce to an unsigned 32-bit integer so callers get a stable non-negative int.
  return hash >>> 0;
}

/** Matches a canonical GitHub pull request URL: https://github.com/<owner>/<repo>/pull/<n> */
const GITHUB_PR_URL =
  /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+$/;

/** True when `url` looks like a GitHub pull request URL. */
function isGitHubPrUrl(url: string): boolean {
  return GITHUB_PR_URL.test(url.trim());
}

// A small pool of plausible "failing thing" descriptions. The specific one is
// chosen deterministically from the hash so failures look varied but stable.
const FAILURE_REASONS = [
  "type check reported errors",
  "an integration test timed out",
  "a snapshot assertion mismatched",
  "the lint step exited non-zero",
  "a required edge-case test threw",
  "coverage dropped below threshold",
] as const;

// ---------------------------------------------------------------------------
// SimulatedVerifier — the deterministic default backend
// ---------------------------------------------------------------------------

/**
 * Deterministic, demoable verifier. The SAME (bounty, submission) always
 * produces the SAME result — no randomness. The outcome is derived purely from
 * a stable hash of `submission.prUrl + bounty.acceptance.testCommand`.
 *
 * Rules:
 *  - Non-GitHub-PR urls → "error".
 *  - Otherwise ~80% of valid PRs → "passed", ~20% → "failed", split by the
 *    hash modulo so it is fully deterministic.
 */
export class SimulatedVerifier implements Verifier {
  readonly name = "simulated";

  async run(
    bounty: Bounty,
    submission: Submission,
  ): Promise<VerificationResult> {
    if (!isGitHubPrUrl(submission.prUrl)) {
      return {
        status: "error",
        detail: "Not a valid GitHub pull request URL.",
      };
    }

    const testCommand = bounty.acceptance.testCommand;
    const hash = stableHash(submission.prUrl + (testCommand ?? ""));

    // Deterministic 80/20 split: 4 of every 5 hash buckets pass.
    const passed = hash % 5 !== 0;

    if (passed) {
      return {
        status: "passed",
        detail: `✓ ${
          testCommand ?? "acceptance checks"
        } passed (simulated CI run #${hash})`,
      };
    }

    // Vary the failing detail deterministically by hash.
    const reason = FAILURE_REASONS[hash % FAILURE_REASONS.length];
    const failedCount = (hash % 3) + 1; // 1–3 failing checks
    return {
      status: "failed",
      detail: `✗ ${failedCount} of 14 acceptance checks failed: ${reason}`,
    };
  }
}

// ---------------------------------------------------------------------------
// GitHubActionsVerifier — real backend (STUB, not yet implemented)
// ---------------------------------------------------------------------------

/**
 * Real CI-backed verifier. NOT YET IMPLEMENTED.
 *
 * In production this backend would, on `run`:
 *   1. Dispatch a GitHub Actions workflow (via the Actions API / repository
 *      dispatch) that checks out `submission.prUrl` against
 *      `bounty.acceptance.targetRepoUrl` and executes
 *      `bounty.acceptance.testCommand`.
 *   2. Await the workflow completion (typically via a CI webhook that resolves
 *      a pending verification — see DESIGN.md Phase 2).
 *   3. Map the workflow conclusion (success/failure/cancelled/timed_out) to a
 *      VerificationStatus and summarize the job logs into `detail`.
 *
 * Until that pipeline is wired up, constructing this verifier is allowed but
 * `run` throws so misconfiguration is loud rather than silently wrong.
 */
export class GitHubActionsVerifier implements Verifier {
  readonly name = "github-actions";

  // Constructor stub. A real implementation would accept CI credentials /
  // configuration (e.g. a token, workflow id, webhook secret) here.
  constructor() {
    // no-op stub
  }

  async run(
    _bounty: Bounty,
    _submission: Submission,
  ): Promise<VerificationResult> {
    throw new Error(
      "GitHubActionsVerifier not yet configured — set up a CI webhook (see DESIGN.md Phase 2)",
    );
  }
}

// ---------------------------------------------------------------------------
// Public entrypoint
// ---------------------------------------------------------------------------

/** Choose the active verifier backend based on environment configuration. */
function selectVerifier(): Verifier {
  if (process.env.CB_VERIFIER === "github") {
    return new GitHubActionsVerifier();
  }
  return new SimulatedVerifier();
}

/**
 * Verify a submission against its bounty's acceptance spec.
 *
 * Delegates to the active verifier backend (simulated by default; GitHub
 * Actions when CB_VERIFIER === "github"). Any thrown error is caught and
 * surfaced as an "error" verification result so callers never see a rejected
 * promise.
 */
export async function verifySubmission(
  bounty: Bounty,
  submission: Submission,
): Promise<VerificationResult> {
  const verifier = selectVerifier();
  try {
    return await verifier.run(bounty, submission);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { status: "error", detail: message };
  }
}
