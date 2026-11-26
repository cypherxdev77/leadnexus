/**
 * Pipeline lead — aligné sur TemplateMemberView/leadnexus (STATUS_CONFIG).
 * Les statuts API leads utilisent les mêmes codes : nc, ct, pm, rdv, kol.
 */
export type PipelineStatusCode = "nc" | "ct" | "pm" | "rdv" | "kol";

export const PIPELINE_STATUS_CONFIG: Record<
  PipelineStatusCode,
  { label: string; color: string; bg: string; border: string }
> = {
  nc: { label: "Non contacté", color: "#5f5e5a", bg: "#1a1917", border: "#333330" },
  ct: { label: "Contactée", color: "#378ADD", bg: "#061428", border: "#0c2040" },
  pm: { label: "À closer", color: "#1D9E75", bg: "#04201a", border: "#052a1e" },
  rdv: { label: "RDV posé", color: "#EF9F27", bg: "#1e1800", border: "#854F0B" },
  kol: { label: "Disqualifié", color: "#E24B4A", bg: "#200a0a", border: "#400a0a" },
};

/**
 * Base centrale (pool) : le statut DB est souvent `nc` avant toute prise en charge.
 * Ne pas afficher « Non contacté » (réservé au classement perso) — libellé neutre « Disponible ».
 */
export const BASE_CENTRALE_NC_STATUS_HELP =
  "Dans le pool partagé, « Disponible » signifie que personne n’a encore classé ce lead dans son espace perso. " +
  "Dans votre classement (onglet Non contacté), une fiche « Non contacté » est une fiche que vous avez prise en charge.";

/** Liste base centrale : pourquoi des leads déjà classés n’apparaissent pas (exclude_in_my_classement). */
export const BASE_CENTRALE_EXCLUDE_HELP =
  "Les leads que vous avez déjà classés (dans vos colonnes personnelles) sont masqués ici par défaut. " +
  "Retrouvez-les en ouvrant votre classement.";

/** Libellé badge pour le statut pipeline `nc` en liste base centrale (voir BASE_CENTRALE_NC_STATUS_HELP). */
export const BASE_CENTRALE_POOL_STATUS_DISPLAY = {
  label: "Disponible",
  color: "#4ade80",
  bg: "#052e16",
  border: "#166534",
} as const;

/** Liste base centrale : badge par statut pipeline (nc → Disponible). */
export function pipelineStatusDisplayForBaseCentraleList(
  status: PipelineStatusCode | string,
): { label: string; color: string; bg: string; border: string } {
  const code = status as PipelineStatusCode;
  if (code === "nc") return BASE_CENTRALE_POOL_STATUS_DISPLAY;
  const row = PIPELINE_STATUS_CONFIG[code];
  if (row) return row;
  return { label: String(status), color: "#5f5e5a", bg: "#1a1917", border: "#333330" };
}
