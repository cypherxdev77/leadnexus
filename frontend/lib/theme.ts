/**
 * Design tokens BizLinkDark — réutilisables en Tailwind / CSS variables
 */

export const T = {
  // Backgrounds
  bg0: "#0a0a0a",
  bg1: "#111111",
  bg2: "#161616",
  bg3: "#1c1c1c",
  bg4: "#242424",
  // Borders
  b1: "#1f1f1f",
  b2: "#2a2a2a",
  b3: "#333333",
  // Text
  t1: "#f0ede8",
  t2: "#888580",
  t3: "#4a4845",
  // Accent — warm amber/gold
  acc: "#c9a96e",
  accDim: "#c9a96e22",
  accBright: "#e8c589",
  // Semantic
  green: "#3d8f5f",
  greenBg: "#0f2418",
  greenText: "#6dc48a",
  red: "#8f3d3d",
  redBg: "#240f0f",
  redText: "#c46d6d",
  blue: "#3d6a8f",
  blueBg: "#0f1824",
  blueText: "#6da8c4",
  orange: "#8f6a3d",
  orangeBg: "#241a0f",
  orangeText: "#c4986d",
  purple: "#6a3d8f",
  purpleBg: "#1a0f24",
  purpleText: "#a86dc4",
} as const;

/**
 * Hauteur minimale partagée : Topbar + bloc marque (Sidebar).
 * Aligne la bordure horizontale au joint entre les deux colonnes du shell authentifié.
 */
export const APP_SHELL_HEADER_MIN_H = "min-h-[76px]";

/** Mapping statuts API → libellés affichage (français) */
export const STATUS_LABELS: Record<string, string> = {
  nc: "Non contacté",
  ct: "Contactée",
  pm: "À closer",
  rdv: "RDV posé",
  kol: "Disqualifié",
  draft: "Brouillon",
  scheduled: "Planifiée",
  running: "En cours",
  paused: "En pause",
  done: "Terminée",
  error: "Erreur",
  pending: "En attente",
  failed: "Échoué",
  sent: "Envoyé",
  bounced: "Rebond",
};

export function statusToLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

/** Couleurs StatusPill par libellé (après mapping) — thème LeadNexus pipeline */
export const STATUS_PILL_STYLES: Record<string, { c: string; bg: string }> = {
  "Non contacté": { c: "#5f5e5a", bg: "#1a1917" },
  Contactée: { c: "#378ADD", bg: "#061428" },
  "À closer": { c: "#1D9E75", bg: "#04201a" },
  Prometteur: { c: "#1D9E75", bg: "#04201a" },
  "RDV posé": { c: "#EF9F27", bg: "#1e1800" },
  Disqualifié: { c: "#E24B4A", bg: "#200a0a" },
  Négociation: { c: T.purpleText, bg: T.purpleBg },
  Rejeté: { c: T.redText, bg: T.redBg },
  Brouillon: { c: T.t2, bg: T.bg3 },
  Planifiée: { c: T.acc, bg: T.accDim },
  "En cours": { c: T.greenText, bg: T.greenBg },
  "En pause": { c: T.orangeText, bg: T.orangeBg },
  Terminée: { c: T.greenText, bg: T.greenBg },
  Erreur: { c: T.redText, bg: T.redBg },
  "En attente": { c: T.t2, bg: T.bg3 },
  Échoué: { c: T.redText, bg: T.redBg },
  Envoyé: { c: T.greenText, bg: T.greenBg },
  Rebond: { c: T.orangeText, bg: T.orangeBg },
};
