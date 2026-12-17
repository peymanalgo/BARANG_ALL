import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router, useLocalSearchParams, usePathname } from "expo-router";
import * as Linking from "expo-linking";
import { useAuth } from "../state/AuthContext";
import { useFeatures, type FeatureCode } from "../state/FeaturesContext";
import { ApiError } from "../api/http";
import { toAppRoute } from "../utils/routes";

/**
 * Follows an address that comes from content (CMS menu, footer, article links): a path of this shop is
 * opened in the app, anything with a scheme (https:, mailto:, tel:) in the system.
 * `navigate` keeps a tab screen single: it switches to the tab instead of stacking another copy.
 */
export function useOpenLink(): (href: string) => void {
  return useCallback((href: string) => {
    const target = href.trim();
    if (!target) return;
    if (target.startsWith("/") && !target.startsWith("//")) router.navigate(toAppRoute(target));
    else void Linking.openURL(target);
  }, []);
}

interface AsyncState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  reload: () => Promise<void>;
}

/** Loads data and exposes loading / error / retry. `loader` must return a promise or null. */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  // The loader is read through a ref so the caller's dependency list alone decides when it runs again
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const run = useCallback(async () => {
    const id = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      if (id === sequence.current) setData(result);
    } catch (caught) {
      if (id === sequence.current) {
        const asError = caught as ApiError;
        setError(asError && typeof asError === "object" && "status" in asError ? asError : { status: 0, code: null, title: null, detail: String(caught), raw: caught });
      }
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }, deps);

  useEffect(() => {
    void run();
  }, [run]);

  return { data, error, loading, reload: run };
}

export function errorMessage(
  err: unknown,
  mapError: (code?: string | null, status?: number, fallback?: string) => string
): string {
  if (err && typeof err === "object" && "status" in err) {
    const apiErr = err as ApiError;
    return mapError(apiErr.code, apiErr.status, apiErr.detail ?? undefined);
  }
  return mapError(null, 0, err instanceof Error ? err.message : String(err));
}

/**
 * Like errorMessage, but lets a screen word the problem codes that mean something else in its context
 * (B2C pages do the same: a missing record is "Address not found" on the address page).
 */
export function errorWithOverrides(
  err: unknown,
  mapError: (code?: string | null, status?: number, fallback?: string) => string,
  perCode: Record<string, string>
): string {
  const code = (err as { code?: string | null } | null)?.code?.toLowerCase();
  return code && perCode[code] ? perCode[code] : errorMessage(err, mapError);
}

export function isInsufficientBalance(err: unknown): boolean {
  if (!(err && typeof err === "object")) return false;
  const apiErr = err as ApiError;
  return /insufficient/i.test(`${apiErr.code ?? ""} ${apiErr.detail ?? ""} ${apiErr.title ?? ""}`);
}
export interface RequireAuthResult {
  /** True when the user is signed in (and has a customer profile when required). */
  ok: boolean;
  settled: boolean;
  signedIn: boolean;
  customerReady: boolean;
}

/**
 * Redirects to login (and then to profile completion) exactly like the B2C `[Authorize(Policy="LoggedIn")]`
 * pages plus their "complete your profile first" gate, remembering where the user was heading.
 */
export function useRequireAuth(options: { requireProfile?: boolean } = {}): RequireAuthResult {
  const { requireProfile = true } = options;
  const { ready, signedIn, customerReady, customerResolved } = useAuth();
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const returnUrl = useMemo(() => {
    const query = Object.entries(params)
      .filter(([, v]) => typeof v === "string")
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v as string)}`)
      .join("&");
    return query ? `${pathname}?${query}` : pathname;
  }, [pathname, params]);

  useEffect(() => {
    if (!ready) return;
    if (!signedIn) {
      router.replace({ pathname: "/auth/login", params: { returnUrl } });
      return;
    }
    if (requireProfile && customerResolved && !customerReady) {
      router.replace({ pathname: "/auth/complete-profile", params: { returnUrl } });
    }
  }, [ready, signedIn, customerReady, customerResolved, requireProfile, returnUrl]);

  return {
    ok: ready && signedIn && (!requireProfile || customerReady),
    settled: ready && signedIn && customerResolved,
    signedIn,
    customerReady,
  };
}

/**
 * B2C sends the customer back to the account hub when a panel's feature switch is off.
 * Returns true while that redirect is on its way, so the screen can stop rendering.
 */
export function useFeatureGate(code: FeatureCode): boolean {
  const { loaded, enabled } = useFeatures();
  const blocked = loaded && !enabled(code);
  useEffect(() => {
    if (blocked) router.replace("/account");
  }, [blocked]);
  return blocked;
}
