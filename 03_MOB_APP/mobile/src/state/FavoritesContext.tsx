import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { CustomerApi } from "../api";
import { useAuth } from "./AuthContext";

interface FavoritesContextValue {
  loaded: boolean;
  /** Artwork IDs the customer has favourited (lowercase GUIDs). */
  ids: ReadonlySet<string>;
  isFavorite: (artworkId: string) => boolean;
  /** Adds or removes the favourite; returns the new state. */
  toggle: (artworkId: string) => Promise<boolean>;
  refresh: () => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue>({
  loaded: false,
  ids: new Set(),
  isFavorite: () => false,
  toggle: async () => false,
  refresh: async () => undefined,
});

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { customerId } = useAuth();
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());

  const refresh = useCallback(async () => {
    if (!customerId) {
      setIds(new Set());
      return;
    }
    try {
      const list = await CustomerApi.favorites(customerId, "fa");
      const next = new Set<string>((Array.isArray(list) ? list : []).map((x) => String(x?.artworkId ?? "").toLowerCase()));
      setIds(next);
    } catch {
      // Hearts fall back to "not favourited"
    }
  }, [customerId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggle = useCallback(
    async (artworkId: string) => {
      if (!customerId) return false;
      const key = artworkId.toLowerCase();
      const exists = ids.has(key);
      if (exists) await CustomerApi.removeFavorite(customerId, artworkId);
      else await CustomerApi.addFavorite(customerId, artworkId);
      setIds((prev) => {
        const next = new Set(prev);
        if (exists) next.delete(key);
        else next.add(key);
        return next;
      });
      return !exists;
    },
    [customerId, ids]
  );

  const value = useMemo<FavoritesContextValue>(
    () => ({ loaded: true, ids, isFavorite: (id) => ids.has(id.toLowerCase()), toggle, refresh }),
    [ids, toggle, refresh]
  );
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  return useContext(FavoritesContext);
}
