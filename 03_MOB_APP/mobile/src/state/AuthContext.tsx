import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AuthApi, CustomerApi } from "../api";
import type { AuthResult, AuthUser, CustomerProfile } from "../api";
import { onUnauthorized } from "../api/http";
import { appStorageGet, appStorageSet, secureDelete, secureGet, secureSet } from "../utils/storage";

const TOKEN_KEY = "barang.mobile.token";
const USER_KEY = "barang.mobile.user";

interface AuthState {
  ready: boolean;
  token: string | null;
  user: AuthUser | null;
  customer: CustomerProfile | null;
  /** True once the customer lookup has finished for the current session. */
  customerResolved: boolean;
}

interface AuthContextValue extends AuthState {
  signedIn: boolean;
  customerId: string | null;
  /** Signed in and linked to a customer profile; everything under /account and checkout needs this. */
  customerReady: boolean;
  signIn: (result: AuthResult, usernameHint?: string) => Promise<{ customerReady: boolean }>;
  signOut: () => Promise<void>;
  refreshCustomer: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function parseUser(raw: string | null): AuthUser | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? (value as AuthUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ ready: false, token: null, user: null, customer: null, customerResolved: false });

  const clearSession = useCallback(async () => {
    await secureDelete(TOKEN_KEY);
    await appStorageSet(USER_KEY, "");
    setState({ ready: true, token: null, user: null, customer: null, customerResolved: false });
  }, []);

  // Declared before the restore effect so a 401 during restore is caught
  useEffect(() => onUnauthorized(() => void clearSession()), [clearSession]);

  const loadCustomer = useCallback(async (username?: string | null): Promise<boolean> => {
    const name = (username || "").trim();
    if (!name) {
      setState((s) => ({ ...s, customer: null, customerResolved: true }));
      return false;
    }
    try {
      const customer = await CustomerApi.byCode(name);
      const ready = !!customer?.id;
      setState((s) => ({ ...s, customer: ready ? customer : null, customerResolved: true }));
      return ready;
    } catch {
      // 404 means "no profile yet"; any other failure also leaves the profile to be created
      setState((s) => ({ ...s, customer: null, customerResolved: true }));
      return false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await secureGet(TOKEN_KEY);
      const savedUser = parseUser(await appStorageGet(USER_KEY));
      if (!token) {
        if (!cancelled) setState((s) => ({ ...s, ready: true, customerResolved: true }));
        return;
      }
      if (cancelled) return;
      setState({ ready: true, token, user: savedUser, customer: null, customerResolved: false });
      try {
        const me = await AuthApi.me();
        if (cancelled) return;
        const user: AuthUser = { ...(savedUser ?? {}), ...(me ?? {}) };
        await appStorageSet(USER_KEY, JSON.stringify(user));
        setState((s) => ({ ...s, user }));
        await loadCustomer(user.username ?? savedUser?.username);
      } catch {
        // A 401 is handled by the unauthorized listener; offline stays signed in until the next 401
        if (!cancelled) setState((s) => ({ ...s, customerResolved: true }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadCustomer]);

  /** Resolves once the customer lookup has finished and reports whether a usable profile exists. */
  const signIn = useCallback(
    async (result: AuthResult, usernameHint?: string): Promise<{ customerReady: boolean }> => {
      const token = result.accessToken ?? result.token ?? null;
      if (!token) throw new Error("Authentication response contained no token");
      const user = result.user ?? { username: usernameHint };
      await secureSet(TOKEN_KEY, token);
      await appStorageSet(USER_KEY, JSON.stringify(user));
      setState({ ready: true, token, user, customer: null, customerResolved: false });
      const customerReady = await loadCustomer(user.username ?? usernameHint);
      return { customerReady };
    },
    [loadCustomer]
  );

  const signOut = useCallback(async () => {
    try {
      if (state.token) await AuthApi.logout();
    } catch {
      // The local session is cleared regardless
    }
    await clearSession();
  }, [clearSession, state.token]);

  const refreshCustomer = useCallback(async () => {
    await loadCustomer(state.user?.username);
  }, [loadCustomer, state.user?.username]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      signedIn: !!state.token,
      customerId: state.customer?.id ?? null,
      customerReady: !!state.token && !!state.customer?.id,
      signIn,
      signOut,
      refreshCustomer,
    }),
    [state, signIn, signOut, refreshCustomer]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
