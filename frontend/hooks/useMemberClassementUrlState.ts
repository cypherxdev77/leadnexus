"use client";

import { useCallback, useEffect, useMemo } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import type { UserRole } from "@/lib/api";
import { type MemberLeadFiltre, isMemberLeadFiltre } from "@/lib/member-leads-local";
import { parsePoolAgeParam } from "@/lib/member-pool-age";

type RouterReplace = { replace: (href: string, options?: { scroll?: boolean }) => void };

type MeSlice = { id: number; role?: UserRole } | null;

/** Params URL + effets de redirection pour l’onglet classement (filtres, pool, mode). */
export function useMemberClassementUrlState(
  searchParams: ReadonlyURLSearchParams,
  router: RouterReplace,
  me: MeSlice,
  isPureCloser: boolean,
) {
  const filtre: MemberLeadFiltre = useMemo(() => {
    const f = searchParams.get("filtre");
    if (f && isMemberLeadFiltre(f)) return f;
    return "non_contacte";
  }, [searchParams]);

  useEffect(() => {
    if (!me || !isPureCloser) return;
    if (
      filtre !== "prometteur" &&
      filtre !== "attente_closing" &&
      filtre !== "deal_crm_complete"
    ) {
      const next = new URLSearchParams(searchParams.toString());
      next.set("filtre", "prometteur");
      next.delete("page");
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
    }
  }, [me, isPureCloser, filtre, router, searchParams]);

  useEffect(() => {
    if (searchParams.get("filtre") === "contactee") {
      const next = new URLSearchParams(searchParams.toString());
      next.set("filtre", "non_contacte");
      next.delete("page");
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
    }
  }, [searchParams, router]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams.toString());
    if (next.has("mode")) {
      next.delete("mode");
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
    }
  }, [searchParams, router]);

  /** Hors onglet « À closer », retirer les paramètres de filtre pool (évite URLs incohérentes). */
  useEffect(() => {
    if (filtre === "prometteur") return;
    if (!searchParams.get("age") && searchParams.get("poolOrder") !== "desc") return;
    const next = new URLSearchParams(searchParams.toString());
    next.delete("age");
    next.delete("poolOrder");
    router.replace(`/member/leads?${next.toString()}`, { scroll: false });
  }, [filtre, router, searchParams]);

  const poolAge = parsePoolAgeParam(searchParams.get("age"));
  const poolOrder: "asc" | "desc" = searchParams.get("poolOrder") === "desc" ? "desc" : "asc";

  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = 50;

  const setPage = useCallback(
    (p: number) => {
      const next = new URLSearchParams(searchParams.toString());
      if (p <= 1) next.delete("page");
      else next.set("page", String(p));
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const openClassementParam = searchParams.get("open_classement");

  return {
    filtre,
    poolAge,
    poolOrder,
    page,
    pageSize,
    setPage,
    openClassementParam,
  };
}
