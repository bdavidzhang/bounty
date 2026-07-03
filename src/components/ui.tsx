import type { BountyStatus, VerificationStatus } from "@/lib/types";

const STATUS_COLOR: Record<BountyStatus, string> = {
  open: "var(--ok)",
  claimed: "var(--pending)",
  submitted: "var(--accent)",
  accepted: "var(--ok)",
  rejected: "var(--bad)",
};

export function StatusPill({ status }: { status: BountyStatus }) {
  const c = STATUS_COLOR[status];
  return (
    <span
      className="pill"
      style={{ color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` }}
    >
      {status}
    </span>
  );
}

const VERIFY_COLOR: Record<VerificationStatus, string> = {
  passed: "var(--ok)",
  failed: "var(--bad)",
  error: "var(--bad)",
  pending: "var(--pending)",
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const icon = status === "passed" ? "✓" : status === "pending" ? "…" : "✗";
  const c = VERIFY_COLOR[status];
  return (
    <span className="pill" style={{ color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` }}>
      {icon} {status}
    </span>
  );
}

export function Tags({ tags }: { tags: string[] }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {tags.map((t) => (
        <span key={t} className="chip">
          {t}
        </span>
      ))}
    </span>
  );
}
