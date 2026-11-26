"use client";

import { useCallback, useEffect, useMemo } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import type { PipelineStatusCode } from "@/lib/member-pipeline-config";

const VALID_BASE_STATUS: PipelineStatusCode[] = ["nc", "ct", "pm", "rdv", "kol"];

type RouterReplace = { replace: (href: string, options?: { scroll?: boolean }) => void };

export function useMemberApiListUrlState(searchParams: ReadonlyURLSearchParams, router: RouterReplace) {
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = 50;

  const statusParam = searchParams.get("status");
  const statusFilter =
    statusParam && VALID_BASE_STATUS.includes(statusParam as PipelineStatusCode)
      ? (statusParam as PipelineStatusCode)
      : undefined;

  const searchQueryParam = searchParams.get("search") ?? undefined;
  const highlightParam = searchParams.get("highlight");

  const listKey = useMemo(
    () => ["member-leads-api", page, pageSize, statusFilter ?? "", searchQueryParam ?? ""] as const,
    [page, pageSize, statusFilter, searchQueryParam],
  );

  const setPage = useCallback(
    (p: number) => {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("filtre");
      if (p <= 1) next.delete("page");
      else next.set("page", String(p));
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  useEffect(() => {
    const next = new URLSearchParams(searchParams.toString());
    let changed = false;
    if (next.has("mode")) {
      next.delete("mode");
      changed = true;
    }
    /** Ancien param optionnel : le téléphone est toujours exigé côté API désormais. */
    if (next.has("hasPhone")) {
      next.delete("hasPhone");
      changed = true;
    }
    if (changed) router.replace(`/member/leads?${next.toString()}`, { scroll: false });
  }, [searchParams, router]);

  return {
    page,
    pageSize,
    statusFilter,
    searchQueryParam,
    highlightParam,
    listKey,
    setPage,
  };
}
