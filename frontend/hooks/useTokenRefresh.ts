"use client";

import { useCallback, useEffect, useRef } from "react";
import { mutate } from "swr";
import { authApi } from "@/lib/api";
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from "@/lib/api-fetch";
import { clearSessionPresenceCookie } from "@/lib/session-presence";
import { AUTH_ME_KEY } from "@/hooks/useAuthMe";

/** Renouvellement si expiration dans moins de 15 min (et utilisateur encore « actif »). */
const REFRESH_BEFORE_MS = 15 * 60 * 1000;
/** Au-delà, on ne renouvelle plus volontairement (laisse expirer → 401). */
const INACTIVITY_MS = 60 * 60 * 1000;
/** Vérification périodique + throttle des contrôles déclenchés par l’activité. */
const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const ACTIVITY_TICK_MIN_MS = 60 * 1000;

function getTokenExpiryMs(token: string): number | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const pad = (4 - (b64.length % 4)) % 4;
    const padded = b64 + "=".repeat(pad);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Session JWT « glissante » : suivi d’activité, refresh silencieux avant expiration
 * si l’utilisateur n’est pas inactif depuis &gt; 1 h ; sinon le token expire naturellement.
 */
export function useTokenRefresh() {
  const lastActiveAt = useRef(Date.now());
  const lastActivityTick = useRef(0);

  const bumpActivity = useCallback(() => {
    lastActiveAt.current = Date.now();
  }, []);

  const maybeRefresh = useCallback(async () => {
    if (typeof window === "undefined") return;
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return;
    const exp = getTokenExpiryMs(token);
    const now = Date.now();
    if (exp === null) return;
    if (now > exp) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      clearSessionPresenceCookie();
      window.dispatchEvent(new CustomEvent("leadsqg-auth-expired"));
      if (!window.location.pathname.startsWith("/login")) {
        window.location.replace("/login");
      }
      return;
    }
    const timeToExpiry = exp - now;
    const inactive = now - lastActiveAt.current;
    if (timeToExpiry > REFRESH_BEFORE_MS || inactive >= INACTIVITY_MS) return;
    try {
      const res = await authApi.refresh();
      localStorage.setItem(AUTH_TOKEN_KEY, res.access_token);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(res.user));
      await mutate(AUTH_ME_KEY);
    } catch {
      // Échec : prochain appel API pourra tenter via api-fetch (401 → refresh).
    }
  }, []);

  useEffect(() => {
    const onActivityTick = () => {
      bumpActivity();
      const t = Date.now();
      if (t - lastActivityTick.current < ACTIVITY_TICK_MIN_MS) return;
      lastActivityTick.current = t;
      void maybeRefresh();
    };
    const opts = { passive: true } as const;
    window.addEventListener("mousemove", onActivityTick, opts);
    window.addEventListener("keydown", onActivityTick);
    window.addEventListener("click", onActivityTick);
    return () => {
      window.removeEventListener("mousemove", onActivityTick);
      window.removeEventListener("keydown", onActivityTick);
      window.removeEventListener("click", onActivityTick);
    };
  }, [bumpActivity, maybeRefresh]);

  useEffect(() => {
    const id = window.setInterval(() => void maybeRefresh(), CHECK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [maybeRefresh]);
}
