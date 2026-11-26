/**
 * Utilitaires partagés entre les modals de la liste leads membre.
 * Extraits du monolithe app/member/leads/page.tsx.
 */
import type { MemberClassementRow } from "@/lib/api";
import type { Lead } from "@/lib/types";

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export function phoneDisplay(lead: MemberClassementRow): string {
  return lead.primary_phone?.trim() || "—";
}

export function apiLeadPhone(lead: Lead): string {
  const p = lead.primary_phone?.trim();
  if (p) return p;
  return lead.phones?.map((x) => x?.trim()).find(Boolean) ?? "";
}

export type ClassementMovePayload = {
  notes: string;
  resume_premier_appel: string;
  resume_deuxieme_appel: string;
  closing_probleme: string;
  closing_urgence: string;
  closing_timing_rappel: string;
  info_second_appel: string;
  resume_complement: string;
  raison_perte: string;
  /** Vers « Attente closing » depuis « À closer » — API delegate-to-closing-pool */
  delegation_notes?: string;
};

export type ClassementEditSavePayload = {
  company_name: string;
  url: string;
  primary_phone: string;
  sector: string;
  notes: string;
  resume_premier_appel: string;
  resume_deuxieme_appel: string;
  closing_probleme: string;
  closing_urgence: string;
  closing_timing_rappel: string;
  info_second_appel: string;
  resume_complement: string;
  raison_perte: string;
  client_legal?: import("@/lib/api").ClientLegalInfo;
};
