"use client";

import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef, Suspense } from "react";
import useSWR from "swr";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { leadsApi, tagsApi } from "@/lib/api";
import type { Lead, PaginatedResponse } from "@/lib/types";
import { T } from "@/lib/theme";
import { phoneToTelHref } from "@/lib/utils";
import {
  parseLeadsQuery,
  serializeLeadsQuery,
  PAGE_SIZES,
  type ClosingFunnelValue,
} from "@/lib/leads-query";
import { ScorePill, StatusPill, IconBtn } from "@/components/ui";
import { Icons } from "@/components/ui/icons";
import { LeadsAddIntegration } from "@/components/leads/LeadsAddIntegration";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";

const SECTORS = ["restauration", "hôtellerie", "immobilier", "automobile", "bâtiment", "beauté", "santé", "e-commerce", "tourisme", "service"];

/** Libellés filtre closing — alignés sur l’API `closing_funnel` */
const CLOSING_FUNNEL_OPTIONS: { value: ClosingFunnelValue; label: string }[] = [
  { value: "", label: "Tous" },
  { value: "rdv_pose", label: "RDV posé (statut pipeline)" },
  { value: "rdv_termine", label: "RDV réalisé (rendez-vous terminé)" },
  { value: "assigne_closer", label: "Assigné à un closer" },
  { value: "finalise_closer", label: "Finalisé par un closer (→ RDV)" },
];

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function leadPhoneDisplay(lead: Lead): string {
  const p = lead.primary_phone?.trim();
  if (p) return p;
  const fromList = lead.phones?.map((x) => x?.trim()).find(Boolean);
  return fromList ?? "";
}

function hasCallingTag(lead: Lead): boolean {
  return lead.tags.some((t) => t.slug === "calling");
}

/** Colonne Tags : masquer seulement « calling » (raccourci téléphone à côté). */
function tagsForListRow(lead: Lead): Lead["tags"] {
  return lead.tags.filter((t) => t.slug !== "calling");
}

function manualReplySlug(lead: Lead): "manual_no_reply" | "manual_replied" | null {
  if (lead.tags.some((t) => t.slug === "manual_replied")) return "manual_replied";
  if (lead.tags.some((t) => t.slug === "manual_no_reply")) return "manual_no_reply";
  return null;
}

function LeadsPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlKey = searchParams.toString();
  const skipUrlHydrateRef = useRef(false);

  const [viewMode, setViewMode] = useState<"default" | "prospection" | "integration">("default");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [sector, setSector] = useState("");
  const [status, setStatus] = useState("");
  const [tagId, setTagId] = useState<number | undefined>();
  /** Tags secteur / pays / tech / calling (ET avec tag_id côté API) */
  const [tagIdExtra, setTagIdExtra] = useState<number | undefined>();
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [scoreMin, setScoreMin] = useState<number | undefined>();
  const [scoreMax, setScoreMax] = useState<number | undefined>();
  const [isFavorite, setIsFavorite] = useState<boolean>(false);
  const [page, setPage] = useState(1);

  const [country, setCountry] = useState("");
  const [emailDomain, setEmailDomain] = useState("");
  const [urlContains, setUrlContains] = useState("");
  const [phoneFilter, setPhoneFilter] = useState<"" | "yes" | "no">("");
  const [orderBy, setOrderBy] = useState<"score" | "created_at">("score");
  const [pageSize, setPageSize] = useState<number>(50);
  const [onlyStatusNew, setOnlyStatusNew] = useState(false);
  const [neverEmailed, setNeverEmailed] = useState(false);
  const [closingFunnel, setClosingFunnel] = useState<ClosingFunnelValue>("");

  const [exporting, setExporting] = useState(false);

  const applyParsedQuery = useCallback((p: ReturnType<typeof parseLeadsQuery>) => {
    setSearch(p.search);
    setSector(p.sector);
    setStatus(p.status);
    setTagId(p.tagId);
    setTagIdExtra(p.tagIdExtra);
    setCategoryId(p.categoryId);
    setIsFavorite(p.isFavorite);
    setScoreMin(p.scoreMin);
    setScoreMax(p.scoreMax);
    setPage(p.page);
    setViewMode(p.viewMode);
    setCountry(p.country);
    setEmailDomain(p.emailDomain);
    setUrlContains(p.urlContains);
    setPhoneFilter(p.phoneFilter);
    setOrderBy(p.orderBy);
    setPageSize(p.pageSize);
    setOnlyStatusNew(p.onlyStatusNew);
    setNeverEmailed(p.neverEmailed);
    setClosingFunnel(p.closingFunnel);
  }, []);

  useLayoutEffect(() => {
    if (skipUrlHydrateRef.current) {
      skipUrlHydrateRef.current = false;
      return;
    }
    applyParsedQuery(parseLeadsQuery(searchParams));
  }, [urlKey, searchParams, applyParsedQuery]);

  /** État sérialisé dans l’URL — `search` immédiat (évite décalage avec retour navigateur). */
  const querySnapshot = useMemo(
    () => ({
      search,
      sector,
      status,
      tagId,
      tagIdExtra,
      categoryId,
      isFavorite,
      scoreMin,
      scoreMax,
      page,
      viewMode,
      country,
      emailDomain,
      urlContains,
      phoneFilter,
      orderBy,
      pageSize,
      onlyStatusNew,
      neverEmailed,
      closingFunnel,
    }),
    [
      search,
      sector,
      status,
      tagId,
      tagIdExtra,
      categoryId,
      isFavorite,
      scoreMin,
      scoreMax,
      page,
      viewMode,
      country,
      emailDomain,
      urlContains,
      phoneFilter,
      orderBy,
      pageSize,
      onlyStatusNew,
      neverEmailed,
      closingFunnel,
    ]
  );

  useEffect(() => {
    const next = serializeLeadsQuery(querySnapshot);
    if (next === urlKey) return;
    skipUrlHydrateRef.current = true;
    router.replace(next ? `/leads?${next}` : "/leads", { scroll: false });
  }, [querySnapshot, urlKey, router]);

  const leadsFilterParams = useMemo(() => {
    const base: Record<string, unknown> = {
      search: debouncedSearch.trim() || undefined,
      sector: sector || undefined,
      tag_id: tagId,
      tag_id_extra: tagIdExtra,
      category_id: categoryId,
      score_min: scoreMin,
      is_favorite: isFavorite ? true : undefined,
    };
    if (!onlyStatusNew) {
      base.status = status || undefined;
    }
    if (onlyStatusNew) {
      base.only_status_new = true;
    }
    if (neverEmailed) {
      base.never_emailed = true;
    }
    if (closingFunnel) {
      base.closing_funnel = closingFunnel;
    }
    if (viewMode === "prospection" && scoreMax !== undefined) base.score_max = scoreMax;
    if (viewMode === "prospection") {
      base.country = country || undefined;
      base.email_domain = emailDomain.trim() || undefined;
      base.url_contains = urlContains.trim() || undefined;
      if (phoneFilter === "yes") base.has_phone = true;
      if (phoneFilter === "no") base.has_phone = false;
      base.order_by = orderBy;
    }
    return base;
  }, [
    debouncedSearch,
    sector,
    status,
    tagId,
    tagIdExtra,
    categoryId,
    scoreMin,
    scoreMax,
    isFavorite,
    viewMode,
    country,
    emailDomain,
    urlContains,
    phoneFilter,
    orderBy,
    onlyStatusNew,
    neverEmailed,
    closingFunnel,
  ]);

  const listParams = useMemo(
    () => ({
      ...leadsFilterParams,
      page,
      size: viewMode === "prospection" ? pageSize : 50,
    }),
    [leadsFilterParams, page, pageSize, viewMode]
  );

  const swrKey = viewMode === "integration" ? null : (["leads", listParams] as const);
  const { data, mutate, isLoading } = useSWR<PaginatedResponse<Lead>>(
    swrKey,
    () => leadsApi.list(listParams)
  );

  const refreshLeads = useCallback(async () => {
    await mutate();
  }, [mutate]);

  const items = data?.items ?? [];

  const { data: allTags } = useSWR("tags-calling", tagsApi.list, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });
  const callingTagId = allTags?.find((t) => t.slug === "calling")?.id;
  const manualNoReplyTagId = allTags?.find((t) => t.slug === "manual_no_reply")?.id;
  const manualRepliedTagId = allTags?.find((t) => t.slug === "manual_replied")?.id;

  /** Anciens liens ?tag_id= (secteur, France…) : basculer vers tag_id_extra */
  useEffect(() => {
    if (!allTags?.length || manualNoReplyTagId == null || manualRepliedTagId == null) return;
    if (tagId == null) return;
    const isManual = tagId === manualNoReplyTagId || tagId === manualRepliedTagId;
    if (!isManual && tagIdExtra === undefined) {
      setTagIdExtra(tagId);
      setTagId(undefined);
      setPage(1);
    }
  }, [allTags, manualNoReplyTagId, manualRepliedTagId, tagId, tagIdExtra]);

  const handleDelete = async (id: number) => {
    if (!confirm("Supprimer ce lead ?")) return;
    await leadsApi.delete(id);
    await refreshLeads();
  };

  const handleToggleCallingTag = async (lead: Lead) => {
    if (callingTagId == null) {
      alert("Le tag « calling » est introuvable. Lancez l’initialisation des tags (admin) ou créez le tag « calling ».");
      return;
    }
    const on = hasCallingTag(lead);
    try {
      if (on) await leadsApi.removeTag(lead.id, callingTagId);
      else await leadsApi.addTag(lead.id, callingTagId);
      await refreshLeads();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Impossible de modifier le tag");
    }
  };

  const handleToggleFavorite = async (lead: Lead) => {
    await leadsApi.toggleFavorite(lead.id, !lead.is_favorite);
    await refreshLeads();
  };

  const handleToggleContactedManual = async (lead: Lead) => {
    if (lead.status !== "nc" && lead.status !== "ct") {
      alert(
        "Le raccourci contact manuel n’est disponible que pour les statuts « Non contacté » ou « Contactée » (pipeline)."
      );
      return;
    }
    const next = lead.status === "ct" ? "nc" : "ct";
    try {
      await leadsApi.update(lead.id, { status: next });
      if (next === "nc" && manualNoReplyTagId != null && manualRepliedTagId != null) {
        if (lead.tags.some((t) => t.slug === "manual_no_reply")) await leadsApi.removeTag(lead.id, manualNoReplyTagId);
        if (lead.tags.some((t) => t.slug === "manual_replied")) await leadsApi.removeTag(lead.id, manualRepliedTagId);
      }
      await refreshLeads();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Impossible de modifier le statut");
    }
  };

  const handleSetManualReplyTag = async (lead: Lead, mode: "no_reply" | "replied" | "clear") => {
    if (manualNoReplyTagId == null || manualRepliedTagId == null) {
      alert(
        "Tags « Sans réponse (manuel) » / « A répondu (manuel) » introuvables. Lancez l’initialisation des tags (admin)."
      );
      return;
    }
    try {
      const hasNo = lead.tags.some((t) => t.slug === "manual_no_reply");
      const hasYes = lead.tags.some((t) => t.slug === "manual_replied");
      if (mode === "clear") {
        if (hasNo) await leadsApi.removeTag(lead.id, manualNoReplyTagId);
        if (hasYes) await leadsApi.removeTag(lead.id, manualRepliedTagId);
      } else if (mode === "no_reply") {
        if (hasYes) await leadsApi.removeTag(lead.id, manualRepliedTagId);
        if (!hasNo) await leadsApi.addTag(lead.id, manualNoReplyTagId);
      } else {
        if (hasNo) await leadsApi.removeTag(lead.id, manualNoReplyTagId);
        if (!hasYes) await leadsApi.addTag(lead.id, manualRepliedTagId);
      }
      await refreshLeads();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Impossible de modifier le suivi contact manuel");
    }
  };

  const handleExportCsv = async () => {
    const exportTotal = data?.total ?? 0;
    if (!exportTotal) {
      alert("Aucun résultat à exporter avec les filtres actuels.");
      return;
    }
    setExporting(true);
    try {
      const exportParams: Record<string, unknown> = { ...leadsFilterParams };
      exportParams.limit = Math.min(exportTotal, 100000);
      await leadsApi.exportCsv(exportParams);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Export impossible");
    } finally {
      setExporting(false);
    }
  };

  /** Secteur, pays, score, tech… (tags auto) */
  const tagsQualificationAuto = useMemo(
    () =>
      allTags?.filter(
        (t) => t.is_auto && t.slug !== "manual_no_reply" && t.slug !== "manual_replied"
      ) ?? [],
    [allTags]
  );
  /** calling, tags créés à la main, etc. */
  const tagsQualificationManual = useMemo(
    () =>
      allTags?.filter(
        (t) => !t.is_auto && t.slug !== "manual_no_reply" && t.slug !== "manual_replied"
      ) ?? [],
    [allTags]
  );

  const total = data?.total ?? 0;
  const totalLeads = total;
  const ncCount = items.filter((x) => x.status === "nc").length;
  const ctCount = items.filter((x) => x.status === "ct").length;
  const pmCount = items.filter((x) => x.status === "pm").length;
  const rdvCount = items.filter((x) => x.status === "rdv").length;
  const kolCount = items.filter((x) => x.status === "kol").length;
  const avgScore = items.length
    ? items.reduce((a, b) => a + b.quality_score, 0) / items.length
    : 0;

  const defaultGridCols =
    "grid-cols-[1fr_150px_minmax(132px,1fr)_88px_72px_60px_96px_82px_112px]";
  const prospectGridCols =
    "grid-cols-[minmax(140px,1fr)_minmax(200px,1.2fr)_minmax(150px,0.95fr)_minmax(140px,0.95fr)_88px_72px_56px_72px_88px_minmax(100px,0.75fr)_76px_112px]";

  return (
    <div className="flex flex-col gap-3 flex-1 overflow-hidden">
      {viewMode !== "integration" && (
      <div className="flex flex-wrap gap-2">
        {[
          { l: "Total", v: totalLeads, c: T.t1 },
          { l: "Non contacté", v: ncCount, c: "#5f5e5a" },
          { l: "Contactée", v: ctCount, c: "#378ADD" },
          { l: "À closer", v: pmCount, c: "#1D9E75" },
          { l: "RDV posé", v: rdvCount, c: "#EF9F27" },
          { l: "Disqualifié", v: kolCount, c: "#E24B4A" },
          { l: "Score moy.", v: items.length ? avgScore.toFixed(1) : "—", c: T.acc },
        ].map(({ l, v }) => (
          <div
            key={l}
            className="flex-1 min-w-[80px] rounded-lg border px-3.5 py-2.5"
            style={{ background: T.bg2, borderColor: T.b1 }}
          >
            <div className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>{l}</div>
            <div className="text-xl font-medium font-mono mt-0.5" style={{ color: T.t1 }}>{v}</div>
          </div>
        ))}
      </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: T.t3 }}>Affichage</span>
        <div
          className="inline-flex rounded-lg border p-0.5"
          style={{ borderColor: T.b2, background: T.bg1 }}
        >
          <button
            type="button"
            onClick={() => { setViewMode("default"); setPage(1); }}
            className="px-3 py-1.5 rounded-md text-xs font-semibold transition-all"
            style={{
              background: viewMode === "default" ? T.bg3 : "transparent",
              color: viewMode === "default" ? T.t1 : T.t3,
            }}
          >
            Vue liste
          </button>
          <button
            type="button"
            onClick={() => { setViewMode("prospection"); setPage(1); }}
            className="px-3 py-1.5 rounded-md text-xs font-semibold transition-all"
            style={{
              background: viewMode === "prospection" ? T.bg3 : "transparent",
              color: viewMode === "prospection" ? T.t1 : T.t3,
            }}
          >
            Prospection massive
          </button>
          <button
            type="button"
            onClick={() => { setViewMode("integration"); setPage(1); }}
            className="px-3 py-1.5 rounded-md text-xs font-semibold transition-all"
            style={{
              background: viewMode === "integration" ? T.bg3 : "transparent",
              color: viewMode === "integration" ? T.t1 : T.t3,
            }}
          >
            Leads Add
          </button>
        </div>
        {viewMode === "prospection" && (
          <span className="text-[11px] max-w-xl" style={{ color: T.t3 }}>
            Pagination serveur selon les filtres (max 200 lignes par page). Les trois cases ci‑dessous sont cumulatives (ET).
          </span>
        )}
        {viewMode === "integration" && (
          <span className="text-[11px] max-w-xl" style={{ color: T.t3 }}>
            Ajout dynamique vers le CRM perso via l’API locale (proxy Next + clé serveur).
          </span>
        )}
      </div>

      {viewMode !== "integration" && (
      <div
        className="flex items-center gap-2.5 rounded-lg border px-3.5 py-2"
        style={{ background: T.bg2, borderColor: T.b2 }}
      >
        <span style={{ color: T.t3 }}>{Icons.search}</span>
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Rechercher (nom, email, URL)…"
          className="flex-1 bg-transparent border-none outline-none text-[13px] min-w-0"
          style={{ color: T.t1 }}
        />
      </div>
      )}

      {viewMode !== "integration" && (
      <div className="flex flex-wrap gap-2 items-end">
        <div className="min-w-[120px]">
          <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Secteur</label>
          <select
            value={sector}
            onChange={(e) => { setSector(e.target.value); setPage(1); }}
            className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
          >
            <option value="">Tous</option>
            {SECTORS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="min-w-[120px]">
          <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Statut</label>
          <select
            value={status}
            disabled={viewMode === "prospection" && onlyStatusNew}
            title={viewMode === "prospection" && onlyStatusNew ? "Désactivé : filtre « Non contacté » actif" : undefined}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none disabled:opacity-45"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
          >
            <option value="">Tous</option>
            <option value="nc">Non contacté</option>
            <option value="ct">Contactée</option>
            <option value="pm">À closer</option>
            <option value="rdv">RDV posé</option>
            <option value="kol">Disqualifié</option>
          </select>
        </div>
        <div className="min-w-[220px] max-w-[min(100%,320px)]">
          <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>
            Closing / qualification
          </label>
          <select
            value={closingFunnel}
            onChange={(e) => {
              setClosingFunnel((e.target.value || "") as ClosingFunnelValue);
              setPage(1);
            }}
            className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            title="Filtre les leads les plus avancés côté closing (closers, RDV réalisé)"
          >
            {CLOSING_FUNNEL_OPTIONS.map((o) => (
              <option key={o.value || "all"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[200px] max-w-[min(100%,260px)]">
          <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>
            Réponse (contact manuel)
          </label>
          {manualNoReplyTagId != null && manualRepliedTagId != null ? (
            <select
              value={
                tagId === manualNoReplyTagId ? "no_reply" : tagId === manualRepliedTagId ? "replied" : ""
              }
              onChange={(e) => {
                const v = e.target.value;
                setPage(1);
                if (v === "") {
                  if (tagId === manualNoReplyTagId || tagId === manualRepliedTagId) setTagId(undefined);
                } else if (v === "no_reply") {
                  setOnlyStatusNew(false);
                  setStatus("ct");
                  setTagId(manualNoReplyTagId);
                } else if (v === "replied") {
                  setOnlyStatusNew(false);
                  setStatus("ct");
                  setTagId(manualRepliedTagId);
                }
              }}
              className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            >
              <option value="">Tous</option>
              <option value="no_reply">Sans réponse</option>
              <option value="replied">A répondu</option>
            </select>
          ) : (
            <p className="text-[10px] leading-snug px-0.5 py-1.5 rounded-md border" style={{ borderColor: T.b2, color: T.t3 }}>
              Créez les tags « Sans réponse (manuel) » / « A répondu (manuel) » via Admin → init tags.
            </p>
          )}
        </div>
        <div className="min-w-[220px] max-w-[min(100%,320px)]">
          <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>
            Tag (qualification)
          </label>
          <select
            value={tagIdExtra ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              setTagIdExtra(v ? Number(v) : undefined);
              setPage(1);
            }}
            className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
          >
            <option value="">Aucun</option>
            {tagsQualificationAuto.length > 0 && (
              <optgroup label="Qualification auto (secteur, pays, score…)">
                {tagsQualificationAuto.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
            )}
            {tagsQualificationManual.length > 0 && (
              <optgroup label="Manuels (calling, …)">
                {tagsQualificationManual.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
        <button
          onClick={() => { setIsFavorite((v) => !v); setPage(1); }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-all hover:opacity-90"
          style={{
            background: isFavorite ? "#f59e0b22" : T.bg3,
            borderColor: isFavorite ? "#f59e0b" : T.b2,
            color: isFavorite ? "#f59e0b" : T.t2,
          }}
        >
          <span style={{ color: isFavorite ? "#f59e0b" : T.t3 }}>{Icons.starFilled}</span>
          Favoris
        </button>
        <div className="w-20">
          <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Score min</label>
          <input
            type="number"
            min={0}
            max={10}
            step={0.5}
            value={scoreMin ?? ""}
            onChange={(e) => { setScoreMin(e.target.value ? Number(e.target.value) : undefined); setPage(1); }}
            placeholder="0–10"
            className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
          />
        </div>
        {viewMode === "prospection" && (
          <>
            <div className="w-20">
              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Score max</label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.5}
                value={scoreMax ?? ""}
                onChange={(e) => { setScoreMax(e.target.value ? Number(e.target.value) : undefined); setPage(1); }}
                placeholder="10"
                className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              />
            </div>
            <div className="min-w-[100px]">
              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Pays</label>
              <input
                value={country}
                onChange={(e) => { setCountry(e.target.value); setPage(1); }}
                placeholder="France…"
                className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              />
            </div>
            <div className="min-w-[130px]">
              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Domaine email</label>
              <input
                value={emailDomain}
                onChange={(e) => { setEmailDomain(e.target.value); setPage(1); }}
                placeholder="gmail.com"
                className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              />
            </div>
            <div className="min-w-[120px]">
              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>URL contient</label>
              <input
                value={urlContains}
                onChange={(e) => { setUrlContains(e.target.value); setPage(1); }}
                placeholder="domaine ou chemin"
                className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              />
            </div>
            <div className="min-w-[130px]">
              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Tri</label>
              <select
                value={orderBy}
                onChange={(e) => { setOrderBy(e.target.value as "score" | "created_at"); setPage(1); }}
                className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="score">Score décroissant</option>
                <option value="created_at">Plus récents</option>
              </select>
            </div>
            <div className="min-w-[100px]">
              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Lignes / page</label>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="w-full rounded-md border px-2.5 py-1.5 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>{n.toLocaleString("fr-FR")}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={exporting || total === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold border disabled:opacity-40 hover:opacity-90"
              style={{ background: T.bg3, borderColor: T.acc + "88", color: T.acc }}
            >
              {Icons.mail}
              {exporting ? "Export…" : "Export CSV"}
            </button>
          </>
        )}
        <span className="text-sm self-end" style={{ color: T.t3 }}>{total} résultat(s)</span>
        <Link
          href="/leads/new"
          className="ml-auto inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-semibold hover:opacity-90"
          style={{ background: T.acc, color: "#0a0a0a" }}
        >
          {Icons.plus}
          Ajouter
        </Link>
      </div>
      )}

      {viewMode === "prospection" && (
        <div
          className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border px-3 py-2.5"
          style={{ background: T.bg1, borderColor: T.b2 }}
        >
          <span className="text-[10px] font-semibold uppercase tracking-wider w-full sm:w-auto" style={{ color: T.t3 }}>
            Filtres rapides (cumulatifs)
          </span>
          <label className="flex cursor-pointer items-center gap-2 text-[12px]" style={{ color: T.t2 }}>
            <input
              type="checkbox"
              className="rounded border"
              style={{ borderColor: T.b2 }}
              checked={onlyStatusNew}
              onChange={(e) => {
                setOnlyStatusNew(e.target.checked);
                if (e.target.checked) setStatus("");
                setPage(1);
              }}
            />
            Statut « Nouveau » uniquement (jamais contactés)
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[12px]" style={{ color: T.t2 }}>
            <input
              type="checkbox"
              className="rounded border"
              style={{ borderColor: T.b2 }}
              checked={neverEmailed}
              onChange={(e) => {
                setNeverEmailed(e.target.checked);
                setPage(1);
              }}
            />
            Jamais d’email de campagne envoyé
          </label>
          <div className="flex flex-wrap items-center gap-2 text-[12px]" style={{ color: T.t2 }}>
            <span className="font-medium" style={{ color: T.t3 }}>Téléphone :</span>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="phoneProspect"
                checked={phoneFilter === ""}
                onChange={() => { setPhoneFilter(""); setPage(1); }}
              />
              Tous
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="phoneProspect"
                checked={phoneFilter === "yes"}
                onChange={() => { setPhoneFilter("yes"); setPage(1); }}
              />
              Avec numéro
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="phoneProspect"
                checked={phoneFilter === "no"}
                onChange={() => { setPhoneFilter("no"); setPage(1); }}
              />
              Sans numéro
            </label>
          </div>
        </div>
      )}

      {viewMode === "integration" ? (
        <div
          className="flex-1 rounded-xl border overflow-auto flex flex-col min-h-0"
          style={{ background: T.bg2, borderColor: T.b1 }}
        >
          <LeadsAddIntegration />
        </div>
      ) : (
      <div
        className="flex-1 rounded-xl border overflow-hidden flex flex-col min-h-0"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <div className="overflow-x-auto flex-1 flex flex-col min-h-0">
        <div
          style={{ minWidth: viewMode === "prospection" ? 1500 : 960 }}
          className="flex flex-col flex-1 min-h-0"
        >
        <div
          className={`grid gap-2 px-4 py-2 border-b ${viewMode === "prospection" ? prospectGridCols : defaultGridCols}`}
          style={{ background: T.bg1, borderColor: T.b1 }}
        >
          {viewMode === "default" ? (
            ["Entreprise", "Email", "Téléphone", "Secteur", "Pays", "Score", "Statut", "Tags", "Actions"].map((h) => (
              <div key={h} className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>{h}</div>
            ))
          ) : (
            ["Entreprise", "URL", "Email", "Téléphones", "Secteur", "Pays", "Score", "Statut", "Catégorie", "Tags", "Créé", "Actions"].map((h) => (
              <div key={h} className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>{h}</div>
            ))
          )}
        </div>
        <div className="overflow-y-auto flex-1 min-h-0">
          {isLoading && (
            <div className="text-center py-8 text-sm" style={{ color: T.t3 }}>Chargement…</div>
          )}
          {!isLoading && viewMode === "default" && items.map((lead, i) => {
            const tel = leadPhoneDisplay(lead);
            const telHref = tel ? phoneToTelHref(tel) : null;
            const tagsRow = tagsForListRow(lead);
            return (
            <div
              key={lead.id}
              className={`grid gap-2 px-4 py-2.5 items-center border-b animate-fade-in ${defaultGridCols}`}
              style={{ borderColor: i < items.length - 1 ? T.b1 : "transparent" }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-7 h-7 rounded-md flex items-center justify-center text-[9.5px] font-bold shrink-0 font-mono"
                  style={{ background: T.bg3, border: `1px solid ${T.b2}`, color: T.t2 }}
                >
                  {(lead.company_name ?? "—").slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <Link href={`/leads/${lead.id}`} className="text-xs font-semibold truncate block hover:opacity-90" style={{ color: T.t1 }}>
                    {lead.company_name ?? "—"}
                  </Link>
                  <div className="text-[10px] flex items-center gap-1 truncate" style={{ color: T.t3 }}>
                    {Icons.globe}
                    {lead.primary_email?.split("@")[1] ?? "—"}
                  </div>
                </div>
              </div>
              <div className="text-[11.5px] truncate flex items-center gap-1 min-w-0" style={{ color: T.t3 }}>
                {Icons.mail}
                <span className="truncate">{lead.primary_email ?? "—"}</span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="text-[11px] font-mono truncate flex items-center gap-1 min-w-0 flex-1" style={{ color: tel ? T.t2 : T.t3 }}>
                  {Icons.phone}
                  {telHref ? (
                    <a
                      href={telHref}
                      className="truncate hover:underline"
                      style={{ color: T.acc }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {tel}
                    </a>
                  ) : (
                    <span className="truncate">{tel || "—"}</span>
                  )}
                </div>
                {callingTagId != null && (
                  <button
                    type="button"
                    title={hasCallingTag(lead) ? "Retirer le tag calling (contact téléphonique)" : "Marquer comme contacté par téléphone (tag calling)"}
                    onClick={() => handleToggleCallingTag(lead)}
                    className="shrink-0 flex items-center justify-center rounded-lg border px-1.5 py-1 transition-all hover:opacity-90"
                    style={{
                      borderColor: hasCallingTag(lead) ? "#22c55e" : T.b2,
                      background: hasCallingTag(lead) ? "#22c55e28" : T.bg3,
                      color: hasCallingTag(lead) ? "#22c55e" : T.t3,
                      boxShadow: hasCallingTag(lead) ? "0 0 0 1px #22c55e44 inset" : undefined,
                    }}
                  >
                    <span className="flex flex-col items-center leading-none gap-0.5">
                      <span className="scale-90 origin-center">{Icons.phone}</span>
                      <span className="text-[8px] font-bold uppercase tracking-tight">call</span>
                    </span>
                  </button>
                )}
              </div>
              <div className="text-xs" style={{ color: T.t2 }}>{lead.sector ?? "—"}</div>
              <div className="text-[11px] font-mono" style={{ color: T.t3 }}>{lead.country ?? "—"}</div>
              <ScorePill score={lead.quality_score} />
              <div className="flex flex-col gap-1 min-w-0">
                <StatusPill status={lead.status} />
                {lead.status === "ct" && manualNoReplyTagId != null && manualRepliedTagId != null && (
                  <div className="flex gap-0.5 flex-wrap items-center" title="Suivi réponse (contact manuel)">
                    <button
                      type="button"
                      onClick={() => handleSetManualReplyTag(lead, "clear")}
                      className="text-[8px] px-1 py-0 rounded border leading-tight"
                      style={{
                        borderColor: manualReplySlug(lead) == null ? T.acc : T.b2,
                        background: manualReplySlug(lead) == null ? T.acc + "22" : T.bg3,
                        color: T.t2,
                      }}
                    >
                      —
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetManualReplyTag(lead, "no_reply")}
                      className="text-[8px] px-1 py-0 rounded border leading-tight font-semibold"
                      style={{
                        borderColor: manualReplySlug(lead) === "manual_no_reply" ? "#94a3b8" : T.b2,
                        background: manualReplySlug(lead) === "manual_no_reply" ? "#94a3b828" : T.bg3,
                        color: "#94a3b8",
                      }}
                    >
                      SR
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetManualReplyTag(lead, "replied")}
                      className="text-[8px] px-1 py-0 rounded border leading-tight font-semibold"
                      style={{
                        borderColor: manualReplySlug(lead) === "manual_replied" ? "#34d399" : T.b2,
                        background: manualReplySlug(lead) === "manual_replied" ? "#34d39928" : T.bg3,
                        color: "#34d399",
                      }}
                    >
                      OK
                    </button>
                  </div>
                )}
              </div>
              <div className="flex gap-1 flex-wrap">
                {tagsRow.slice(0, 2).map((tag) => (
                  <span
                    key={tag.id}
                    className="px-1.5 py-0.5 rounded text-[10px] font-medium"
                    style={{
                      color: T.t2,
                      background: T.bg3,
                      border: `1px solid ${T.b2}`,
                    }}
                  >
                    {tag.name}
                  </span>
                ))}
                {tagsRow.length > 2 && <span className="text-[10px]" style={{ color: T.t3 }}>+{tagsRow.length - 2}</span>}
              </div>
              <div className="flex gap-1 items-center">
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(lead)}
                  title={lead.is_favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                  className="w-6 h-6 flex items-center justify-center rounded hover:opacity-90 transition-all"
                  style={{ color: lead.is_favorite ? "#f59e0b" : T.t3 }}
                >
                  {lead.is_favorite ? Icons.starFilled : Icons.starEmpty}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleContactedManual(lead)}
                  title={
                    lead.status === "ct"
                      ? "Retirer le statut « Contacté manuel »"
                      : "Marquer comme contacté manuel"
                  }
                  className="w-6 h-6 flex items-center justify-center rounded hover:opacity-90 transition-all"
                  style={{ color: lead.status === "ct" ? T.acc : T.t3 }}
                >
                  {lead.status === "ct" ? Icons.manualContactFilled : Icons.manualContactEmpty}
                </button>
                <Link href={`/leads/${lead.id}`}>
                  <IconBtn icon={Icons.eye} />
                </Link>
                <IconBtn icon={Icons.trash} danger onClick={() => handleDelete(lead.id)} />
              </div>
            </div>
            );
          })}
          {!isLoading && viewMode === "prospection" && items.map((lead, i) => {
            const tel = leadPhoneDisplay(lead);
            const telHref = tel ? phoneToTelHref(tel) : null;
            const phonesStr = tel || (lead.phones?.length ? lead.phones.join(" · ") : "—");
            const tagsRow = tagsForListRow(lead);
            const created = lead.created_at
              ? new Date(lead.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "2-digit" })
              : "—";
            return (
            <div
              key={lead.id}
              className={`grid gap-2 px-4 py-2 items-start border-b animate-fade-in text-[11px] ${prospectGridCols}`}
              style={{ borderColor: i < items.length - 1 ? T.b1 : "transparent" }}
            >
              <div className="min-w-0">
                <Link href={`/leads/${lead.id}`} className="font-semibold hover:opacity-90 break-words" style={{ color: T.t1 }}>
                  {lead.company_name ?? "—"}
                </Link>
                <div className="text-[10px] mt-0.5 truncate" style={{ color: T.t3 }}>{lead.primary_email?.split("@")[1] ?? "—"}</div>
              </div>
              <div className="min-w-0">
                <a href={lead.url} target="_blank" rel="noreferrer" className="break-all line-clamp-2 hover:opacity-90" style={{ color: T.acc }}>
                  {lead.url}
                </a>
              </div>
              <div className="text-[11px] break-all min-w-0" style={{ color: T.t3 }}>{lead.primary_email ?? "—"}</div>
              <div className="flex items-start gap-1.5 min-w-0">
                <div className="text-[11px] font-mono break-all min-w-0 flex-1" style={{ color: T.t2 }}>
                  {telHref ? (
                    <a
                      href={telHref}
                      className="break-all hover:underline"
                      style={{ color: T.acc }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {phonesStr}
                    </a>
                  ) : (
                    phonesStr
                  )}
                </div>
                {callingTagId != null && (
                  <button
                    type="button"
                    title={hasCallingTag(lead) ? "Retirer le tag calling" : "Tag calling — contacté par téléphone"}
                    onClick={() => handleToggleCallingTag(lead)}
                    className="shrink-0 flex items-center justify-center rounded-lg border px-1.5 py-1 transition-all hover:opacity-90"
                    style={{
                      borderColor: hasCallingTag(lead) ? "#22c55e" : T.b2,
                      background: hasCallingTag(lead) ? "#22c55e28" : T.bg3,
                      color: hasCallingTag(lead) ? "#22c55e" : T.t3,
                    }}
                  >
                    <span className="flex flex-col items-center leading-none gap-0.5">
                      <span className="scale-90 origin-center">{Icons.phone}</span>
                      <span className="text-[8px] font-bold uppercase">call</span>
                    </span>
                  </button>
                )}
              </div>
              <div style={{ color: T.t2 }}>{lead.sector ?? "—"}</div>
              <div className="font-mono text-[11px]" style={{ color: T.t3 }}>{lead.country ?? "—"}</div>
              <ScorePill score={lead.quality_score} />
              <div className="flex flex-col gap-1 min-w-0">
                <StatusPill status={lead.status} />
                {lead.status === "ct" && manualNoReplyTagId != null && manualRepliedTagId != null && (
                  <div className="flex gap-0.5 flex-wrap items-center" title="Suivi réponse (contact manuel)">
                    <button
                      type="button"
                      onClick={() => handleSetManualReplyTag(lead, "clear")}
                      className="text-[8px] px-1 py-0 rounded border leading-tight"
                      style={{
                        borderColor: manualReplySlug(lead) == null ? T.acc : T.b2,
                        background: manualReplySlug(lead) == null ? T.acc + "22" : T.bg3,
                        color: T.t2,
                      }}
                    >
                      —
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetManualReplyTag(lead, "no_reply")}
                      className="text-[8px] px-1 py-0 rounded border leading-tight font-semibold"
                      style={{
                        borderColor: manualReplySlug(lead) === "manual_no_reply" ? "#94a3b8" : T.b2,
                        background: manualReplySlug(lead) === "manual_no_reply" ? "#94a3b828" : T.bg3,
                        color: "#94a3b8",
                      }}
                    >
                      SR
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetManualReplyTag(lead, "replied")}
                      className="text-[8px] px-1 py-0 rounded border leading-tight font-semibold"
                      style={{
                        borderColor: manualReplySlug(lead) === "manual_replied" ? "#34d399" : T.b2,
                        background: manualReplySlug(lead) === "manual_replied" ? "#34d39928" : T.bg3,
                        color: "#34d399",
                      }}
                    >
                      OK
                    </button>
                  </div>
                )}
              </div>
              <div className="truncate text-[10px]" style={{ color: T.t3 }} title={lead.category?.name ?? ""}>
                {lead.category?.name ?? "—"}
              </div>
              <div className="flex gap-1 flex-wrap">
                {tagsRow.slice(0, 3).map((tag) => (
                  <span
                    key={tag.id}
                    className="px-1 py-0.5 rounded text-[9px] font-medium"
                    style={{ color: T.t2, background: T.bg3, border: `1px solid ${T.b2}` }}
                  >
                    {tag.name}
                  </span>
                ))}
                {tagsRow.length > 3 && <span style={{ color: T.t3 }}>+{tagsRow.length - 3}</span>}
              </div>
              <div className="font-mono text-[10px]" style={{ color: T.t3 }}>{created}</div>
              <div className="flex gap-1 items-center flex-wrap">
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(lead)}
                  title={lead.is_favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                  className="w-6 h-6 flex items-center justify-center rounded hover:opacity-90"
                  style={{ color: lead.is_favorite ? "#f59e0b" : T.t3 }}
                >
                  {lead.is_favorite ? Icons.starFilled : Icons.starEmpty}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleContactedManual(lead)}
                  title={
                    lead.status === "ct"
                      ? "Retirer le statut « Contacté manuel »"
                      : "Marquer comme contacté manuel"
                  }
                  className="w-6 h-6 flex items-center justify-center rounded hover:opacity-90"
                  style={{ color: lead.status === "ct" ? T.acc : T.t3 }}
                >
                  {lead.status === "ct" ? Icons.manualContactFilled : Icons.manualContactEmpty}
                </button>
                <Link href={`/leads/${lead.id}`}>
                  <IconBtn icon={Icons.eye} />
                </Link>
                <IconBtn icon={Icons.trash} danger onClick={() => handleDelete(lead.id)} />
              </div>
            </div>
            );
          })}
          {!isLoading && items.length === 0 && (
            <div className="text-center py-8 text-sm" style={{ color: T.t3 }}>Aucun lead trouvé</div>
          )}
        </div>
        </div>
        </div>
      </div>
      )}

      {data && data.pages > 1 && viewMode !== "integration" && (
        <div className="flex flex-wrap justify-center items-center gap-2">
          <button
            type="button"
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 text-sm border rounded disabled:opacity-40 hover:opacity-90"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t2 }}
          >
            Précédent
          </button>
          <span className="px-3 py-1.5 text-sm" style={{ color: T.t3 }}>
            Page {page} / {data.pages}
            {viewMode === "prospection" && total > 0 && (
              <span className="text-[11px] opacity-90"> · {total.toLocaleString("fr-FR")} résultat(s) au total</span>
            )}
          </span>
          <button
            type="button"
            onClick={() => setPage(Math.min(data.pages, page + 1))}
            disabled={page === data.pages}
            className="px-3 py-1.5 text-sm border rounded disabled:opacity-40 hover:opacity-90"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t2 }}
          >
            Suivant
          </button>
        </div>
      )}
    </div>
  );
}

export default function LeadsPage() {
  const { phase, retry } = useAdminPageAccess();
  return (
    <AdminPageGate phase={phase} onRetry={retry}>
      <Suspense
        fallback={
          <div
            className="flex flex-1 flex-col items-center justify-center min-h-[40vh] text-sm"
            style={{ color: T.t3 }}
          >
            Chargement…
          </div>
        }
      >
        <LeadsPageContent />
      </Suspense>
    </AdminPageGate>
  );
}
