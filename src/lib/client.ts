// Small client-side helpers: a fetch wrapper and formatting utilities.
export async function api<T = unknown>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? res.statusText);
  return data as T;
}

export const apiGet = <T>(p: string) => api<T>(p);
export const apiPost = <T>(p: string, body?: unknown) =>
  api<T>(p, { method: "POST", body: JSON.stringify(body ?? {}) });
export const apiDelete = <T>(p: string) => api<T>(p, { method: "DELETE" });

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  const units: [number, string][] = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [7, "day"],
    [4.348, "week"],
    [12, "month"],
    [Number.POSITIVE_INFINITY, "year"],
  ];
  let val = s;
  let unit = "second";
  for (const [step, name] of units) {
    if (val < step) {
      unit = name;
      break;
    }
    val = val / step;
    unit = name;
  }
  const r = Math.floor(val);
  return `${r} ${unit}${r === 1 ? "" : "s"} ago`;
}

export const fmtCredits = (n: number): string => `${n.toLocaleString()} cr`;
