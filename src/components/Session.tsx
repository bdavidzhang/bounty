"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiDelete, apiGet, apiPost } from "@/lib/client";

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  available: number;
  escrow: number;
}

interface SessionCtx {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (username: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { user } = await apiGet<{ user: SessionUser | null }>("/api/session");
    setUser(user);
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(
    async (username: string) => {
      await apiPost("/api/session", { username });
      await refresh();
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    await apiDelete("/api/session");
    setUser(null);
  }, []);

  return (
    <Ctx.Provider value={{ user, loading, refresh, login, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession(): SessionCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
