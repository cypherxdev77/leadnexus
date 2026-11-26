"use client";

import { useMemo } from "react";
import useSWR from "swr";
import { authApi, type AuthUser } from "@/lib/api";
import { readStoredAuthUser } from "@/lib/user-role";

/** Clé SWR unique — tous les composants partagent le même cache `/auth/me`. */
export const AUTH_ME_KEY = "auth-me";

/**
 * Politique anti-spam :
 * - `revalidateIfStale: false` — SWR par défaut revalide à chaque nouveau montant de hook si des données
 *   existent ; avec ~10 composants (sidebar, guard, topbar, pages…) ça multipliait les GET.
 * - `fallbackData` depuis localStorage — premier rendu cohérent sans rafale.
 * - `dedupingInterval` large — requêtes concurrentes / retries regroupées.
 * - `revalidateOnReconnect: false` — la synchro passe par `Providers` ou login / PATCH profil.
 */
const defaultOptions = {
  revalidateOnFocus: false,
  revalidateIfStale: false,
  revalidateOnReconnect: false,
  dedupingInterval: 120_000,
  shouldRetryOnError: true,
  errorRetryCount: 3,
  errorRetryInterval: 1_500,
} as const;

export function useAuthMe() {
  const fallbackData = useMemo(() => readStoredAuthUser() ?? undefined, []);
  return useSWR<AuthUser>(AUTH_ME_KEY, () => authApi.me(), {
    ...defaultOptions,
    fallbackData,
  });
}
