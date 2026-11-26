import { FILTRE_LABELS, closingUrgenceLabel, type MemberLeadFiltre } from "@/lib/member-leads-local";

/** Libellés FR pour les actions du journal (alignés backend `member_classement`). */
export const ACTION_LABELS_FR: Record<string, string> = {
  create: "Création de fiche",
  update: "Mise à jour",
  script_used: "Script de vente sélectionné",
  delete: "Suppression",
  claim_closer: "Prise en charge (closer)",
  release_closer: "Libération (fiche rendue au pool)",
  release_to_base: "Remise en base centrale (depuis Non contacté)",
  delegate_to_closing_pool: "Délégation vers attente closing",
  crm_export_request: "Demande d’envoi vers CrmNexus (closer)",
  crm_realignement: "Réalignement CRM (retour closer)",
  crm_revoke_sent: "Révocation envoi CRM (admin)",
  crm_mark_sent: "Fiche marquée envoyée au CRM",
};

export function formatActivityActionLabel(action: string): string {
  return ACTION_LABELS_FR[action] ?? action;
}

const KEY_LABELS: Record<string, string> = {
  id: "Fiche n°",
  filtre: "Catégorie",
  company_name: "Entreprise",
  url: "Site",
  source_lead_id: "Lead base n°",
  assigned_closer_id: "Closer assigné (id)",
  as: "Contexte",
  script_used_id: "Script (id)",
  script_used_label: "Script",
  previous_script_used_id: "Ancien script (id)",
  previous_script_used_label: "Ancien script",
};

function fmtFiltre(v: unknown): string {
  const s = String(v ?? "");
  if (s in FILTRE_LABELS) return FILTRE_LABELS[s as MemberLeadFiltre];
  return s || "—";
}

function fmtValue(key: string, v: unknown): string {
  if (v == null) return "—";
  if (key === "filtre") return fmtFiltre(v);
  if (key === "as" && String(v) === "closer") return "Modification par un closer";
  if (key === "closing_urgence") return closingUrgenceLabel(String(v));
  if (typeof v === "object") return JSON.stringify(v);
  const t = String(v);
  if (t.length > 120) return `${t.slice(0, 117)}…`;
  return t;
}

/**
 * Transforme le snapshot JSON du journal en lignes lisibles (sans JSON brut).
 */
export function formatActivitySnapshot(snapshot: Record<string, unknown> | null | undefined): string {
  if (!snapshot || typeof snapshot !== "object") return "—";
  const keys = Object.keys(snapshot);
  if (keys.length === 0) return "—";

  const preferred = [
    "id",
    "filtre",
    "company_name",
    "url",
    "source_lead_id",
    "assigned_closer_id",
    "as",
    "script_used_label",
    "script_used_id",
    "previous_script_used_label",
    "previous_script_used_id",
  ];
  const rest = keys.filter((k) => !preferred.includes(k)).sort();
  const ordered = [...preferred.filter((k) => keys.includes(k)), ...rest];

  const lines: string[] = [];
  for (const k of ordered) {
    const label = KEY_LABELS[k] ?? k.replace(/_/g, " ");
    lines.push(`${label} : ${fmtValue(k, snapshot[k])}`);
  }
  return lines.join("\n");
}

export function roleLabelFr(role: string): string {
  const r = (role || "").toLowerCase();
  if (r === "setter_closer") return "Setter & Closer";
  if (r === "setter") return "Setter";
  if (r === "closer") return "Closer";
  if (r === "member") return "Membre";
  if (r === "admin") return "Administrateur";
  return role || "—";
}
