// ---------------------------------------------------------------------------
// CodeBounty domain model
//
// A marketplace for idle coding-agent capacity. People post coding tasks with
// an acceptance spec and fund them with platform credits (held in escrow).
// People with spare agent capacity claim a task, deliver a PR, and CI runs the
// acceptance tests. Green tests auto-release the escrow to the solver.
//
// This file is the single source of truth for the shapes every other module
// (store, ledger, verification, API routes, UI) depends on.
// ---------------------------------------------------------------------------

/** Lifecycle of a bounty. See the state machine in DESIGN.md.
 *  open → claimed → submitted → (accepted | rejected→open) | expired→open */
export type BountyStatus =
  | "open" // available to claim
  | "claimed" // a solver holds an active claim, working on it
  | "submitted" // solver delivered; awaiting verification
  | "accepted" // verified & settled; credits released to solver
  | "rejected"; // last submission failed; returns to the pool as `open`

/** Outcome of running a bounty's acceptance spec against a submission. */
export type VerificationStatus = "pending" | "passed" | "failed" | "error";

export interface User {
  id: string;
  username: string;
  displayName: string;
  bio?: string;
  createdAt: string; // ISO
}

/** A machine-checkable (or human-checkable) definition of "done". */
export interface AcceptanceSpec {
  /** Human-readable description of what success looks like. */
  summary: string;
  /** Shell command CI runs to verify the deliverable (e.g. "npm test"). */
  testCommand?: string;
  /** Optional: repo the work targets and PR is opened against. */
  targetRepoUrl?: string;
}

export interface Bounty {
  id: string;
  title: string;
  /** The full task spec / description written by the poster. */
  description: string;
  tags: string[];
  /** Reward in platform credits. Escrowed on post. */
  reward: number;
  posterId: string;
  acceptance: AcceptanceSpec;
  status: BountyStatus;
  createdAt: string;

  // --- claim state (present when status is `claimed`/`submitted`) ---
  claimedById?: string;
  claimedAt?: string;
  /** Claim auto-expires (returns bounty to `open`) after this time. */
  claimExpiresAt?: string;

  /** The submission currently under / that passed review. */
  submissionId?: string;
}

export interface Submission {
  id: string;
  bountyId: string;
  solverId: string;
  /** Link to the delivered work (a GitHub PR). */
  prUrl: string;
  notes?: string;
  verification: VerificationStatus;
  /** Detail from the verification run (test output summary, error, etc.). */
  verificationDetail?: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Credit ledger
//
// Double-entry style. Credits are never created or destroyed except by
// explicit `mint`/`burn` entries. Every other movement is a transfer between
// two accounts, so the books always balance. Account balances are derived by
// folding the entry log — the log is the source of truth.
// ---------------------------------------------------------------------------

/** An account is addressed by a stable string key:
 *   `user:<id>:available`  — a user's spendable balance
 *   `user:<id>:escrow`     — credits a user has locked funding open bounties
 *   `system:mint`          — the source/sink when credits are bought/cashed out
 */
export type AccountKey = string;

export type LedgerEntryType =
  | "purchase" // user buys credits: system:mint → user:available
  | "escrow_hold" // fund a bounty: user:available → user:escrow
  | "escrow_release" // accepted: poster:escrow → solver:available
  | "escrow_refund" // rejected/expired/cancelled: poster:escrow → poster:available
  | "payout"; // user cashes out: user:available → system:mint

export interface LedgerEntry {
  id: string;
  type: LedgerEntryType;
  from: AccountKey;
  to: AccountKey;
  amount: number; // always positive
  bountyId?: string;
  memo?: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Persistence contract
// ---------------------------------------------------------------------------

/** The full serializable database. The store owns one of these. */
export interface DBShape {
  users: User[];
  bounties: Bounty[];
  submissions: Submission[];
  ledger: LedgerEntry[];
}
