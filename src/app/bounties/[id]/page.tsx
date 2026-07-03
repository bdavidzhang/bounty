"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { apiGet, apiPost, fmtCredits, timeAgo } from "@/lib/client";
import type { BountyDTO, SubmissionDTO } from "@/lib/dto";
import { StatusPill, Tags, VerificationBadge } from "@/components/ui";
import { useSession } from "@/components/Session";

interface DetailResp {
  bounty: BountyDTO;
  submissions: SubmissionDTO[];
}

export default function BountyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, refresh: refreshSession } = useSession();
  const [data, setData] = useState<DetailResp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiGet<DetailResp>(`/api/bounties/${id}`)
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [id]);

  useEffect(load, [load]);

  async function claim() {
    setBusy(true);
    setErr(null);
    try {
      await apiPost(`/api/bounties/${id}/claim`);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "claim failed");
    } finally {
      setBusy(false);
    }
  }

  if (err && !data) return <p style={{ color: "var(--bad)" }}>{err}</p>;
  if (!data) return <p style={{ color: "var(--muted)" }}>loading…</p>;

  const b = data.bounty;

  return (
    <div className="space-y-5">
      <Link href="/" className="text-xs underline" style={{ color: "var(--muted)" }}>
        ← all bounties
      </Link>

      <div className="card p-4">
        <div className="flex flex-wrap items-baseline gap-2">
          <h1 className="text-lg font-bold">{b.title}</h1>
          <StatusPill status={b.status} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
          <span className="text-sm font-bold" style={{ color: "var(--accent)" }}>
            {fmtCredits(b.reward)}
          </span>
          <Tags tags={b.tags} />
          <span>· posted by {b.poster?.displayName}</span>
          <span>· {timeAgo(b.createdAt)}</span>
        </div>

        <p className="mt-4 whitespace-pre-wrap">{b.description}</p>

        <div className="mt-4 rounded-md p-3 text-xs" style={{ background: "var(--background)" }}>
          <div className="mb-1 font-bold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
            Acceptance — this is the contract
          </div>
          <p>{b.acceptance.summary}</p>
          {b.acceptance.testCommand && (
            <p className="mt-1 font-mono">
              CI runs: <span style={{ color: "var(--accent)" }}>{b.acceptance.testCommand}</span>
            </p>
          )}
          {b.acceptance.targetRepoUrl && (
            <p className="mt-1 font-mono">
              repo:{" "}
              <a href={b.acceptance.targetRepoUrl} className="underline">
                {b.acceptance.targetRepoUrl}
              </a>
            </p>
          )}
        </div>

        {b.solver && b.status !== "open" && (
          <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>
            {b.status === "accepted" ? "Solved" : "Claimed"} by {b.solver.displayName}
            {b.claimExpiresAt && b.status === "claimed" && (
              <> · claim expires {timeAgo(b.claimExpiresAt).replace("ago", "from now")}</>
            )}
          </p>
        )}
      </div>

      {/* actions */}
      {!user ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Sign in (top right) to claim this bounty.
        </p>
      ) : b.canClaim ? (
        <button className="btn" onClick={claim} disabled={busy}>
          {busy ? "claiming…" : `Claim this bounty (${fmtCredits(b.reward)})`}
        </button>
      ) : b.isClaimedByMe && (b.status === "claimed" || b.status === "submitted") ? (
        <SubmitForm
          bountyId={id}
          onDone={() => {
            load();
            refreshSession();
          }}
        />
      ) : b.isMine ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          This is your bounty. {fmtCredits(b.reward)} is held in escrow until a solver&apos;s
          submission passes verification.
        </p>
      ) : null}

      {err && <p style={{ color: "var(--bad)" }}>{err}</p>}

      {/* submissions */}
      {data.submissions.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
            Submissions
          </h2>
          <ul className="space-y-2">
            {data.submissions.map((s) => (
              <li key={s.id} className="card p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationBadge status={s.verification} />
                  <a href={s.prUrl} className="font-mono underline">
                    {s.prUrl}
                  </a>
                  <span style={{ color: "var(--muted)" }}>
                    · {s.solver?.displayName} · {timeAgo(s.createdAt)}
                  </span>
                </div>
                {s.verificationDetail && (
                  <p className="mt-1 font-mono" style={{ color: "var(--muted)" }}>
                    {s.verificationDetail}
                  </p>
                )}
                {s.notes && <p className="mt-1">{s.notes}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function SubmitForm({ bountyId, onDone }: { bountyId: string; onDone: () => void }) {
  const [prUrl, setPrUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ settled: boolean; detail: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setResult(null);
    try {
      const r = await apiPost<{ settled: boolean; submission: SubmissionDTO }>(
        `/api/bounties/${bountyId}/submit`,
        { prUrl, notes },
      );
      setResult({ settled: r.settled, detail: r.submission.verificationDetail ?? "" });
      setPrUrl("");
      setNotes("");
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <div className="text-sm font-bold">Deliver your work</div>
      <p className="text-xs" style={{ color: "var(--muted)" }}>
        Paste the PR your agent produced. CI runs the acceptance tests; if they pass, the
        reward is released to you automatically.
      </p>
      <input
        className="input"
        placeholder="https://github.com/owner/repo/pull/123"
        value={prUrl}
        onChange={(e) => setPrUrl(e.target.value)}
        required
      />
      <textarea
        className="textarea"
        rows={3}
        placeholder="notes for the poster (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <button className="btn" disabled={busy || !prUrl.trim()}>
        {busy ? "running acceptance tests…" : "Submit & verify"}
      </button>
      {err && <p style={{ color: "var(--bad)" }}>{err}</p>}
      {result && (
        <p style={{ color: result.settled ? "var(--ok)" : "var(--bad)" }}>
          {result.settled
            ? "✓ Verified! Reward released to your wallet."
            : `Not settled — ${result.detail || "verification did not pass."}`}
        </p>
      )}
    </form>
  );
}
