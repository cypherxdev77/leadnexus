/**
 * Sérialisation des filtres de la liste leads dans l’URL (retour navigateur, partage du lien).
 */

export const VALID_STATUSES = ["nc", "ct", "pm", "rdv", "kol"] as const;
/** Filtres closing (closers, RDV) — alignés sur `GET /leads?closing_funnel=` */
export const VALID_CLOSING_FUNNEL = [
  "rdv_pose",
  "rdv_termine",
  "assigne_closer",
  "finalise_closer",
] as const;
export type ClosingFunnelValue = (typeof VALID_CLOSING_FUNNEL)[number] | "";
/** Taille de page en mode Prospection massive (pagination serveur, pas de chargement infini) */
export const PAGE_SIZES = [25, 50, 100, 200] as const;

export type LeadsQueryState = {
  search: string;
  sector: string;
  status: string;
  /** Suivi contact manuel : ids des tags manual_no_reply / manual_replied uniquement */
  tagId?: number;
  /** Autre tag (secteur, pays, calling, etc.) — combiné en ET avec tag_id côté API */
  tagIdExtra?: number;
  categoryId?: number;
  isFavorite: boolean;
  scoreMin?: number;
  scoreMax?: number;
  page: number;
  viewMode: "default" | "prospection" | "integration";
  country: string;
  emailDomain: string;
  urlContains: string;
  /** Téléphone : uniquement en prospection — "" = tous, "yes" = avec numéro, "no" = sans */
  phoneFilter: "" | "yes" | "no";
  orderBy: "score" | "created_at";
  pageSize: number;
  /** Filtres prospection combinables (ET) */
  onlyStatusNew: boolean;
  neverEmailed: boolean;
  /** Pipeline closing (closers / RDV) */
  closingFunnel: ClosingFunnelValue;
};

const DEFAULT_PAGE_SIZE_PROSPECT = 50;

export function parseLeadsQuery(sp: URLSearchParams): LeadsQueryState {
  const st = sp.get("status") ?? "";
  const status = VALID_STATUSES.includes(st as (typeof VALID_STATUSES)[number]) ? st : "";
  const tagRaw = sp.get("tag_id");
  const tagId = tagRaw && !Number.isNaN(Number(tagRaw)) ? Number(tagRaw) : undefined;
  const tagExtraRaw = sp.get("tag_id_extra");
  const tagIdExtra =
    tagExtraRaw && !Number.isNaN(Number(tagExtraRaw)) ? Number(tagExtraRaw) : undefined;
  const catRaw = sp.get("category_id");
  const categoryId = catRaw && !Number.isNaN(Number(catRaw)) ? Number(catRaw) : undefined;
  const v = sp.get("view");
  const viewMode =
    v === "prospection" ? "prospection" : v === "integration" ? "integration" : "default";
  const page = Math.max(1, parseInt(sp.get("page") ?? "1", 10) || 1);
  const sizeRaw = sp.get("size");
  let pageSize = DEFAULT_PAGE_SIZE_PROSPECT;
  if (sizeRaw) {
    const n = Number(sizeRaw);
    if (PAGE_SIZES.includes(n as (typeof PAGE_SIZES)[number])) pageSize = n;
    else if (Number.isFinite(n) && n >= 25) pageSize = Math.min(500, n);
  }
  const pf = sp.get("has_phone");
  let phoneFilter: "" | "yes" | "no" = "";
  if (pf === "yes" || pf === "no") phoneFilter = pf;

  const scoreMinRaw = sp.get("score_min");
  const scoreMaxRaw = sp.get("score_max");
  const scoreMin = scoreMinRaw != null && scoreMinRaw !== "" ? Number(scoreMinRaw) : undefined;
  const scoreMax = scoreMaxRaw != null && scoreMaxRaw !== "" ? Number(scoreMaxRaw) : undefined;

  const orderRaw = sp.get("order_by");
  const orderBy = orderRaw === "created_at" ? "created_at" : "score";

  const cfRaw = sp.get("closing_funnel") ?? "";
  const closingFunnel = VALID_CLOSING_FUNNEL.includes(
    cfRaw as (typeof VALID_CLOSING_FUNNEL)[number]
  )
    ? (cfRaw as ClosingFunnelValue)
    : "";

  return {
    search: sp.get("search") ?? "",
    sector: sp.get("sector") ?? "",
    status,
    tagId,
    tagIdExtra,
    categoryId,
    isFavorite: sp.get("is_favorite") === "true",
    scoreMin: Number.isFinite(scoreMin as number) ? scoreMin : undefined,
    scoreMax: Number.isFinite(scoreMax as number) ? scoreMax : undefined,
    page,
    viewMode,
    country: sp.get("country") ?? "",
    emailDomain: sp.get("email_domain") ?? "",
    urlContains: sp.get("url_contains") ?? "",
    phoneFilter,
    orderBy,
    pageSize,
    onlyStatusNew: sp.get("only_new") === "true",
    neverEmailed: sp.get("never_emailed") === "true",
    closingFunnel,
  };
}

export function serializeLeadsQuery(s: LeadsQueryState): string {
  const p = new URLSearchParams();
  if (s.search.trim()) p.set("search", s.search.trim());
  if (s.sector) p.set("sector", s.sector);
  if (s.status) p.set("status", s.status);
  if (s.tagId != null) p.set("tag_id", String(s.tagId));
  if (s.tagIdExtra != null) p.set("tag_id_extra", String(s.tagIdExtra));
  if (s.categoryId != null) p.set("category_id", String(s.categoryId));
  if (s.isFavorite) p.set("is_favorite", "true");
  if (s.scoreMin != null && !Number.isNaN(s.scoreMin)) p.set("score_min", String(s.scoreMin));
  if (s.scoreMax != null && !Number.isNaN(s.scoreMax)) p.set("score_max", String(s.scoreMax));
  if (s.page > 1) p.set("page", String(s.page));
  if (s.closingFunnel) p.set("closing_funnel", s.closingFunnel);
  if (s.viewMode === "prospection") p.set("view", "prospection");
  if (s.viewMode === "integration") p.set("view", "integration");
  if (s.viewMode === "prospection") {
    if (s.country.trim()) p.set("country", s.country.trim());
    if (s.emailDomain.trim()) p.set("email_domain", s.emailDomain.trim());
    if (s.urlContains.trim()) p.set("url_contains", s.urlContains.trim());
    if (s.phoneFilter === "yes") p.set("has_phone", "yes");
    if (s.phoneFilter === "no") p.set("has_phone", "no");
    if (s.orderBy === "created_at") p.set("order_by", "created_at");
    if (s.pageSize !== DEFAULT_PAGE_SIZE_PROSPECT) p.set("size", String(s.pageSize));
    if (s.onlyStatusNew) p.set("only_new", "true");
    if (s.neverEmailed) p.set("never_emailed", "true");
  }
  return p.toString();
}
