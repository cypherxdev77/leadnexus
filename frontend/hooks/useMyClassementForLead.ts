"use client";

import useSWR from "swr";
import { memberClassementApi, type MemberClassementRow } from "@/lib/api";

/**
 * Récupère la fiche classement du membre courant pour un lead source donné.
 * Setter / setter_closer : liste complète. Closer pur : API ne renvoie qu’un filtre à la fois
 * (défaut prometteur) — on interroge prometteur, attente closing et deal complété CRM pour ne pas rater une fiche.
 *
 * @returns row — fiche classement ou null si pas encore classé
 */
export function useMyClassementForLead(
  leadId: number | null,
  opts?: { pureCloser?: boolean },
): {
  row: MemberClassementRow | null;
  isLoading: boolean;
  mutate: () => void;
} {
  const pureCloser = Boolean(opts?.pureCloser);
  const { data, isLoading, mutate } = useSWR(
    leadId != null ? (["my-classement-for-lead", leadId, pureCloser ? "pc" : "std"] as const) : null,
    async () => {
      if (leadId == null) return null;
      if (pureCloser) {
        const [pm, ac, dcc] = await Promise.all([
          memberClassementApi.listAll("prometteur"),
          memberClassementApi.listAll("attente_closing"),
          memberClassementApi.listAll("deal_crm_complete"),
        ]);
        const seen = new Set<number>();
        const merged: MemberClassementRow[] = [];
        for (const r of pm) {
          if (!seen.has(r.id)) {
            seen.add(r.id);
            merged.push(r);
          }
        }
        for (const r of ac) {
          if (!seen.has(r.id)) {
            seen.add(r.id);
            merged.push(r);
          }
        }
        for (const r of dcc) {
          if (!seen.has(r.id)) {
            seen.add(r.id);
            merged.push(r);
          }
        }
        return merged.find((r) => r.source_lead_id === leadId) ?? null;
      }
      const rows = await memberClassementApi.listAll();
      return rows.find((r) => r.source_lead_id === leadId) ?? null;
    },
    { revalidateOnFocus: false },
  );

  return {
    row: data ?? null,
    isLoading,
    mutate: () => void mutate(),
  };
}
