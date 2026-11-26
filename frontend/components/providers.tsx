"use client";

import { useEffect } from "react";
import { SWRConfig, mutate } from "swr";
import { AUTH_ME_KEY } from "@/hooks/useAuthMe";
import { useTokenRefresh } from "@/hooks/useTokenRefresh";
import { AUTH_TOKEN_KEY } from "@/lib/api-fetch";
import { ToastProvider } from "@/components/ui/Toast";

/**
 * Une seule revalidation `/auth/me` au chargement si un JWT est présent (alignement serveur :
 * rôle, avatar, onboarding). Les hooks `useAuthMe` ne revalident plus à chaque montage grâce à
 * `revalidateIfStale: false` + cache localStorage.
 */
function useSyncAuthOnceOnLoad() {
  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return;
    void mutate(AUTH_ME_KEY);
  }, []);
}

export default function Providers({ children }: { children: React.ReactNode }) {
  useSyncAuthOnceOnLoad();
  useTokenRefresh();
  return (
    <SWRConfig
      value={{
        revalidateOnFocus: false,
        dedupingInterval: 2000,
        revalidateOnReconnect: true,
      }}
    >
      <ToastProvider>
        {children}
      </ToastProvider>
    </SWRConfig>
  );
}
