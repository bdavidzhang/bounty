// ---------------------------------------------------------------------------
// Credit ledger — semantic operations over the double-entry log.
//
// The ledger log (store.getLedger()) is the single source of truth. Balances
// are never stored; they are derived by folding the log:
//
//     balance(acct) = Σ(entries where to == acct) − Σ(entries where from == acct)
//
// Every credit movement is a transfer between two accounts, so the books
// always balance. Account keys follow the scheme documented in types.ts:
//
//     user:<id>:available   spendable balance
//     user:<id>:escrow      credits locked funding a bounty
//     system:mint           source/sink for buying credits and cashing out
//
// The helpers below validate invariants (positive integer amounts; no account
// driven negative) BEFORE appending, so an illegal operation never touches the
// log.
// ---------------------------------------------------------------------------

import type { AccountKey, LedgerEntry, LedgerEntryType } from "./types";
import { appendLedger, getLedger } from "./store";

// --- account key helpers ----------------------------------------------------

/** `user:<id>:available` — a user's spendable balance account. */
const availableKey = (userId: string): AccountKey => `user:${userId}:available`;

/** `user:<id>:escrow` — a user's escrow (locked funds) account. */
const escrowKey = (userId: string): AccountKey => `user:${userId}:escrow`;

/** The system mint: source of purchased credits, sink for cash-outs. */
const MINT: AccountKey = "system:mint";

// --- validation -------------------------------------------------------------

/**
 * Guard that an amount is a positive integer. Credits are indivisible whole
 * units and a transfer must always move a strictly positive quantity.
 */
function assertPositiveInt(amount: number): void {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("amount must be a positive integer");
  }
}

// --- balance queries --------------------------------------------------------

/**
 * Derive the current balance of an account by folding the entire ledger log.
 * Money flowing *to* the account adds; money flowing *from* it subtracts.
 */
export function balanceOf(account: AccountKey): number {
  let balance = 0;
  for (const entry of getLedger()) {
    if (entry.to === account) balance += entry.amount;
    if (entry.from === account) balance -= entry.amount;
  }
  return balance;
}

/** Spendable balance of `user:<id>:available`. */
export function availableBalance(userId: string): number {
  return balanceOf(availableKey(userId));
}

/** Locked balance of `user:<id>:escrow`. */
export function escrowBalance(userId: string): number {
  return balanceOf(escrowKey(userId));
}

// --- internal transfer helper ----------------------------------------------

/**
 * Append a validated transfer entry. Centralises the amount check and the
 * common shape so each public helper only has to express intent + guard its
 * own balance precondition.
 */
function transfer(params: {
  type: LedgerEntryType;
  from: AccountKey;
  to: AccountKey;
  amount: number;
  bountyId?: string;
  memo?: string;
}): LedgerEntry {
  assertPositiveInt(params.amount);
  return appendLedger({
    type: params.type,
    from: params.from,
    to: params.to,
    amount: params.amount,
    bountyId: params.bountyId,
    memo: params.memo,
  });
}

// --- credit operations ------------------------------------------------------

/**
 * Buy credits: mint → user's available balance.
 * The mint is an unbounded source, so there is no balance precondition.
 */
export function purchaseCredits(
  userId: string,
  amount: number,
  memo?: string,
): LedgerEntry {
  return transfer({
    type: "purchase",
    from: MINT,
    to: availableKey(userId),
    amount,
    memo,
  });
}

/**
 * Fund a bounty: move credits from the user's available balance into their
 * escrow. Throws if the user cannot cover the amount.
 */
export function holdEscrow(
  userId: string,
  amount: number,
  bountyId: string,
): LedgerEntry {
  assertPositiveInt(amount);
  if (availableBalance(userId) < amount) {
    throw new Error(
      `insufficient available balance: ${availableBalance(userId)} < ${amount}`,
    );
  }
  return transfer({
    type: "escrow_hold",
    from: availableKey(userId),
    to: escrowKey(userId),
    amount,
    bountyId,
  });
}

/**
 * Settle an accepted bounty: release the poster's escrow to the solver's
 * available balance. Throws if the poster's escrow cannot cover the amount.
 */
export function releaseEscrow(
  posterId: string,
  solverId: string,
  amount: number,
  bountyId: string,
): LedgerEntry {
  assertPositiveInt(amount);
  if (escrowBalance(posterId) < amount) {
    throw new Error(
      `insufficient escrow balance: ${escrowBalance(posterId)} < ${amount}`,
    );
  }
  return transfer({
    type: "escrow_release",
    from: escrowKey(posterId),
    to: availableKey(solverId),
    amount,
    bountyId,
  });
}

/**
 * Return escrowed credits to the poster (bounty rejected/expired/cancelled):
 * poster's escrow → poster's available. Throws if escrow can't cover it.
 */
export function refundEscrow(
  posterId: string,
  amount: number,
  bountyId: string,
): LedgerEntry {
  assertPositiveInt(amount);
  if (escrowBalance(posterId) < amount) {
    throw new Error(
      `insufficient escrow balance: ${escrowBalance(posterId)} < ${amount}`,
    );
  }
  return transfer({
    type: "escrow_refund",
    from: escrowKey(posterId),
    to: availableKey(posterId),
    amount,
    bountyId,
  });
}

/**
 * Cash out: burn credits from a user's available balance back to the mint.
 * Throws if the user's available balance cannot cover the amount.
 */
export function payout(userId: string, amount: number): LedgerEntry {
  assertPositiveInt(amount);
  if (availableBalance(userId) < amount) {
    throw new Error(
      `insufficient available balance: ${availableBalance(userId)} < ${amount}`,
    );
  }
  return transfer({
    type: "payout",
    from: availableKey(userId),
    to: MINT,
    amount,
  });
}

// --- history ----------------------------------------------------------------

/**
 * All ledger entries touching any of a user's accounts (available or escrow),
 * on either side of the transfer, newest first.
 */
export function ledgerFor(userId: string): LedgerEntry[] {
  const prefix = `user:${userId}:`;
  const touches = (acct: AccountKey): boolean => acct.startsWith(prefix);
  return getLedger()
    .filter((e) => touches(e.from) || touches(e.to))
    .reverse();
}
