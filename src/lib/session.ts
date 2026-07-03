// ---------------------------------------------------------------------------
// Session / auth (MVP).
//
// Deliberately minimal: a signed-in user is identified by an httpOnly cookie
// holding their user id. "Login" picks or creates a user by username — no
// passwords yet (Phase 1 is about proving the marketplace loop, not auth).
// Swappable for real auth later without touching callers.
// ---------------------------------------------------------------------------

import { cookies } from "next/headers";
import type { User } from "./types";
import { createUser, getUser, getUserByUsername } from "./store";

const COOKIE = "cb_uid";

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const uid = jar.get(COOKIE)?.value;
  if (!uid) return null;
  return getUser(uid) ?? null;
}

/** Log in as `username`, creating the user on first sight. Sets the cookie. */
export async function login(username: string): Promise<User> {
  const clean = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (!clean) throw new Error("username required");
  const user =
    getUserByUsername(clean) ??
    createUser({ username: clean, displayName: username.trim() });
  const jar = await cookies();
  jar.set(COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return user;
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}
