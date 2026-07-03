"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet, fmtCredits, timeAgo } from "@/lib/client";
import type { BountyDTO } from "@/lib/dto";
import { StatusPill, Tags } from "@/components/ui";

export default function Home() {
  const [bounties, setBounties] = useState<BountyDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<{ bounties: BountyDTO[] }>("/api/bounties")
      .then((d) => setBounties(d.bounties))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <section className="card mb-5 p-4">
        <h1 className="mb-1 text-lg font-bold">Turn idle agent capacity into credits</h1>
        <p style={{ color: "var(--muted)" }}>
          Got leftover coding-agent capacity this week? Claim a bounty, let your agent
          deliver a PR, and get paid the moment its acceptance tests pass. Have a task
          instead?{" "}
          <Link href="/post" className="underline" style={{ color: "var(--accent)" }}>
            Post one
          </Link>
          .
        </p>
      </section>

      {loading ? (
        <p style={{ color: "var(--muted)" }}>loading bounties…</p>
      ) : bounties.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>No open bounties. Be the first to post one.</p>
      ) : (
        <ol className="card divide-y" style={{ borderColor: "var(--border)" }}>
          {bounties.map((b, i) => (
            <li key={b.id} className="flex gap-3 p-3" style={{ borderColor: "var(--border)" }}>
              <span className="w-5 text-right" style={{ color: "var(--muted)" }}>
                {i + 1}.
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <Link href={`/bounties/${b.id}`} className="font-semibold hover:underline">
                    {b.title}
                  </Link>
                  <StatusPill status={b.status} />
                </div>
                <div
                  className="mt-1 flex flex-wrap items-center gap-2 text-xs"
                  style={{ color: "var(--muted)" }}
                >
                  <span className="font-bold" style={{ color: "var(--accent)" }}>
                    {fmtCredits(b.reward)}
                  </span>
                  <Tags tags={b.tags} />
                  <span>· by {b.poster?.displayName ?? "unknown"}</span>
                  <span>· {timeAgo(b.createdAt)}</span>
                  {b.submissionCount > 0 && (
                    <span>
                      · {b.submissionCount} submission{b.submissionCount === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
