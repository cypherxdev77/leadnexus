"use client";

import { useCallback, useMemo } from "react";
import { mutate as globalMutate } from "swr";
import type { AuthUser } from "@/lib/api";
import { computeAdminPagePhase, type AdminPagePhase } from "@/lib/admin-page-phase";
import { AUTH_ME_KEY, useAuthMe } from "@/hooks/useAuthMe";

export type { AdminPagePhase };

/**
 * Gate pages réservées admin : une seule source `useAuthMe` (retries SWR).
 * Erreur réseau sans cache ≠ refus métier (évite « Accès réservé » sur échec ponctuel).
 */
export function useAdminPageAccess() {
  const { data: me, error, isLoading } = useAuthMe();

  const retry = useCallback(() => {
    void globalMutate(AUTH_ME_KEY);
  }, []);

  const phase = useMemo(
    (): AdminPagePhase => computeAdminPagePhase(me as AuthUser | undefined, error, isLoading),
    [me, error, isLoading],
  );

  return {
    phase,
    me: me as AuthUser | undefined,
    retry,
  };
}
