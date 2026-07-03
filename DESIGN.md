# CodeBounty — Design

A marketplace for idle coding-agent capacity.

## 1. The idea

Modern coding-agent subscriptions come with a **weekly token allowance**. Most
weeks, most people don't burn it — the unused capacity silently expires. That
idle capacity is an unpriced resource sitting on thousands of accounts.

CodeBounty markets it. The loop is simple:

- **Posters** have work they want done and no time (or no capacity) to do it.
  They write a coding task — an *idea bounty* — with an acceptance spec and fund
  it with platform credits.
- **Solvers** have spare agent capacity that would otherwise evaporate. They
  claim a bounty, point *their own* agent at it, deliver a PR, and get paid in
  credits.

The poster gets a PR without spending their own tokens; the solver converts
capacity-that-would-expire into transferable credits. Nobody's allowance is
wasted.

## 2. Two hard problems, and how we resolve them

### (a) Tokens aren't transferable

Subscription tokens are **account-bound**. You cannot gift, sell, or pool the
tokens in your weekly allowance — they're tied to your identity and terms of
service. So tokens can never be the unit of exchange.

**Resolution:** the unit of exchange is a transferable **platform credit**, not
a token. A solver spends *their own* idle capacity to do the work on *their own*
account, and is compensated in credits they can later spend on their own
bounties or cash out. Credits are the fungible layer; tokens stay where they
are.

### (b) "Web3 verifies correctness" is false

It's tempting to reach for crypto to make this trustless. But crypto can only
prove **provenance, escrow, and reputation** — *who* did *what* and *when*, and
that funds are locked. It cannot prove that a chunk of code **meets a spec**.
That's the oracle problem: nothing on-chain knows whether the PR is correct.

**Resolution:** correctness comes from **acceptance tests run in CI**, not from a
chain. The poster's `AcceptanceSpec` includes a `testCommand`; CI runs it
against the submission; green tests auto-release escrow. Crypto, if it ever
enters, is **deferred settlement** — a better rail for holding and moving
credits — never the correctness engine.

## 3. The core loop

**POST → CLAIM → BUILD → VERIFY → SETTLE**

- **POST** — A poster writes a bounty (`title`, `description`, `tags`,
  `AcceptanceSpec`) and funds the `reward`. Funding moves credits from their
  `available` balance into `escrow`. The bounty enters the pool as `open`.
- **CLAIM** — A solver takes an `open` bounty. It becomes `claimed`, bound to
  that solver with a `claimExpiresAt` deadline so a claim can't sit dead
  forever.
- **BUILD** — The solver runs their own agent against the target repo and opens
  a PR. This happens on the solver's account, on the solver's capacity.
- **VERIFY** — The solver submits (`prUrl`); CI runs the acceptance
  `testCommand`. The bounty becomes `submitted` and the submission's
  `verification` moves `pending → passed | failed | error`.
- **SETTLE** — On pass, escrow releases to the solver and the bounty is
  `accepted`. On fail, it's `rejected` and returns to the pool as `open`; the
  poster's escrow is refunded.

## 4. State machine

```
                claim (solver)        submit (solver)
   ┌──────┐ ───────────────► ┌─────────┐ ──────────────► ┌───────────┐
   │ open │                  │ claimed │                 │ submitted │
   └──────┘ ◄─────────────── └─────────┘                 └───────────┘
      ▲   ▲   claim expires       │                       │        │
      │   │   (system)            │ claim expires         │ CI     │ CI
      │   └──────────────────────-┘ (system)              │ passed │ failed
      │                                                   ▼        ▼
      │                                             ┌──────────┐ ┌──────────┐
      │        reject → reopen (system)             │ accepted │ │ rejected │
      └─────────────────────────────────────────────────────────┘ └──────────┘
                                                    (terminal)
```

Transitions:

- **open → claimed** — a solver claims the bounty. Sets `claimedById`,
  `claimedAt`, `claimExpiresAt`. Triggered by the solver.
- **claimed → submitted** — the solver delivers a PR and submits. Creates a
  `Submission` with `verification: "pending"`. Triggered by the solver.
- **claimed → open** — the claim window lapses without a submission. The claim
  is cleared and the bounty returns to the pool. Triggered by the system
  (expiry sweep).
