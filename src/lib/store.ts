// ---------------------------------------------------------------------------
// Persistence layer.
//
// A JSON-file-backed singleton. Honest MVP storage: the entire DB is one
// serializable object (DBShape) held in memory and flushed to disk on write.
// The repository surface below is intentionally the ONLY way other modules
// touch data, so this can later be swapped for SQLite/Postgres without
// changing callers. Balances are NOT stored here — they are derived from the
// ledger log (see lib/ledger.ts).
// ---------------------------------------------------------------------------

import { randomUUID } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import type {
  Bounty,
  DBShape,
  LedgerEntry,
  Submission,
  User,
} from "./types";

const DATA_FILE = join(process.cwd(), ".data", "db.json");

// Cache the DB on globalThis so Next.js hot-reloads don't wipe in-memory state.
const g = globalThis as unknown as { __cb_db?: DBShape };

function emptyDB(): DBShape {
  return { users: [], bounties: [], submissions: [], ledger: [] };
}

function load(): DBShape {
  if (g.__cb_db) return g.__cb_db;
  let db: DBShape;
  if (existsSync(DATA_FILE)) {
    try {
      db = JSON.parse(readFileSync(DATA_FILE, "utf8")) as DBShape;
    } catch {
      db = emptyDB();
    }
  } else {
    db = seed();
  }
  g.__cb_db = db;
  return db;
}

export function persist(): void {
  const db = g.__cb_db;
  if (!db) return;
  mkdirSync(dirname(DATA_FILE), { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

export function db(): DBShape {
  return load();
}

// --- id / time helpers ------------------------------------------------------
export const id = (prefix: string): string => `${prefix}_${randomUUID().slice(0, 8)}`;
export const now = (): string => new Date().toISOString();

// --- users ------------------------------------------------------------------
export const listUsers = (): User[] => db().users;
export const getUser = (uid: string): User | undefined =>
  db().users.find((u) => u.id === uid);
export const getUserByUsername = (username: string): User | undefined =>
  db().users.find((u) => u.username.toLowerCase() === username.toLowerCase());

export function createUser(input: Omit<User, "id" | "createdAt">): User {
  const user: User = { ...input, id: id("usr"), createdAt: now() };
  db().users.push(user);
  persist();
  return user;
}

// --- bounties ---------------------------------------------------------------
export const listBounties = (): Bounty[] => db().bounties;
export const getBounty = (bid: string): Bounty | undefined =>
  db().bounties.find((b) => b.id === bid);

export function createBounty(
  input: Omit<Bounty, "id" | "createdAt" | "status">,
): Bounty {
  const bounty: Bounty = {
    ...input,
    id: id("bnt"),
    status: "open",
    createdAt: now(),
  };
  db().bounties.push(bounty);
  persist();
  return bounty;
}

export function updateBounty(bid: string, patch: Partial<Bounty>): Bounty {
  const b = getBounty(bid);
  if (!b) throw new Error(`bounty ${bid} not found`);
  Object.assign(b, patch);
  persist();
  return b;
}

// --- submissions ------------------------------------------------------------
export const getSubmission = (sid: string): Submission | undefined =>
  db().submissions.find((s) => s.id === sid);
export const listSubmissionsForBounty = (bid: string): Submission[] =>
  db().submissions.filter((s) => s.bountyId === bid);

export function createSubmission(
  input: Omit<Submission, "id" | "createdAt">,
): Submission {
  const sub: Submission = { ...input, id: id("sub"), createdAt: now() };
  db().submissions.push(sub);
  persist();
  return sub;
}

export function updateSubmission(
  sid: string,
  patch: Partial<Submission>,
): Submission {
  const s = getSubmission(sid);
  if (!s) throw new Error(`submission ${sid} not found`);
  Object.assign(s, patch);
  persist();
  return s;
}

// --- ledger -----------------------------------------------------------------
export const getLedger = (): LedgerEntry[] => db().ledger;

/** Append a raw ledger entry. Prefer the semantic helpers in lib/ledger.ts. */
export function appendLedger(
  entry: Omit<LedgerEntry, "id" | "createdAt">,
): LedgerEntry {
  const e: LedgerEntry = { ...entry, id: id("led"), createdAt: now() };
  db().ledger.push(e);
  persist();
  return e;
}

// ---------------------------------------------------------------------------
// Seed data — a small believable world so the app is explorable on first run.
// ---------------------------------------------------------------------------
function seed(): DBShape {
  const iso = (daysAgo: number) =>
    new Date(Date.parse("2026-07-01T12:00:00Z") - daysAgo * 864e5).toISOString();

  const users: User[] = [
    { id: "usr_ada", username: "ada", displayName: "Ada", bio: "Backend + infra. Lots of idle capacity on weekends.", createdAt: iso(90) },
    { id: "usr_lin", username: "lin", displayName: "Lin", bio: "Frontend & DX. Burns through tokens Tue–Thu, free after.", createdAt: iso(60) },
    { id: "usr_kai", username: "kai", displayName: "Kai", bio: "Founder shipping a data product. Always has backlog.", createdAt: iso(45) },
  ];

  // Give everyone a starting balance via mint entries so the world has liquidity.
  const ledger: LedgerEntry[] = users.map((u, i) => ({
    id: `led_seed${i}`,
    type: "purchase" as const,
    from: "system:mint",
    to: `user:${u.id}:available`,
    amount: 5000,
    memo: "welcome credits",
    createdAt: iso(90),
  }));

  const bounties: Bounty[] = [
    {
      id: "bnt_review",
      title: "Add rate-limiting middleware to an Express API",
      description:
        "We have an Express service with ~12 routes. Add configurable per-IP rate limiting (token bucket) with sane defaults and a bypass list. Must include tests covering the limit, the reset window, and the bypass.",
      tags: ["node", "express", "middleware"],
      reward: 1200,
      posterId: "usr_kai",
      acceptance: {
        summary: "npm test passes, including new rate-limit tests; README documents config.",
        testCommand: "npm test",
        targetRepoUrl: "https://github.com/example/api",
      },
      status: "open",
      createdAt: iso(1),
    },
    {
      id: "bnt_chart",
      title: "Build a responsive analytics chart component (React)",
      description:
        "Create a reusable <TimeSeriesChart/> in React + TypeScript. Props: data, granularity, color. Must be responsive, accessible (keyboard + aria), and render in both light/dark. Ship with Storybook stories.",
      tags: ["react", "typescript", "dataviz"],
      reward: 900,
      posterId: "usr_kai",
      acceptance: {
        summary: "Component builds, stories render, a11y checks pass.",
        testCommand: "npm run test:a11y",
      },
      status: "open",
      createdAt: iso(2),
    },
    {
      id: "bnt_docker",
      title: "Containerize a Python service with multi-stage Docker build",
      description:
        "Take an existing FastAPI service and produce a slim multi-stage Dockerfile (<150MB final image) plus a docker-compose for local dev with a Postgres dependency. Health check required.",
      tags: ["python", "docker", "devops"],
      reward: 700,
      posterId: "usr_ada",
      acceptance: {
        summary: "Image builds under 150MB, container passes healthcheck, compose boots.",
        testCommand: "bash scripts/verify-image.sh",
      },
      status: "open",
      createdAt: iso(3),
    },
  ];

  return { users, bounties, submissions: [], ledger };
}
