/**
 * Ancien stockage local du classement membre — utilisé uniquement pour migration one-shot vers l’API.
 */

import { AUTH_USER_KEY } from "@/lib/api";

export const VALID_FILTRES = ["non_contacte", "recontacter", "prometteur", "leads_perdu"] as const;
/** Inclut les onglets réservés au pool closer (attente de closing) et archive CRM. */
export type MemberLeadFiltre =
  | (typeof VALID_FILTRES)[number]
  | "attente_closing"
  | "deal_crm_complete";

export const FILTRE_LABELS: Record<MemberLeadFiltre, string> = {
  non_contacte: "Non contacté",
  prometteur: "À closer",
  recontacter: "À recontacter",
  leads_perdu: "Leads perdu",
  attente_closing: "Attente closing",
  deal_crm_complete: "Deal complété (CRM)",
};

export function isMemberLeadFiltre(f: string | null | undefined): f is MemberLeadFiltre {
  if (!f) return false;
  return (
    (VALID_FILTRES as readonly string[]).includes(f) ||
    f === "attente_closing" ||
    f === "deal_crm_complete"
  );
}

/** Niveau d'urgence — fiche de closing (API : faible | modere | fort). */
export const CLOSING_URGENCE_OPTIONS = [
  { value: "faible", label: "Faible" },
  { value: "modere", label: "Modéré" },
  { value: "fort", label: "Fort" },
] as const;

export function closingUrgenceLabel(v: string | undefined): string {
  const x = CLOSING_URGENCE_OPTIONS.find((o) => o.value === v);
  return x?.label ?? v ?? "—";
}

/** Libellé d’affichage (ex. anciennes fiches `contactee` migrées). */
export function filtreBadgeLabel(f: string): string {
  if (f === "contactee") return FILTRE_LABELS.non_contacte;
  if (isMemberLeadFiltre(f)) return FILTRE_LABELS[f];
  return f;
}

export interface MemberLocalLead {
  id: string;
  filtre: MemberLeadFiltre;
  company_name: string;
  url: string;
  primary_phone: string;
  sector: string;
  /** Infos complémentaires — obligatoire à l’ajout */
  notes: string;
  created_at: string;
  /** Si classé depuis un lead de la base */
  source_lead_id?: number;
}

const STORAGE_PREFIX = "leadsqg_member_local_leads_v1_";

export function memberLocalLeadsStorageKey(userId: number): string {
  return `${STORAGE_PREFIX}${userId}`;
}

/** Supprime les données locales après migration vers le serveur. */
export function clearMemberLocalLeadsStorage(userId: number): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(memberLocalLeadsStorageKey(userId));
}

export function getMemberUserIdFromStorage(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return 0;
    const u = JSON.parse(raw) as { id?: number };
    return typeof u.id === "number" ? u.id : 0;
  } catch {
    return 0;
  }
}

export function loadMemberLocalLeads(userId: number): MemberLocalLead[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(memberLocalLeadsStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const rows = parsed.filter((x) => {
      if (!x || typeof x !== "object") return false;
      const o = x as Record<string, unknown>;
      const fr = o.filtre as string;
      const okFiltre = isMemberLeadFiltre(fr) || fr === "contactee";
      return (
        typeof o.id === "string" &&
        okFiltre &&
        typeof o.company_name === "string" &&
        typeof o.notes === "string"
      );
    }) as MemberLocalLead[];
    return rows.map((row) =>
      row.filtre === ("contactee" as string)
        ? { ...row, filtre: "non_contacte" as MemberLeadFiltre }
        : row,
    );
  } catch {
    return [];
  }
}