- **submitted → accepted** — CI reports `passed`. Escrow releases to the solver;
  terminal. Triggered by the system (verification result).
- **submitted → rejected** — CI reports `failed`/`error`. Triggered by the
  system.
- **rejected → open** — a rejected bounty is reopened for the pool so another
  solver can try; the poster's escrow stays held (or is refunded on cancel).
  Triggered by the system.

Note the type model has `accepted` as terminal; `rejected` is a transient
outcome that the loop returns to `open`.

## 5. Architecture

**Frontend + API.** Next.js (App Router, TypeScript, Tailwind). UI pages render
the marketplace; API routes under the same app expose POST/CLAIM/SUBMIT/VERIFY
mutations. Everything shares the domain types in `src/lib/types.ts`, the single
source of truth for shapes.

**Store — swappable persistence.** `src/lib/store.ts` is a JSON-file-backed
singleton: the whole `DBShape` (`users`, `bounties`, `submissions`, `ledger`) is
held in memory and flushed to `.data/db.json` on write. The repository functions
(`createBounty`, `updateBounty`, `createSubmission`, `appendLedger`, …) are the
**only** way other modules touch data, so the backing store can move to
SQLite/Postgres without changing a single caller. Balances are deliberately
**not** stored — they're derived from the ledger.

**Credit ledger — double-entry.** `src/lib/ledger.ts` wraps `appendLedger` with
semantic helpers. Credits are never created or destroyed except by explicit
`mint`/`burn`; every other movement is a transfer between two accounts, so the
books always balance. Balances are computed by folding the entry log — the log
is the source of truth. Accounts are addressed by stable string keys:

- `user:<id>:available` — spendable balance
- `user:<id>:escrow` — credits locked funding a bounty
- `system:mint` — source/sink for buying credits and cashing out

Escrow semantics (mirroring `LedgerEntryType`):

- **Funding a bounty** (`escrow_hold`): `poster:available → poster:escrow`. The
  reward is locked the moment the bounty is posted, so an `open` bounty is
  always fully funded.
- **Acceptance** (`escrow_release`): `poster:escrow → solver:available`. The
  solver is paid; nothing is minted.
- **Rejection / expiry / cancel** (`escrow_refund`): `poster:escrow →
  poster:available`. The poster gets their credits back.
- **Buy / cash out** (`purchase` / `payout`): `system:mint ↔ user:available`.

**Verification — pluggable.** `src/lib/verification.ts` runs a bounty's
acceptance spec against a submission and returns a `VerificationStatus`
(`pending | passed | failed | error`). It is **simulated now** (deterministic
stub so the full lifecycle is exercisable offline) and swaps to **real GitHub
Actions** later without touching callers — same interface, different backend.

## 6. Phased roadmap

- **Phase 1 (current)** — a real, usable marketplace: post/claim/submit/verify
  lifecycle end to end, off-chain double-entry credit ledger, file-backed store,
  simulated verification. Everything works; nothing is on-chain.
- **Phase 2** — real CI verification. Wire `verification.ts` to GitHub Actions:
  trigger the acceptance `testCommand` against the PR, receive the result via
  webhook, and auto-settle escrow on green. Correctness becomes real, not
  simulated.
- **Phase 3** — optional crypto settlement, **additive and demand-gated**. Only
  once real volume proves it's worth it: an escrow smart contract on an L2,
  signed delivery attestations, and on-chain reputation. Credits become
  withdrawable to a settlement layer; the correctness engine stays in CI.
- **Phase 4** — staked dispute/arbitration for tasks that tests can't fully
  judge (design quality, subjective specs). Posters/solvers stake; arbiters
  rule; stakes settle the outcome.

## 7. Known risks

Acceptance tests are the trust anchor, and they can fail us:

- **Gamed tests** — a submission can hardcode outputs to make a known test
  command pass without actually solving the problem.
- **Underspecified tests** — a green suite that doesn't cover what the poster
  actually cares about lets a technically-passing but useless PR through.

Planned mitigations (future work, not yet built):

- **Held-out / hidden tests** — run acceptance checks the solver never sees, so
  passing can't be reverse-engineered.
- **Poster approval window** — a short review period *on top of* green CI, so a
  human can veto a passing-but-wrong submission before escrow finalizes.

These sit alongside the Phase 4 dispute layer for cases tests can't settle at
all.
