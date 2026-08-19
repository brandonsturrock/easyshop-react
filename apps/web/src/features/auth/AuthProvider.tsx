import type { User } from "@easyshop/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getAuthToken, setAuthToken } from "../../lib/session";
import { identifyUser } from "../../lib/rum";
import * as authApi from "./api";

interface AuthContextValue {
  user: User | undefined;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | undefined>(undefined);
  const [loading, setLoading] = useState(Boolean(getAuthToken()));

  // Restore the signed-in shopper on first load — only worth a request if a
  // token survived in localStorage.
  useEffect(() => {
    if (!getAuthToken()) return;
    const controller = new AbortController();

    authApi
      .fetchSession(controller.signal)
      .then((session) => {
        if (session.authenticated && session.user) {
          setUser(session.user);
          identifyUser(session.user.email);
        } else {
          setAuthToken(undefined);
        }
      })
      .catch(() => setAuthToken(undefined))
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await authApi.login({ email, password });
    setAuthToken(session.token);
    setUser(session.user);
    // Tags the RUM session with the shopper — no-op without OneAgent.
    identifyUser(session.user.email);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setAuthToken(undefined);
      setUser(undefined);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, signIn, signOut }),
    [user, loading, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
