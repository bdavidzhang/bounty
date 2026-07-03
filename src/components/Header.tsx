"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "./Session";
import { fmtCredits } from "@/lib/client";

export function Header() {
  const { user, loading, login, logout } = useSession();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await login(name);
      setName("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <header style={{ background: "var(--accent)" }}>
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 text-white">
        <Link href="/" className="text-base font-bold hover:no-underline">
          CodeBounty
        </Link>
        <nav className="flex gap-3 text-xs">
          <Link href="/">bounties</Link>
          <Link href="/post">post</Link>
          <Link href="/wallet">wallet</Link>
        </nav>

        <div className="ml-auto flex items-center gap-3 text-xs">
          {loading ? null : user ? (
            <>
              <Link href="/wallet" className="font-mono" title="available credits">
                {fmtCredits(user.available)}
                {user.escrow > 0 && (
                  <span className="opacity-70"> · {fmtCredits(user.escrow)} escrow</span>
                )}
              </Link>
              <span className="opacity-90">{user.displayName}</span>
              <button onClick={() => logout()} className="underline">
                logout
              </button>
            </>
          ) : (
            <form onSubmit={doLogin} className="flex items-center gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="username"
                className="rounded border-0 px-2 py-1 text-black"
                style={{ fontSize: 12, width: 110 }}
              />
              <button className="underline" disabled={busy || !name.trim()}>
                {busy ? "…" : "sign in"}
              </button>
              {err && <span className="opacity-90">{err}</span>}
            </form>
          )}
        </div>
      </div>
    </header>
  );
}
