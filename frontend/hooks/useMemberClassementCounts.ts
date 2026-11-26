"use client";

import { useEffect } from "react";
import useSWR, { mutate as swrMutate } from "swr";
import { memberClassementApi } from "@/lib/api";
import { onMemberWorkspaceStorageEvent } from "@/lib/member-workspace-revalidate";

export function useMemberClassementCounts() {
  useEffect(() => {
    const handler = (e: StorageEvent) => onMemberWorkspaceStorageEvent(e, swrMutate);
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  return useSWR("member-classement-counts", () => memberClassementApi.counts(), {
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    dedupingInterval: 2000,
    /** Complète les revalidations après mutation ; SSE réduit le besoin de polling serré. */
    refreshInterval: 28_000,
  });
}
