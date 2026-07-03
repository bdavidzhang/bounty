"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost, fmtCredits } from "@/lib/client";
import type { BountyDTO } from "@/lib/dto";
import { useSession } from "@/components/Session";

export default function PostBounty() {
  const { user, refresh } = useSession();
  const router = useRouter();
  const [form, setForm] = useState({
    title: "",
    description: "",
    tags: "",
    reward: 500,
    acceptanceSummary: "",
    testCommand: "",
    targetRepoUrl: "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { bounty } = await apiPost<{ bounty: BountyDTO }>("/api/bounties", {
        ...form,
        reward: Number(form.reward),
      });
      await refresh();
      router.push(`/bounties/${bounty.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "failed to post");
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <p style={{ color: "var(--muted)" }}>
        Sign in (top right) to post a bounty. Posting escrows the reward from your balance.
      </p>
    );
  }

  const affordable = user.available >= Number(form.reward);

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <h1 className="text-lg font-bold">Post a bounty</h1>
      <p className="text-xs" style={{ color: "var(--muted)" }}>
        Your reward is held in escrow when you post and released to the solver only when a
        submission passes the acceptance tests. You have {fmtCredits(user.available)} available.
      </p>

      <Field label="Title">
        <input className="input" value={form.title} onChange={set("title")} required
          placeholder="Add rate-limiting middleware to an Express API" />
      </Field>

      <Field label="Task spec">
        <textarea className="textarea" rows={5} value={form.description} onChange={set("description")}
          required placeholder="What needs building, constraints, definition of done…" />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Tags (comma-sep)">
          <input className="input" value={form.tags} onChange={set("tags")} placeholder="node, express" />
        </Field>
        <Field label="Reward (credits)">
          <input className="input" type="number" min={1} value={form.reward} onChange={set("reward")} required />
        </Field>
      </div>

      <div className="rounded-md p-3" style={{ background: "var(--background)" }}>
        <div className="mb-2 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
          Acceptance criteria — how &ldquo;done&rdquo; is verified
        </div>
        <Field label="Summary">
          <input className="input" value={form.acceptanceSummary} onChange={set("acceptanceSummary")}
            placeholder="npm test passes, including new rate-limit tests" />
        </Field>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="Test command">
            <input className="input" value={form.testCommand} onChange={set("testCommand")} placeholder="npm test" />
          </Field>
          <Field label="Target repo URL">
            <input className="input" value={form.targetRepoUrl} onChange={set("targetRepoUrl")}
              placeholder="https://github.com/…" />
          </Field>
        </div>
      </div>

      {err && <p style={{ color: "var(--bad)" }}>{err}</p>}
      {!affordable && (
        <p style={{ color: "var(--bad)" }}>
          Reward exceeds your balance. Top up in the wallet first.
        </p>
      )}
      <button className="btn" disabled={busy || !affordable}>
        {busy ? "posting…" : `Post & escrow ${fmtCredits(Number(form.reward) || 0)}`}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold" style={{ color: "var(--muted)" }}>
        {label}
      </span>
      {children}
    </label>
  );
}
