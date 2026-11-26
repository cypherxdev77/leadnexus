"use client";

import { useEffect } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import type { UserRole } from "@/lib/api";
import { isMemberLeadFiltre } from "@/lib/member-leads-local";
import { isPureCloserRole } from "@/lib/user-role";

type RouterReplace = { replace: (href: string, options?: { scroll?: boolean }) => void };

type MeSlice = { id: number; role?: UserRole } | null;

/** Contraintes URL pour closers purs (coquille liste vs classement). */
export function useMemberLeadsShellUrlGuard(me: MeSlice, searchParams: ReadonlyURLSearchParams, router: RouterReplace) {
  useEffect(() => {
    if (!me || !isPureCloserRole(me.role)) return;
    const filtre = searchParams.get("filtre");
    const status = searchParams.get("status");
    const validFiltre = Boolean(filtre && isMemberLeadFiltre(filtre));
    const allowedStatus = status === "rdv" || status === "kol";
    if (
      validFiltre &&
      filtre !== "prometteur" &&
      filtre !== "attente_closing" &&
      filtre !== "deal_crm_complete"
    ) {
      router.replace("/member/leads?filtre=prometteur", { scroll: false });
      return;
    }
    if (status && !allowedStatus) {
      router.replace("/member/leads?filtre=prometteur", { scroll: false });
      return;
    }
    if (!validFiltre && !status) {
      router.replace("/member/leads?filtre=prometteur", { scroll: false });
    }
  }, [me, router, searchParams]);
}
