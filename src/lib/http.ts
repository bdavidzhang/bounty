import { NextResponse } from "next/server";

export const ok = <T>(data: T, status = 200) =>
  NextResponse.json(data, { status });

export const fail = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

/** Run a handler, turning thrown errors into a JSON 400 (or given status). */
export async function guard(
  fn: () => Promise<NextResponse> | NextResponse,
): Promise<NextResponse> {
  try {
    return await fn();
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unexpected error";
    return fail(msg, 400);
  }
}
