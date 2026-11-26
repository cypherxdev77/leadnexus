/**
 * Détection de rôle côté client — aucun import applicatif (évite cycles webpack
 * où un export nommé peut rester undefined au premier rendu).
 */

function norm(role: string | undefined | null): string {
  if (role == null) return "";
  return String(role).trim().toLowerCase();
}

/** Libellés ou casse variables (DB / ancien cache) — aligné sur `normalize_role` backend. */
export function isAdminRole(role: string | undefined | null): boolean {
  const r = norm(role);
  return r === "admin" || r === "administrator" || r === "administrateur";
}

/** Espace membre (thème / routes) : membre historique, setter, closer ou setter+closer. */
export function isWorkspaceMemberRole(role: string | undefined | null): boolean {
  const r = norm(role);
  return (
    r === "member" ||
    r === "membre" ||
    r === "setter" ||
    r === "closer" ||
    r === "setter_closer"
  );
}

export function isCloserRole(role: string | undefined | null): boolean {
  const r = norm(role);
  return r === "closer" || r === "setter_closer";
}

export function isSetterRole(role: string | undefined | null): boolean {
  const r = norm(role);
  return r === "setter" || r === "setter_closer";
}

/** Closer uniquement (sans colonnes setter) — pas de setter_closer. */
export function isPureCloserRole(role: string | undefined | null): boolean {
  return isCloserRole(role) && !isSetterRole(role);
}

/** Setter + closer : base centrale + classement perso + pool « À closer » / « Attente closing » global. */
export function isSetterCloserRole(role: string | undefined | null): boolean {
  return norm(role) === "setter_closer";
}

/** Setter explicite ou membre historique (pas closer seul) — aligné sur `is_setter_role` backend. */
export function isSetterLikeRole(role: string | undefined | null): boolean {
  return isWorkspaceMemberRole(role) && !isPureCloserRole(role);
}

/** Présence « consultation » sur un lead : setters + closers (pas les noms, rôle générique côté UI). */
export function canPostLeadPresence(role: string | undefined | null): boolean {
  return isSetterLikeRole(role) || isCloserRole(role);
}
