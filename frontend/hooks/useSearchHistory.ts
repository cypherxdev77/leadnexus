"use client";

/**
 * useSearchHistory — gestion localStorage de l'historique de recherche
 * et des leads récemment consultés/traités pour la GlobalSearchPalette.
 *
 * Clés localStorage :
 *  - "leadsqg_search_history"  → string[] (requêtes récentes, max 8)
 *  - "leadsqg_viewed_leads"    → ViewedLeadEntry[] (leads vus, max 20)
 */

import { useCallback, useState } from "react";

export interface ViewedLeadEntry {
  id: number;
  type: "base" | "classement";
  company_name: string;
  sector?: string;
  primary_phone?: string;
  filtre?: string;
  status?: string;
  url?: string;
  viewed_at: string;
  notes_preview?: string;
}

const HISTORY_KEY = "leadsqg_search_history";
const VIEWED_KEY = "leadsqg_viewed_leads";
const MAX_QUERIES = 8;
const MAX_VIEWED = 20;

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function useSearchHistory() {
  const [queries, setQueries] = useState<string[]>(() => loadFromStorage<string[]>(HISTORY_KEY, []));
  const [viewedLeads, setViewedLeads] = useState<ViewedLeadEntry[]>(() =>
    loadFromStorage<ViewedLeadEntry[]>(VIEWED_KEY, []),
  );

  const pushQuery = useCallback((q: string) => {
    const trimmed = q.trim();
    if (!trimmed || trimmed.length < 2) return;
    setQueries((prev) => {
      const next = [trimmed, ...prev.filter((x) => x !== trimmed)].slice(0, MAX_QUERIES);
      saveToStorage(HISTORY_KEY, next);
      return next;
    });
  }, []);

  const removeQuery = useCallback((q: string) => {
    setQueries((prev) => {
      const next = prev.filter((x) => x !== q);
      saveToStorage(HISTORY_KEY, next);
      return next;
    });
  }, []);

  const clearQueries = useCallback(() => {
    setQueries([]);
    saveToStorage(HISTORY_KEY, []);
  }, []);

  const pushViewed = useCallback((entry: Omit<ViewedLeadEntry, "viewed_at">) => {
    setViewedLeads((prev) => {
      const next: ViewedLeadEntry[] = [
        { ...entry, viewed_at: new Date().toISOString() },
        ...prev.filter((x) => !(x.id === entry.id && x.type === entry.type)),
      ].slice(0, MAX_VIEWED);
      saveToStorage(VIEWED_KEY, next);
      return next;
    });
  }, []);

  const removeViewed = useCallback((id: number, type: ViewedLeadEntry["type"]) => {
    setViewedLeads((prev) => {
      const next = prev.filter((x) => !(x.id === id && x.type === type));
      saveToStorage(VIEWED_KEY, next);
      return next;
    });
  }, []);

  const clearViewed = useCallback(() => {
    setViewedLeads([]);
    saveToStorage(VIEWED_KEY, []);
  }, []);

  return {
    queries,
    viewedLeads,
    pushQuery,
    removeQuery,
    clearQueries,
    pushViewed,
    removeViewed,
    clearViewed,
  };
}
