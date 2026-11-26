/**
 * Client HTTP minimal pour le proxy Next `/api` → backend.
 * Fichier isolé (pas d’import depuis `api.ts`) pour éviter les cycles Webpack
 * où `export { apiFetch } from "./api"` n’est pas encore une fonction au runtime.
 */

import { mutate } from "swr";
import { clearSessionPresenceCookie } from "./session-presence";

export const API_BASE = "/api";

export const AUTH_TOKEN_KEY = "leadsqg_token";
export const AUTH_USER_KEY = "leadsqg_user";

/** Aligné sur `AUTH_ME_KEY` dans `hooks/useAuthMe.ts` — pas d’import pour éviter les cycles. */
const AUTH_ME_CACHE_KEY = "auth-me";

let refreshInFlight: Promise<boolean> | null = null;

/**
 * POST /auth/refresh sans passer par `apiFetch` (évite récursion sur 401).
 * Met à jour localStorage et invalide le cache SWR `/auth/me`.
 */
async function tryRefreshToken(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (!token) return false;
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { access_token?: string; user?: unknown };
      if (!data.access_token) return false;
      localStorage.setItem(AUTH_TOKEN_KEY, data.access_token);
      if (data.user) {
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
      }
      window.dispatchEvent(new CustomEvent("leadsqg-token-refreshed"));
      void mutate(AUTH_ME_CACHE_KEY);
      return true;
    } catch {
      return false;
    }
  })();
  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

async function doApiFetch<T>(path: string, options: RequestInit, isRetry: boolean): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(options.headers as Record<string, string>) };
  if (typeof window !== "undefined") {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401 && typeof window !== "undefined") {
    const isLoginOrRegister = path === "/auth/login" || path === "/auth/register";
    const isRefresh = path === "/auth/refresh";
    if (!isLoginOrRegister && !isRefresh && !isRetry && localStorage.getItem(AUTH_TOKEN_KEY)) {
      const refreshed = await tryRefreshToken();
      if (refreshed) return doApiFetch<T>(path, options, true);
    }
    if (!isLoginOrRegister && localStorage.getItem(AUTH_TOKEN_KEY)) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      clearSessionPresenceCookie();
      window.dispatchEvent(new CustomEvent("leadsqg-auth-expired"));
      if (!window.location.pathname.startsWith("/login")) {
        window.location.replace("/login");
      }
    }
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    const d = err.detail;
    const msg =
      Array.isArray(d)
        ? d.map((x: { msg?: string }) => x?.msg).filter(Boolean).join(" — ") || `HTTP ${res.status}`
        : typeof d === "string"
          ? d
          : d && typeof d === "object" && "message" in d
            ? String((d as { message: unknown }).message)
            : `HTTP ${res.status}`;
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  return doApiFetch<T>(path, options, false);
}
