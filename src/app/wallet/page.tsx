"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost, fmtCredits, timeAgo } from "@/lib/client";
import type { LedgerEntry } from "@/lib/types";
import { useSession } from "@/components/Session";

interface CreditsResp {
  available: number;
  escrow: number;
  ledger: LedgerEntry[];
}

const LABEL: Record<string, string> = {
  purchase: "Bought credits",
  escrow_hold: "Escrowed for bounty",
  escrow_release: "Reward received",
  escrow_refund: "Escrow refunded",
  payout: "Cashed out",
};

export default function Wallet() {
  const { user, refresh: refreshSession } = useSession();
  const [data, setData] = useState<CreditsResp | null>(null);
  const [amount, setAmount] = useState(1000);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    apiGet<CreditsResp>("/api/credits").then(setData).catch(() => setData(null));
  }, [user]);

  useEffect(load, [load]);

  async function buy() {
    setBusy(true);
    try {
      await apiPost("/api/credits", { amount: Number(amount) });
      load();
      refreshSession();
    } finally {
      setBusy(false);
    }
  }

  if (!user) return <p style={{ color: "var(--muted)" }}>Sign in to view your wallet.</p>;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <div className="text-xs uppercase tracking-wide" style={{ color: "var(--muted)" }}>
            Available
          </div>
          <div className="text-2xl font-bold" style={{ color: "var(--accent)" }}>
            {data ? fmtCredits(data.available) : "…"}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs uppercase tracking-wide" style={{ color: "var(--muted)" }}>
            In escrow
          </div>
          <div className="text-2xl font-bold">{data ? fmtCredits(data.escrow) : "…"}</div>
        </div>
      </div>

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold" style={{ color: "var(--muted)" }}>
            Buy credits (demo)
          </span>
          <input
            className="input"
            style={{ width: 140 }}
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
        <button className="btn" onClick={buy} disabled={busy}>
          {busy ? "…" : `Add ${fmtCredits(Number(amount) || 0)}`}
        </button>
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          Stand-in for a real payment. In production this is a Stripe top-up; later, an on-chain deposit.
        </p>
      </div>

      <div>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
          Ledger
        </h2>
        {!data || data.ledger.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No transactions yet.</p>
        ) : (
          <ul className="card divide-y" style={{ borderColor: "var(--border)" }}>
            {data.ledger.map((e) => {
              const incoming = e.to.startsWith(`user:${user.id}:available`);
              const sign = incoming ? "+" : "−";
              const color = incoming ? "var(--ok)" : "var(--muted)";
              return (
                <li key={e.id} className="flex items-center justify-between p-3 text-xs" style={{ borderColor: "var(--border)" }}>
                  <span>
                    {LABEL[e.type] ?? e.type}
                    {e.memo && <span style={{ color: "var(--muted)" }}> · {e.memo}</span>}
                    <span style={{ color: "var(--muted)" }}> · {timeAgo(e.createdAt)}</span>
                  </span>
                  <span className="font-mono font-bold" style={{ color }}>
                    {sign}
                    {fmtCredits(e.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
