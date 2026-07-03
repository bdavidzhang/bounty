// ---------------------------------------------------------------------------
// Bounty lifecycle orchestration.
//
// This is the load-bearing module: it ties the store, the credit ledger, and
// the verification layer together into the marketplace's core loop:
//
//   POST → CLAIM → BUILD (off-platform) → SUBMIT → VERIFY → SETTLE
//
// State machine:
//   open → claimed → submitted → (accepted | rejected→open) | expired→open
// ---------------------------------------------------------------------------

import type { Bounty, Submission } from "./types";
import {
  createBounty as storeCreateBounty,
  createSubmission,
  getBounty,
  now,
  updateBounty,
  updateSubmission,
} from "./store";
import {
  availableBalance,
  holdEscrow,
  refundEscrow,
  releaseEscrow,
} from "./ledger";
import { verifySubmission } from "./verification";

const CLAIM_TTL_MS = 72 * 60 * 60 * 1000; // a claim auto-expires after 72h

export class LifecycleError extends Error {}

export interface NewBountyInput {
  title: string;
  description: string;
  tags: string[];
  reward: number;
  acceptance: Bounty["acceptance"];
}

/** POST — create a bounty and hold its reward in the poster's escrow. */
export function postBounty(posterId: string, input: NewBountyInput): Bounty {
  const reward = Math.floor(input.reward);
  if (!Number.isInteger(reward) || reward <= 0) {
    throw new LifecycleError("reward must be a positive integer");
  }
  if (availableBalance(posterId) < reward) {
    throw new LifecycleError(
      `insufficient credits: need ${reward}, have ${availableBalance(posterId)}`,
    );
  }
  if (!input.title.trim() || !input.description.trim()) {
    throw new LifecycleError("title and description are required");
  }
  const bounty = storeCreateBounty({
    title: input.title.trim(),
    description: input.description.trim(),
    tags: input.tags,
    reward,
    posterId,
    acceptance: input.acceptance,
  });
  // Escrow the reward now so the funds are provably committed.
  holdEscrow(posterId, reward, bounty.id);
  return bounty;
}

/** CLAIM — a solver takes an open bounty. One active claim at a time. */
export function claimBounty(bountyId: string, solverId: string): Bounty {
  const b = requireBounty(bountyId);
  sweepIfExpired(b);
  if (b.status !== "open") {
    throw new LifecycleError(`bounty is ${b.status}, not open for claiming`);
  }
  if (b.posterId === solverId) {
    throw new LifecycleError("you cannot claim your own bounty");
  }
  return updateBounty(bountyId, {
    status: "claimed",
    claimedById: solverId,
    claimedAt: now(),
    claimExpiresAt: new Date(Date.now() + CLAIM_TTL_MS).toISOString(),
  });
}

export interface SubmitResult {
  bounty: Bounty;
  submission: Submission;
  settled: boolean;
}

/**
 * SUBMIT + VERIFY + SETTLE — the solver delivers a PR. We record the
 * submission, run the acceptance spec, and settle atomically:
 *   passed  → release escrow to solver, bounty `accepted`
 *   failed  → bounty returns to `open` (claim dropped) for someone else
 *   error   → bounty stays `submitted`; solver can resubmit a fix
 */
export async function submitWork(
  bountyId: string,
  solverId: string,
  prUrl: string,
  notes?: string,
): Promise<SubmitResult> {
  const b = requireBounty(bountyId);
  if (b.status !== "claimed" && b.status !== "submitted") {
    throw new LifecycleError(`bounty is ${b.status}; nothing to submit against`);
  }
  if (b.claimedById !== solverId) {
    throw new LifecycleError("only the claiming solver can submit work");
  }
  if (!/^https?:\/\/\S+$/.test(prUrl.trim())) {
    throw new LifecycleError("a valid PR URL is required");
  }

  const submission = createSubmission({
    bountyId,
    solverId,
    prUrl: prUrl.trim(),
    notes: notes?.trim() || undefined,
    verification: "pending",
  });
  updateBounty(bountyId, { status: "submitted", submissionId: submission.id });

  const { status, detail } = await verifySubmission(b, submission);
  const verified = updateSubmission(submission.id, {
    verification: status,
    verificationDetail: detail,
  });

  if (status === "passed") {
    releaseEscrow(b.posterId, solverId, b.reward, bountyId);
    const settledBounty = updateBounty(bountyId, { status: "accepted" });
    return { bounty: settledBounty, submission: verified, settled: true };
  }

  if (status === "failed") {
    // Return to the pool so another solver can try; escrow stays funded.
    const reopened = updateBounty(bountyId, {
      status: "open",
      claimedById: undefined,
      claimedAt: undefined,
      claimExpiresAt: undefined,
    });
    return { bounty: reopened, submission: verified, settled: false };
  }

  // status === "error" — keep it submitted; the solver can resubmit.
  return { bounty: requireBounty(bountyId), submission: verified, settled: false };
}

/** CANCEL — a poster withdraws an unclaimed bounty and gets refunded. */
export function cancelBounty(bountyId: string, posterId: string): Bounty {
  const b = requireBounty(bountyId);
  if (b.posterId !== posterId) throw new LifecycleError("not your bounty");
  if (b.status !== "open") {
    throw new LifecycleError(`can only cancel an open bounty (is ${b.status})`);
  }
  refundEscrow(posterId, b.reward, bountyId);
  return updateBounty(bountyId, { status: "rejected" });
}

// --- helpers ----------------------------------------------------------------
function requireBounty(bountyId: string): Bounty {
  const b = getBounty(bountyId);
  if (!b) throw new LifecycleError(`bounty ${bountyId} not found`);
  return b;
}

/** If a claim has expired, drop it back to `open` (escrow stays funded). */
export function sweepIfExpired(b: Bounty): Bounty {
  if (
    b.status === "claimed" &&
    b.claimExpiresAt &&
    Date.parse(b.claimExpiresAt) < Date.now()
  ) {
    return updateBounty(b.id, {
      status: "open",
      claimedById: undefined,
      claimedAt: undefined,
      claimExpiresAt: undefined,
    });
  }
  return b;
}
