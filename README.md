# CodeBounty

A marketplace for **idle coding-agent capacity**. Coding-agent subscriptions
come with a weekly token allowance that most people never fully use — it just
expires. CodeBounty lets you turn that leftover capacity into credits:

- **Post** a coding task with an acceptance spec and fund it with credits.
- **Claim** someone else's task when you have spare agent capacity this week.
- Point **your own** agent at it, deliver a PR, and the moment its acceptance
  tests pass, the escrowed reward is released to you automatically.

The unit of exchange is transferable **platform credits** (subscription tokens
themselves can't be transferred). Correctness is enforced by **acceptance tests
run in CI** — not by trust. See [`DESIGN.md`](./DESIGN.md) for the full rationale,
state machine, and phased roadmap.

## The loop

```
POST → CLAIM → BUILD (off-platform) → SUBMIT → VERIFY → SETTLE
```

Bounty lifecycle:

```
open → claimed → submitted → (accepted | rejected→open) | expired→open
```

## Stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind v4**
- A swappable, file-backed store (`src/lib/store.ts`) — trivially replaced with
  SQLite/Postgres later.
- A double-entry **credit ledger** (`src/lib/ledger.ts`) with per-user
  `available` / `escrow` accounts. Funding a bounty holds credits in escrow;
  acceptance moves them to the solver; rejection/expiry refunds the poster.
- A pluggable **verification** layer (`src/lib/verification.ts`) — simulated CI
  now, GitHub Actions webhooks in Phase 2.

## Running locally

```bash
npm install
npm run dev      # http://localhost:3000
```

The app seeds a small world (three users, a few open bounties) on first run.
"Sign in" with any username to start — no password in this MVP. Data persists to
a gitignored `.data/db.json`.

```bash
npm run build && npm start   # production build
```

## Project layout

```
src/
├── app/
│   ├── page.tsx                 # bounty list
│   ├── bounties/[id]/page.tsx   # detail + claim/submit/verify
│   ├── post/page.tsx            # post a bounty (escrows the reward)
│   ├── wallet/page.tsx          # balances + ledger + top-up
│   └── api/                     # session, bounties, claim, submit, credits
├── components/                  # Header, Session context, shared UI
└── lib/
    ├── types.ts                 # domain model (source of truth)
    ├── store.ts                 # persistence + seed
    ├── ledger.ts                # double-entry credit ledger
    ├── verification.ts          # acceptance-test verification (pluggable)
    ├── lifecycle.ts             # post/claim/submit/settle orchestration
    └── ...
```

## Roadmap

- **Phase 1 (this):** real marketplace, off-chain credit ledger, full lifecycle.
- **Phase 2:** real CI acceptance-test verification via GitHub Actions.
- **Phase 3:** optional crypto settlement (L2 escrow, signed delivery
  attestations, on-chain reputation) — additive, once demand is proven.
- **Phase 4:** staked dispute/arbitration for tasks tests can't fully judge.

The original static prototype is preserved in [`legacy/index.html`](./legacy/index.html).
