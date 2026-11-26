"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { leadsApi, tagsApi, categoriesApi } from "@/lib/api";
import type { Lead, PaginatedResponse, CategoryFlat } from "@/lib/types";
import { T } from "@/lib/theme";
import {
  createIntegrationLead,
  fetchIntegrationCompanies,
  fetchIntegrationLeads,
  leadNexusToCrmBody,
  type IntegrationCompany,
} from "@/lib/crm-integration";
import { Icons } from "@/components/ui/icons";
import { ScorePill, StatusPill } from "@/components/ui";
import { phoneToTelHref } from "@/lib/utils";

const SECTORS = [
  "restauration",
  "hôtellerie",
  "immobilier",
  "automobile",
  "bâtiment",
  "beauté",
  "santé",
  "e-commerce",
  "tourisme",
  "service",
];

const PAGE_SIZE = 50;

/** Filtre métier : contact manuel + tag « a répondu » | statut qualifié (+ catégorie optionnelle) */
export type IntegrationSegment = "manual_replied" | "qualified";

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
  return lead.phones?.map((x) => x?.trim()).find(Boolean) ?? "";
}

function normalizeEmail(s: string): string {
  return s.trim().toLowerCase();
}

export function LeadsAddIntegration() {
  const [companies, setCompanies] = useState<IntegrationCompany[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [crmLoadErr, setCrmLoadErr] = useState<string | null>(null);

  const [segment, setSegment] = useState<IntegrationSegment>("manual_replied");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [sector, setSector] = useState("");
  const [country, setCountry] = useState("");
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [page, setPage] = useState(1);
  const [dupBanner, setDupBanner] = useState<string | null>(null);

  const { data: allTags } = useSWR("tags-crm-integration", tagsApi.list, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });
  const manualRepliedTagId = allTags?.find((t) => t.slug === "manual_replied")?.id;

  const { data: flatCats } = useSWR<CategoryFlat[]>("categories-flat-integration", categoriesApi.flat, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });

  const listParams = useMemo(() => {
    const base: Record<string, unknown> = {
      page,
      size: PAGE_SIZE,
      order_by: "created_at",
    };
    if (debouncedSearch.trim()) base.search = debouncedSearch.trim();
    if (sector) base.sector = sector;
    if (country.trim()) base.country = country.trim();

    if (segment === "manual_replied") {
      base.status = "ct";
      if (manualRepliedTagId != null) base.tag_id = manualRepliedTagId;
    } else {
      base.status = "pm";
      if (categoryId != null) base.category_id = categoryId;
    }
    return base;
  }, [page, debouncedSearch, sector, country, segment, manualRepliedTagId, categoryId]);

  const canList =
    segment === "qualified" || (segment === "manual_replied" && manualRepliedTagId != null);

  const swrKey = canList ? (["leads-integration", listParams] as const) : null;
  const { data, isLoading, error: listError, mutate } = useSWR<PaginatedResponse<Lead>>(
    swrKey,
    () => leadsApi.list(listParams)
  );

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = data?.pages ?? 1;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setCrmLoadErr(null);
      try {
        const { companies: list } = await fetchIntegrationCompanies();
        if (!cancelled) {
          setCompanies(list);
          if (list.length === 1) setCompanyId(list[0].id);
        }
      } catch (e) {
        if (!cancelled) setCrmLoadErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setPage(1);
  }, [segment, debouncedSearch, sector, country, categoryId, manualRepliedTagId]);

  useEffect(() => {
    setDupBanner(null);
  }, [segment]);

  const [sentIds, setSentIds] = useState<Set<number>>(() => new Set());
  const [rowBusy, setRowBusy] = useState<number | null>(null);
  const [rowErr, setRowErr] = useState<Record<number, string>>({});

  const handleSend = useCallback(
    async (lead: Lead) => {
      if (!companyId) return;
      setRowBusy(lead.id);
      setRowErr((e) => {
        const n = { ...e };
        delete n[lead.id];
        return n;
      });
      try {
        const body = leadNexusToCrmBody(lead, companyId);
        await createIntegrationLead(body);
        setSentIds((prev) => new Set(prev).add(lead.id));
        await mutate();
      } catch (err) {
        setRowErr((e) => ({
          ...e,
          [lead.id]: err instanceof Error ? err.message : String(err),
        }));
      } finally {
        setRowBusy(null);
      }
    },
    [companyId, mutate]
  );

  const checkCrmDuplicate = useCallback(
    async (lead: Lead) => {
      if (!companyId) return;
      const q = lead.primary_email?.trim() || lead.company_name?.trim() || "";
      if (!q) {
        setDupBanner("Renseignez au moins un email ou nom d’entreprise sur le lead pour l’anti-doublon.");
        return;
      }
      setDupBanner(null);
      try {
        const { leads: crmLeads } = await fetchIntegrationLeads(companyId, q);
        const dup = crmLeads.some(
          (l) =>
            (lead.primary_email &&
              l.email &&
              normalizeEmail(l.email) === normalizeEmail(lead.primary_email)) ||
            (l.companyName && lead.company_name && l.companyName === lead.company_name)
        );
        if (dup) {
          setRowErr((e) => ({
            ...e,
            [lead.id]: "Doublon probable côté CRM (email ou société) — vérifier avant renvoi.",
          }));
          setDupBanner("Doublon probable détecté pour ce lead (voir ligne).");
        } else {
          setRowErr((e) => {
            const n = { ...e };
            delete n[lead.id];
            return n;
          });
          setDupBanner("Aucun doublon évident côté CRM pour cette recherche.");
        }
      } catch (err) {
        setDupBanner(err instanceof Error ? err.message : String(err));
      }
    },
    [companyId]
  );

  const tagMissing = segment === "manual_replied" && manualRepliedTagId == null;

  return (
    <div className="flex flex-col gap-4 p-4 md:p-5 w-full min-w-0 max-w-[1600px]">
      <div>
        <h2 className="text-sm font-semibold" style={{ color: T.t1 }}>
          Envoi vers le CRM (depuis LeadNexus)
        </h2>
        <p className="text-[12px] mt-1 leading-relaxed" style={{ color: T.t3 }}>
          Liste filtrée des leads locaux : <strong style={{ color: T.t2 }}>contact manuel + réponse</strong> ou{" "}
          <strong style={{ color: T.t2 }}>qualifiés</strong>. Envoi via proxy Next (
          <code className="font-mono text-[11px]">INTEGRATION_API_KEY</code>,{" "}
          <code className="font-mono text-[11px]">INTEGRATION_CRM_BASE_URL</code>). Voir{" "}
          <code className="font-mono text-[11px]">INTEGRATION-API.md</code>.
        </p>
      </div>

      {crmLoadErr && (
        <div
          className="rounded-lg border px-3 py-2 text-[13px]"
          style={{ borderColor: "#ef444488", color: "#f87171", background: "#450a0a33" }}
        >
          CRM : {crmLoadErr}
        </div>
      )}

      <div className="rounded-lg border px-3 py-2.5" style={{ borderColor: T.b2, background: T.bg1 }}>
        <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.t3 }}>
          Entreprise cible (CRM)
        </label>
        <select
          value={companyId}
          onChange={(e) => setCompanyId(e.target.value)}
          className="w-full max-w-md rounded-md border px-2.5 py-2 text-sm outline-none"
          style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
        >
          <option value="">— Choisir —</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div
        className="rounded-lg border px-3 py-3 space-y-3"
        style={{ borderColor: T.b2, background: T.bg1 }}
      >
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: T.t3 }}>
            Segment
          </span>
          <button
            type="button"
            onClick={() => setSegment("manual_replied")}
            className="px-3 py-1.5 rounded-md text-xs font-semibold border transition-all"
            style={{
              borderColor: segment === "manual_replied" ? T.acc : T.b2,
              background: segment === "manual_replied" ? T.acc + "22" : T.bg3,
              color: segment === "manual_replied" ? T.acc : T.t2,
            }}
          >
            Contact manuel + réponse
          </button>
          <button
            type="button"
            onClick={() => {
              setSegment("qualified");
              setCategoryId(undefined);
            }}
            className="px-3 py-1.5 rounded-md text-xs font-semibold border transition-all"
            style={{
              borderColor: segment === "qualified" ? T.greenText : T.b2,
              background: segment === "qualified" ? "#22c55e22" : T.bg3,
              color: segment === "qualified" ? T.greenText : T.t2,
            }}
          >
            Qualifiés
          </button>
        </div>

        {tagMissing && (
          <p className="text-[12px]" style={{ color: "#fbbf24" }}>
            Tag « A répondu (manuel) » introuvable — exécutez Admin → init tags ou créez le tag{" "}
            <code className="font-mono text-[11px]">manual_replied</code>.
          </p>
        )}

        <div className="flex flex-wrap gap-2 items-end">
          <div className="min-w-[200px] flex-1">
            <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>
              Recherche
            </label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Entreprise, email, URL…"
              className="w-full rounded-md border px-2.5 py-2 text-sm outline-none"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            />
          </div>
          <div className="min-w-[130px]">
            <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>
              Secteur
            </label>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="w-full rounded-md border px-2.5 py-2 text-sm outline-none"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            >
              <option value="">Tous</option>
              {SECTORS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[120px]">
            <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>
              Pays
            </label>
            <input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="France…"
              className="w-full rounded-md border px-2.5 py-2 text-sm outline-none"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            />
          </div>
          {segment === "qualified" && (
            <div className="min-w-[200px] max-w-[280px]">
              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>
                Catégorie (LeadNexus)
              </label>
              <select
                value={categoryId ?? ""}
                onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : undefined)}
                className="w-full rounded-md border px-2.5 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="">Toutes</option>
                {(flatCats ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {"—".repeat(Math.max(0, c.depth))} {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <div
        className="rounded-xl border overflow-hidden flex flex-col min-h-[200px]"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <div className="px-3 py-2 border-b flex flex-wrap items-center gap-2" style={{ borderColor: T.b1, background: T.bg1 }}>
          <span className="text-[11px] font-medium" style={{ color: T.t3 }}>
            {total.toLocaleString("fr-FR")} lead(s)
            {segment === "manual_replied" && " · statut « Contacté manuel » + tag « A répondu »"}
            {segment === "qualified" && " · statut « Qualifié » (filtre catégorie LeadNexus optionnel)"}
          </span>
        </div>
        {dupBanner && (
          <div className="px-3 py-2 text-[12px] border-b" style={{ borderColor: T.b1, color: T.t2, background: T.bg3 }}>
            {dupBanner}
          </div>
        )}

        <div className="overflow-x-auto">
          {listError && (
            <div className="p-4 text-sm" style={{ color: "#f87171" }}>
              {listError instanceof Error ? listError.message : String(listError)}
            </div>
          )}
          {isLoading && (
            <div className="text-center py-10 text-sm" style={{ color: T.t3 }}>
              Chargement…
            </div>
          )}
          {!isLoading && !canList && (
            <div className="text-center py-10 text-sm" style={{ color: T.t3 }}>
              Impossible de charger la liste (tag manquant).
            </div>
          )}
          {!isLoading && canList && items.length === 0 && (
            <div className="text-center py-10 text-sm" style={{ color: T.t3 }}>
              Aucun lead pour ces filtres.
            </div>
          )}
          {!isLoading && canList && items.length > 0 && (
            <table className="w-full text-left text-[12px] border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b" style={{ borderColor: T.b1 }}>
                  <th className="px-3 py-2 font-bold uppercase text-[9.5px] tracking-wider" style={{ color: T.t3 }}>
                    Entreprise
                  </th>
                  <th className="px-3 py-2 font-bold uppercase text-[9.5px] tracking-wider" style={{ color: T.t3 }}>
                    Email
                  </th>
                  <th className="px-3 py-2 font-bold uppercase text-[9.5px] tracking-wider" style={{ color: T.t3 }}>
                    Tél.
                  </th>
                  <th className="px-3 py-2 font-bold uppercase text-[9.5px] tracking-wider" style={{ color: T.t3 }}>
                    Pays
                  </th>
                  <th className="px-3 py-2 font-bold uppercase text-[9.5px] tracking-wider" style={{ color: T.t3 }}>
                    Score
                  </th>
                  <th className="px-3 py-2 font-bold uppercase text-[9.5px] tracking-wider" style={{ color: T.t3 }}>
                    Statut
                  </th>
                  <th className="px-3 py-2 font-bold uppercase text-[9.5px] tracking-wider" style={{ color: T.t3 }}>
                    Catégorie
                  </th>
                  <th className="px-3 py-2 font-bold uppercase text-[9.5px] tracking-wider text-right" style={{ color: T.t3 }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((lead) => {
                  const tel = leadPhoneDisplay(lead);
                  const telHref = tel ? phoneToTelHref(tel) : null;
                  const busy = rowBusy === lead.id;
                  const sent = sentIds.has(lead.id);
                  const err = rowErr[lead.id];
                  return (
                    <tr key={lead.id} className="border-b" style={{ borderColor: T.b1 }}>
                      <td className="px-3 py-2 align-top">
                        <Link
                          href={`/leads/${lead.id}`}
                          className="font-semibold hover:opacity-90 break-words"
                          style={{ color: T.t1 }}
                        >
                          {lead.company_name ?? "—"}
                        </Link>
                        <div className="text-[10px] truncate mt-0.5 font-mono" style={{ color: T.t3 }}>
                          {lead.url}
                        </div>
                      </td>
                      <td className="px-3 py-2 align-top break-all" style={{ color: T.t3 }}>
                        {lead.primary_email ?? "—"}
                      </td>
                      <td className="px-3 py-2 align-top font-mono text-[11px]" style={{ color: T.t2 }}>
                        {telHref ? (
                          <a href={telHref} className="hover:underline" style={{ color: T.acc }}>
                            {tel}
                          </a>
                        ) : (
                          tel || "—"
                        )}
                      </td>
                      <td className="px-3 py-2 align-top" style={{ color: T.t3 }}>
                        {lead.country ?? "—"}
                      </td>
                      <td className="px-3 py-2 align-top">
                        <ScorePill score={lead.quality_score} />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <StatusPill status={lead.status} />
                      </td>
                      <td className="px-3 py-2 align-top max-w-[140px] truncate" style={{ color: T.t3 }} title={lead.category?.name ?? ""}>
                        {lead.category?.name ?? "—"}
                      </td>
                      <td className="px-3 py-2 align-top text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {err && (
                            <span className="text-[10px] text-left max-w-[180px]" style={{ color: "#f87171" }}>
                              {err}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={!companyId || busy || sent}
                            onClick={() => checkCrmDuplicate(lead)}
                            className="px-2 py-1 rounded border text-[10px] font-semibold disabled:opacity-35"
                            style={{ borderColor: T.b2, color: T.t2, background: T.bg3 }}
                          >
                            Anti-doublon
                          </button>
                          <button
                            type="button"
                            disabled={!companyId || busy || sent}
                            onClick={() => handleSend(lead)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold disabled:opacity-35"
                            style={{ background: sent ? "#22c55e33" : T.acc, color: sent ? "#34d399" : "#0a0a0a" }}
                          >
                            {Icons.plus}
                            {sent ? "Envoyé" : busy ? "…" : "CRM"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {canList && pages > 1 && (
        <div className="flex flex-wrap justify-center items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 text-sm border rounded disabled:opacity-40"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t2 }}
          >
            Précédent
          </button>
          <span className="px-3 py-1.5 text-sm" style={{ color: T.t3 }}>
            Page {page} / {pages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            disabled={page === pages}
            className="px-3 py-1.5 text-sm border rounded disabled:opacity-40"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t2 }}
          >
            Suivant
          </button>
        </div>
      )}
    </div>
  );
}
