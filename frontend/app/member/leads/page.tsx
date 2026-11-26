"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { M } from "@/lib/member-theme";
import { phoneToTelHref } from "@/lib/utils";
import {
  leadsApi,
  memberClassementApi,
  type MemberClassementCreatePayload,
  type MemberClassementRow,
} from "@/lib/api";
import { readStoredAuthUser } from "@/lib/user-role";
import { isCloserRole, isPureCloserRole, isSetterCloserRole } from "@/lib/user-role-guards";
import { leadPresenceLabel, useSetterLeadPresenceMap } from "@/hooks/useSetterLeadPresence";
import { revalidateMemberWorkspace } from "@/lib/member-workspace-revalidate";
import type { Lead, PaginatedResponse } from "@/lib/types";
import {
  type MemberLeadFiltre,
  isMemberLeadFiltre,
  loadMemberLocalLeads,
  getMemberUserIdFromStorage,
  clearMemberLocalLeadsStorage,
} from "@/lib/member-leads-local";
import {
  PIPELINE_STATUS_CONFIG,
  pipelineStatusDisplayForBaseCentraleList,
  BASE_CENTRALE_NC_STATUS_HELP,
  BASE_CENTRALE_EXCLUDE_HELP,
  type PipelineStatusCode,
} from "@/lib/member-pipeline-config";
import {
  POOL_AGE_STYLES,
  fmtDateTimeFr,
  formatAgoShortFr,
  poolAgeBucketFromUpdatedAt,
  filterRowsByPoolAge,
  sortRowsByPoolUpdatedAt,
} from "@/lib/member-pool-age";
import MemberLeadsNav from "@/components/member/MemberLeadsNav";
import MemberTutorialCoach from "@/components/member/MemberTutorialCoach";
import CloserTutorialCoach from "@/components/member/CloserTutorialCoach";
import DualTutorialCoach from "@/components/member/DualTutorialCoach";
import PoolPrometteurToolbar from "@/components/member/PoolPrometteurToolbar";
import { Modal, ConfirmDialog } from "@/components/ui/Modal";
import { staggerIn } from "@/lib/animate";
import { useSilentRefresh } from "@/hooks/useSilentRefresh";
import { useSearchHistory } from "@/hooks/useSearchHistory";
import { useMemberLeadsAuthMe } from "@/hooks/useMemberLeadsAuthMe";
import { useMemberApiListPresence } from "@/hooks/useMemberApiListPresence";
import { useMemberClassementPresence } from "@/hooks/useMemberClassementPresence";
import { useMemberApiListUrlState } from "@/hooks/useMemberApiListUrlState";
import { useMemberClassementUrlState } from "@/hooks/useMemberClassementUrlState";
import { useMemberLeadsShellUrlGuard } from "@/hooks/useMemberLeadsShellUrlGuard";
import ApiLeadDetailModal from "@/components/member/leads/ApiLeadDetailModal";
import LocalLeadDetailModal from "@/components/member/leads/LocalLeadDetailModal";
import AddLeadModal from "@/components/member/leads/AddLeadModal";
import ClassifyFromApiModal from "@/components/member/leads/ClassifyFromApiModal";
import ClassementMoveModal from "@/components/member/leads/ClassementMoveModal";
import ClassementEditModal from "@/components/member/leads/ClassementEditModal";
import MemberLeadsPaginationFooter from "@/components/member/leads/MemberLeadsPaginationFooter";
import type { ClassementMovePayload, ClassementEditSavePayload } from "@/components/member/leads/modal-utils";
import { apiLeadPhone, phoneDisplay } from "@/components/member/leads/modal-utils";

const MIGRATION_FLAG = "leadsqg_classement_migrated_v1";

/** Intervalle auto-refresh SWR (base centrale + classement) — valeur initiale harmonisée. */
const MEMBER_LEADS_SWR_REFRESH_MS = 30_000;

/** Clé SWR → requête : le refresh périodique utilise toujours page / filtres de la clé courante. */
type MemberLeadsApiListKey = readonly ["member-leads-api", number, number, string, string];

/** Base centrale membre : téléphone renseigné + indicatif pays Union européenne. */
function fetchMemberLeadsApiList(key: MemberLeadsApiListKey) {
  const [, pageArg, pageSizeArg, statusStr, searchStr] = key;
  return leadsApi.list({
    page: pageArg,
    size: pageSizeArg,
    order_by: "created_at",
    exclude_in_my_classement: true,
    has_phone: true,
    phone_eu_only: true,
    ...(statusStr ? { status: statusStr as PipelineStatusCode } : {}),
    ...(searchStr ? { search: searchStr } : {}),
  }) as Promise<PaginatedResponse<Lead>>;
}

type MemberClassementListKey = readonly ["member-classement", MemberLeadFiltre, "closer" | "setter", number, number];

function fetchMemberClassementList(key: MemberClassementListKey) {
  return memberClassementApi.list(key[1], key[3], key[4]);
}

function crmExportStatusBadge(lead: MemberClassementRow): {
  label: string;
  border: string;
  bg: string;
  color: string;
} | null {
  const s = lead.crm_export_status ?? "none";
  if (s === "none") return null;
  if (s === "pending")
    return { label: "En attente envoi CRM", border: "#b45309", bg: "rgba(245,158,11,0.15)", color: "#fbbf24" };
  if (s === "sent") return { label: "Transmis au CRM", border: "#166534", bg: "#052e16", color: "#4ade80" };
  if (s === "realignement")
    return { label: "Révision demandée", border: "#c2410c", bg: "rgba(251,146,60,0.12)", color: "#fb923c" };
  if (s === "revoked")
    return { label: "Envoi CRM révoqué", border: "#991b1b", bg: "rgba(248,113,113,0.12)", color: "#f87171" };
  return null;
}

function canRequestCrmExport(lead: MemberClassementRow): boolean {
  const s = lead.crm_export_status ?? "none";
  return s === "none" || s === "realignement" || s === "revoked";
}

const BASE_HELP_DISMISSED_KEY = "base_help_dismissed";

function MemberApiListView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const me = useMemberLeadsAuthMe();
  /** Uniquement closer sans colonnes setter : pas de « Classer » depuis la base (pool via « À closer »). Les setter et setter_closer gardent « Classer ». */
  const closerBlocksClassify = isPureCloserRole(me?.role);
  const setterPresence = useSetterLeadPresenceMap(me?.id);
  const [classifyLead, setClassifyLead] = useState<Lead | null>(null);
  const [infoLead, setInfoLead] = useState<Lead | null>(null);
  const [helpDismissed, setHelpDismissed] = useState(false);
  const { pushViewed: pushViewedHistory } = useSearchHistory();

  useEffect(() => {
    try {
      setHelpDismissed(localStorage.getItem(BASE_HELP_DISMISSED_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  useMemberApiListPresence(me?.role, classifyLead, infoLead);

  const { page, statusFilter, highlightParam, listKey, setPage } = useMemberApiListUrlState(
    searchParams,
    router,
  );

  const isModalOpen = !!(classifyLead || infoLead);

  const { data, error, isLoading, mutate } = useSWR(
    listKey as MemberLeadsApiListKey,
    fetchMemberLeadsApiList,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 2000,
      refreshInterval: isModalOpen ? 0 : MEMBER_LEADS_SWR_REFRESH_MS,
    },
  );
  /** Ne pas déduire maxPage tant que la réponse n’est pas là : sinon maxPage=1 pendant le fetch et l’effet remet page à 1. */
  const maxPage = Math.max(1, data != null ? (data.pages ?? 1) : page);

  useEffect(() => {
    if (!highlightParam) return;
    const row = document.querySelector(`[data-lead-id="${highlightParam}"]`);
    if (row) {
      row.scrollIntoView({ behavior: "smooth", block: "center" });
      row.classList.add("row-highlight");
    }
  }, [highlightParam]);

  useEffect(() => {
    if (!infoLead) return;
    pushViewedHistory({
      id: infoLead.id,
      type: "base",
      company_name: infoLead.company_name ?? infoLead.url,
      sector: infoLead.sector ?? undefined,
      primary_phone: infoLead.primary_phone ?? undefined,
      status: infoLead.status,
      url: infoLead.url,
    });
  }, [infoLead, pushViewedHistory]);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  useEffect(() => {
    if (data == null) return;
    const mp = Math.max(1, data.pages ?? 1);
    if (page > mp && mp >= 1) setPage(1);
  }, [page, data, setPage]);

  const [pageInput, setPageInput] = useState(String(page));
  useEffect(() => {
    setPageInput(String(Math.min(page, maxPage)));
  }, [page, maxPage]);

  const goToPage = useCallback(() => {
    const n = parseInt(pageInput.trim(), 10);
    if (!Number.isFinite(n)) {
      setPageInput(String(Math.min(page, maxPage)));
      return;
    }
    setPage(Math.min(Math.max(1, n), maxPage));
  }, [pageInput, maxPage, setPage, page]);

  useEffect(() => {
    if (!classifyLead && !infoLead) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setClassifyLead(null);
        setInfoLead(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [classifyLead, infoLead]);

  const handleClassifySave = useCallback(
    async (payload: MemberClassementCreatePayload) => {
      await memberClassementApi.create(payload);
      await mutate();
      revalidateMemberWorkspace();
      // Redirige vers l'onglet classement correspondant pour que l'utilisateur voie la fiche créée.
      const next = new URLSearchParams(searchParams.toString());
      next.set("filtre", payload.filtre);
      next.delete("page");
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
    },
    [mutate, router, searchParams],
  );

  const footer = (
    <MemberLeadsPaginationFooter page={page} maxPage={maxPage} pageInput={pageInput} setPageInput={setPageInput} setPage={setPage} goToPage={goToPage} />
  );

  return (
    <div className="flex flex-col gap-4 min-h-0 flex-1">
      {infoLead ? <ApiLeadDetailModal lead={infoLead} onClose={() => setInfoLead(null)} /> : null}
      {classifyLead ? (
        <ClassifyFromApiModal lead={classifyLead} onClose={() => setClassifyLead(null)} onSave={handleClassifySave} />
      ) : null}

      {!helpDismissed && (
        <div
          className="flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-[12px]"
          style={{ borderColor: M.borderSubtle, background: M.elevated, color: M.textSecondary }}
        >
          <span>{BASE_CENTRALE_EXCLUDE_HELP}</span>
          <button
            type="button"
            className="shrink-0 rounded px-1.5 py-0.5 text-[14px] leading-none hover:opacity-80"
            style={{ color: M.textMuted }}
            aria-label="Fermer cette aide"
            onClick={() => {
              setHelpDismissed(true);
              try {
                localStorage.setItem(BASE_HELP_DISMISSED_KEY, "1");
              } catch {
                /* ignore */
              }
            }}
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <span style={{ color: M.textSecondary }}>Filtre base :</span>
        <span
          className="inline-flex items-center rounded-md border px-2 py-0.5 font-medium"
          style={{
            borderColor: `${M.acc}44`,
            color: M.acc,
            background: `${M.acc}12`,
          }}
        >
          Téléphone Union européenne
        </span>
        {statusFilter ? (
          <>
            <span
              className="inline-flex items-center rounded-md border px-2 py-0.5 font-medium"
              style={{
                borderColor: PIPELINE_STATUS_CONFIG[statusFilter].border,
                color: PIPELINE_STATUS_CONFIG[statusFilter].color,
                background: PIPELINE_STATUS_CONFIG[statusFilter].bg,
              }}
            >
              {PIPELINE_STATUS_CONFIG[statusFilter].label}
            </span>
            <button
              type="button"
              className="underline font-medium"
              style={{ color: M.acc }}
              onClick={() => {
                const next = new URLSearchParams(searchParams.toString());
                next.delete("status");
                next.delete("page");
                router.replace(`/member/leads?${next.toString()}`, { scroll: false });
              }}
            >
              Retirer le filtre statut
            </button>
          </>
        ) : null}
      </div>

      {error ? (
        <p className="text-sm" style={{ color: "#f87171" }}>
          {String(error instanceof Error ? error.message : error)}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]" style={{ color: M.textMuted }}>
        <span>
          {isLoading ? "Chargement…" : `${total} lead${total > 1 ? "s" : ""}`}
        </span>
      </div>

      <div
        className="rounded-xl border overflow-hidden flex-1 min-h-[200px] flex flex-col"
        style={{ borderColor: M.borderSubtle, background: M.surface }}
      >
        <div className="overflow-x-auto overflow-y-auto flex-1">
          <table className="w-full text-left text-[12px] border-collapse min-w-[700px]">
            <thead>
              <tr style={{ borderBottom: `1px solid ${M.borderSubtle}`, background: M.elevated }}>
                <th className="py-2.5 px-3 font-semibold" style={{ color: M.textMuted }}>
                  Entreprise
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap" style={{ color: M.textMuted }}>
                  <span className="inline-flex items-center gap-1">
                    Statut pipeline
                    <span
                      className="inline-flex h-[18px] w-[18px] shrink-0 cursor-help items-center justify-center rounded-full border text-[11px] font-bold leading-none"
                      style={{ borderColor: M.borderSubtle, color: M.textSecondary }}
                      title={BASE_CENTRALE_NC_STATUS_HELP}
                      aria-label="Aide : différence Disponible / Non contacté"
                    >
                      ?
                    </span>
                  </span>
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap" style={{ color: M.textMuted }}>
                  Téléphone
                </th>
                <th className="py-2.5 px-3 font-semibold" style={{ color: M.textMuted }}>
                  Secteur
                </th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap w-[1%]" style={{ color: M.textMuted }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((lead) => {
                const phone = apiLeadPhone(lead) || "—";
                const statusCfg = pipelineStatusDisplayForBaseCentraleList(lead.status as PipelineStatusCode);
                const presenceState = setterPresence.get(lead.id);
                return (
                  <tr
                    key={lead.id}
                    data-lead-id={lead.id}
                    style={{
                      borderBottom: `1px solid ${M.borderSubtle}`,
                      ...(presenceState
                        ? {
                            background: "rgba(251, 191, 36, 0.1)",
                            boxShadow: `inset 3px 0 0 0 #f59e0b`,
                          }
                        : {}),
                    }}
                    className="hover:opacity-95"
                  >
                    <td className="py-2.5 px-3 align-top max-w-[min(100vw,260px)]">
                      <Link
                        href={`/member/leads/${lead.id}`}
                        className="font-semibold break-words hover:underline block"
                        style={{ color: M.textPrimary }}
                      >
                        {lead.company_name?.trim() || "—"}
                      </Link>
                      {presenceState ? (
                        <span className="block mt-1 text-[10px] font-semibold" style={{ color: "#d97706" }}>
                          {leadPresenceLabel(presenceState)}
                        </span>
                      ) : null}
                      {lead.url?.trim() ? (
                        <a
                          href={lead.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] break-all line-clamp-1 hover:underline block mt-0.5"
                          style={{ color: M.acc }}
                        >
                          {lead.url.replace(/^https?:\/\//, "")}
                        </a>
                      ) : null}
                    </td>
                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      {statusCfg ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border"
                          style={{ color: statusCfg.color, background: statusCfg.bg, borderColor: statusCfg.border }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: statusCfg.color }} />
                          {statusCfg.label}
                        </span>
                      ) : (
                        <span style={{ color: M.textMuted }}>—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      {phone !== "—" ? (
                        <a href={phoneToTelHref(phone) ?? "#"} className="hover:underline" style={{ color: M.textSecondary }}>
                          {phone}
                        </a>
                      ) : (
                        <span style={{ color: M.textMuted }}>—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top" style={{ color: M.textSecondary }}>
                      {lead.sector?.trim() || "—"}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex flex-row flex-nowrap items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => setInfoLead(lead)}
                          className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap"
                          style={{ borderColor: M.borderDefault, color: M.textSecondary, background: M.elevated }}
                        >
                          Voir
                        </button>
                        {!closerBlocksClassify ? (
                          <button
                            type="button"
                            onClick={() => setClassifyLead(lead)}
                            className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap"
                            style={{ borderColor: M.acc + "66", color: M.acc, background: M.acc + "12" }}
                          >
                            Classer
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {footer}
      </div>

      {!isLoading && items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="text-4xl opacity-30">📋</span>
          <p className="text-[14px] font-medium" style={{ color: M.textSecondary }}>Aucun lead à afficher</p>
          <p className="text-[12px] max-w-xs leading-relaxed" style={{ color: M.textMuted }}>
            La base centrale est vide pour ce filtre. Essayez un autre statut ou revenez plus tard.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function MemberClassementView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const me = useMemberLeadsAuthMe();
  const setterPresence = useSetterLeadPresenceMap(me?.id);
  /** Rôle depuis `/auth/me` si chargé, sinon cache local — évite isCloser=false au 1er rendu (section légale masquée). */
  const isCloser = useMemo(() => {
    const r = me?.role ?? readStoredAuthUser()?.role;
    return isCloserRole(r);
  }, [me]);
  const isPureCloser = useMemo(() => {
    const r = me?.role ?? readStoredAuthUser()?.role;
    return isPureCloserRole(r);
  }, [me]);
  const { pushViewed: pushViewedHistory } = useSearchHistory();
  const [detailLead, setDetailLead] = useState<MemberClassementRow | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [moveRow, setMoveRow] = useState<MemberClassementRow | null>(null);
  const [editRow, setEditRow] = useState<MemberClassementRow | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [crmExportError, setCrmExportError] = useState<string | null>(null);
  const [crmRequestingId, setCrmRequestingId] = useState<number | null>(null);
  const [releaseToBaseRow, setReleaseToBaseRow] = useState<MemberClassementRow | null>(null);
  const [releaseToBaseBusy, setReleaseToBaseBusy] = useState(false);
  const [delegateRow, setDelegateRow] = useState<MemberClassementRow | null>(null);
  const [delegateNotes, setDelegateNotes] = useState("");
  const [delegateBusy, setDelegateBusy] = useState(false);

  const presenceBaseLeadId = useMemo(() => {
    const d = detailLead?.source_lead_id ?? null;
    const e = editRow?.source_lead_id ?? null;
    return d ?? e ?? null;
  }, [detailLead, editRow]);

  useMemberClassementPresence(me?.role, presenceBaseLeadId);

  const { filtre, poolAge, poolOrder, page, pageSize, setPage, openClassementParam } = useMemberClassementUrlState(
    searchParams,
    router,
    me,
    isPureCloser,
  );

  /** Liste alignée sur le backend : pool global closer pour prometteur / attente / deal CRM (setter_closer inclus). */
  const isCloserPoolList = useMemo(() => {
    const r = me?.role ?? readStoredAuthUser()?.role;
    return (
      isPureCloserRole(r) ||
      (isSetterCloserRole(r) &&
        (filtre === "prometteur" || filtre === "attente_closing" || filtre === "deal_crm_complete"))
    );
  }, [me?.role, filtre]);

  const swrKey = useMemo(
    () => ["member-classement", filtre, isCloserPoolList ? "closer" : "setter", page, pageSize] as const,
    [filtre, isCloserPoolList, page, pageSize],
  );
  const isModalOpen = !!(
    detailLead ||
    addOpen ||
    moveRow ||
    editRow ||
    releaseToBaseRow ||
    delegateRow
  );
  const { data: classementPage, error, isLoading, isValidating, mutate } = useSWR(
    swrKey as MemberClassementListKey,
    fetchMemberClassementList,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 2000,
      refreshInterval: isModalOpen ? 0 : MEMBER_LEADS_SWR_REFRESH_MS,
    },
  );

  const leads = classementPage?.items ?? [];

  useEffect(() => {
    if (!openClassementParam || leads.length === 0) return;
    const id = parseInt(openClassementParam, 10);
    if (isNaN(id)) return;
    const row = leads.find((r) => r.id === id);
    if (row) setDetailLead(row);
  }, [openClassementParam, leads]);

  useEffect(() => {
    if (!detailLead) return;
    pushViewedHistory({
      id: detailLead.id,
      type: "classement",
      company_name: detailLead.company_name ?? detailLead.url,
      sector: detailLead.sector ?? undefined,
      primary_phone: detailLead.primary_phone ?? undefined,
      filtre: detailLead.filtre,
      notes_preview: detailLead.resume_premier_appel || detailLead.notes || undefined,
    });
  }, [detailLead, pushViewedHistory]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(MIGRATION_FLAG)) return;
    const uid = getMemberUserIdFromStorage();
    if (!uid) return;
    const old = loadMemberLocalLeads(uid);
    if (old.length === 0) {
      localStorage.setItem(MIGRATION_FLAG, "1");
      return;
    }
    let cancelled = false;
    void (async () => {
      for (const row of old) {
        if (cancelled) return;
        try {
          const migratedFiltre =
            (row as { filtre: string }).filtre === "contactee" ? "non_contacte" : row.filtre;
          await memberClassementApi.create({
            filtre: migratedFiltre,
            company_name: row.company_name,
            url: row.url,
            primary_phone: row.primary_phone,
            sector: row.sector,
            notes: row.notes,
            resume_premier_appel: "",
            info_second_appel: "",
            resume_complement: "",
            raison_perte: "",
            resume_deuxieme_appel: "",
            closing_probleme: "",
            closing_urgence: "faible",
            closing_timing_rappel: "",
            source_lead_id: row.source_lead_id ?? undefined,
          });
        } catch {
          return;
        }
      }
      if (cancelled) return;
      clearMemberLocalLeadsStorage(uid);
      localStorage.setItem(MIGRATION_FLAG, "1");
      await mutate();
      revalidateMemberWorkspace();
    })();
    return () => {
      cancelled = true;
    };
  }, [mutate]);

  useEffect(() => {
    const onUser = () => void mutate();
    window.addEventListener("user-updated", onUser);
    return () => window.removeEventListener("user-updated", onUser);
  }, [mutate]);

  useEffect(() => {
    const onOpenAdd = () => setAddOpen(true);
    window.addEventListener("leadsqg-open-add-classement", onOpenAdd);
    return () => window.removeEventListener("leadsqg-open-add-classement", onOpenAdd);
  }, []);

  const { containerRef: tableContainerRef } = useSilentRefresh(isValidating);

  const hasAnimatedLeadsRef = useRef(false);
  useEffect(() => {
    if (!isLoading && leads.length > 0 && !hasAnimatedLeadsRef.current) {
      hasAnimatedLeadsRef.current = true;
      staggerIn(".lead-table-row", { delay: 30, duration: 320, fromY: 6 });
    }
  }, [isLoading, leads.length]);

  const displayLeads = useMemo(() => {
    const raw = classementPage?.items ?? [];
    if (filtre !== "prometteur") return raw;
    const f = filterRowsByPoolAge(raw, poolAge);
    return sortRowsByPoolUpdatedAt(f, poolOrder);
  }, [classementPage?.items, filtre, poolAge, poolOrder]);

  /** Pendant le chargement SWR, pas encore de `pages` : garde la page URL pour éviter un reset intempestif. */
  const maxPage = isLoading ? Math.max(page, 1) : Math.max(1, classementPage?.pages ?? 1);

  useEffect(() => {
    if (isLoading) return;
    const mp = Math.max(1, classementPage?.pages ?? 1);
    if (page > mp && mp >= 1) setPage(1);
  }, [page, classementPage?.pages, setPage, isLoading]);

  const [pageInput, setPageInput] = useState(String(page));
  useEffect(() => {
    setPageInput(String(Math.min(page, maxPage)));
  }, [page, maxPage]);

  const goToPage = useCallback(() => {
    const n = parseInt(pageInput.trim(), 10);
    if (!Number.isFinite(n)) {
      setPageInput(String(Math.min(page, maxPage)));
      return;
    }
    setPage(Math.min(Math.max(1, n), maxPage));
  }, [pageInput, maxPage, setPage, page]);

  useEffect(() => {
    if (!detailLead && !addOpen && !moveRow && !editRow && !releaseToBaseRow && !delegateRow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDetailLead(null);
        setAddOpen(false);
        setMoveRow(null);
        setEditRow(null);
        setReleaseToBaseRow(null);
        setDelegateRow(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detailLead, addOpen, moveRow, editRow, releaseToBaseRow, delegateRow]);

  const handleMovedCategory = useCallback(
    async (newFiltre: MemberLeadFiltre, fields: ClassementMovePayload) => {
      if (!moveRow) return;
      if (newFiltre === "attente_closing") {
        const notes = fields.delegation_notes?.trim();
        if (!notes) throw new Error("Contexte de délégation obligatoire.");
        await memberClassementApi.delegateToClosingPool(moveRow.id, notes);
      } else {
        await memberClassementApi.update(moveRow.id, {
          filtre: newFiltre,
          notes: fields.notes,
          resume_premier_appel: fields.resume_premier_appel,
          resume_deuxieme_appel: fields.resume_deuxieme_appel,
          closing_probleme: fields.closing_probleme,
          closing_urgence: fields.closing_urgence,
          closing_timing_rappel: fields.closing_timing_rappel,
          info_second_appel: fields.info_second_appel,
          resume_complement: fields.resume_complement,
          raison_perte: fields.raison_perte,
        });
      }
      const next = new URLSearchParams(searchParams.toString());
      next.set("filtre", newFiltre);
      next.delete("page");
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
      await mutate();
      revalidateMemberWorkspace();
    },
    [moveRow, mutate, router, searchParams],
  );

  const handleEditClassement = useCallback(
    async (data: ClassementEditSavePayload) => {
      if (!editRow) return;
      const { client_legal, ...rest } = data;
      await memberClassementApi.update(editRow.id, {
        ...rest,
        ...(client_legal !== undefined ? { client_legal } : {}),
      });
      await mutate();
      revalidateMemberWorkspace();
    },
    [editRow, mutate],
  );

  const handleClaimCloser = useCallback(
    async (row: MemberClassementRow) => {
      setClaimError(null);
      try {
        await memberClassementApi.claimCloser(row.id);
        await mutate();
        revalidateMemberWorkspace();
      } catch {
        setClaimError("Cette fiche vient d'être prise par un autre closer — la liste a été mise à jour.");
        await mutate();
      }
    },
    [mutate],
  );

  const handleReleaseCloser = useCallback(
    async (row: MemberClassementRow) => {
      setClaimError(null);
      try {
        await memberClassementApi.releaseCloser(row.id);
        await mutate();
        revalidateMemberWorkspace();
      } catch {
        await mutate();
      }
    },
    [mutate],
  );

  const handleRequestCrmExport = useCallback(
    async (row: MemberClassementRow) => {
      setCrmExportError(null);
      setCrmRequestingId(row.id);
      try {
        await memberClassementApi.requestCrmExport(row.id);
        await mutate();
        revalidateMemberWorkspace();
      } catch (e) {
        setCrmExportError(e instanceof Error ? e.message : "Impossible d’enregistrer la demande d’envoi CRM.");
      } finally {
        setCrmRequestingId(null);
      }
    },
    [mutate],
  );

  const handleSaveAdd = useCallback(
    async (data: MemberClassementCreatePayload) => {
      await memberClassementApi.create(data);
      await mutate();
      revalidateMemberWorkspace();
      const next = new URLSearchParams(searchParams.toString());
      next.set("filtre", data.filtre);
      next.delete("page");
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
    },
    [mutate, router, searchParams],
  );

  const handleConfirmReleaseToBase = useCallback(async () => {
    if (!releaseToBaseRow) return;
    setReleaseToBaseBusy(true);
    try {
      await memberClassementApi.releaseToBase(releaseToBaseRow.id);
      setReleaseToBaseRow(null);
      await mutate();
      revalidateMemberWorkspace();
    } finally {
      setReleaseToBaseBusy(false);
    }
  }, [releaseToBaseRow, mutate]);

  const handleConfirmDelegate = useCallback(async () => {
    if (!delegateRow || !delegateNotes.trim()) return;
    setDelegateBusy(true);
    try {
      await memberClassementApi.delegateToClosingPool(delegateRow.id, delegateNotes.trim());
      setDelegateRow(null);
      setDelegateNotes("");
      await mutate();
      revalidateMemberWorkspace();
    } finally {
      setDelegateBusy(false);
    }
  }, [delegateRow, delegateNotes, mutate]);

  const poolFiltre = filtre === "prometteur" || filtre === "attente_closing";

  const footer = (
    <MemberLeadsPaginationFooter page={page} maxPage={maxPage} pageInput={pageInput} setPageInput={setPageInput} setPage={setPage} goToPage={goToPage} />
  );

  return (
    <div className="flex flex-col gap-4 min-h-0 flex-1">
      {detailLead ? (
        <LocalLeadDetailModal
          lead={detailLead}
          listFiltre={filtre}
          userRole={me?.role}
          onClose={() => setDetailLead(null)}
          onLeadPatched={(row) => {
            setDetailLead(row);
            void mutate();
          }}
        />
      ) : null}
      {addOpen ? (
        <AddLeadModal defaultFiltre={filtre} onClose={() => setAddOpen(false)} onSave={handleSaveAdd} />
      ) : null}
      {moveRow ? (
        <ClassementMoveModal row={moveRow} onClose={() => setMoveRow(null)} onMoved={handleMovedCategory} />
      ) : null}
      {editRow ? (
        <ClassementEditModal
          row={editRow}
          isCloser={isCloserPoolList}
          onClose={() => setEditRow(null)}
          onSave={handleEditClassement}
        />
      ) : null}
      <ConfirmDialog
        isOpen={!!releaseToBaseRow}
        onClose={() => setReleaseToBaseRow(null)}
        onConfirm={() => void handleConfirmReleaseToBase()}
        title="Remettre en base centrale ?"
        description={releaseToBaseRow ? (
          <>
            Le prospect <strong style={{ color: M.textPrimary }}>{releaseToBaseRow.company_name?.trim() || "—"}</strong>{" "}
            sera retiré de votre classement et le lead repassera en <strong>non contacté</strong> dans la base
            centrale. Un autre setter ou closer pourra le reprendre.
          </>
        ) : undefined}
        confirmLabel="Confirmer"
        variant="danger"
        busy={releaseToBaseBusy}
      />

      {error ? (
        <p className="text-sm" style={{ color: "#f87171" }}>
          {String(error instanceof Error ? error.message : error)}
        </p>
      ) : null}
      {claimError ? (
        <p className="text-[12px] px-3 py-2 rounded-lg border" style={{ color: "#f87171", borderColor: "#400a0a", background: "#200a0a" }}>
          {claimError}
        </p>
      ) : null}
      {crmExportError ? (
        <p className="text-[12px] px-3 py-2 rounded-lg border" style={{ color: "#f87171", borderColor: "#400a0a", background: "#200a0a" }}>
          {crmExportError}
        </p>
      ) : null}
      <Modal
        isOpen={!!delegateRow}
        onClose={() => { setDelegateRow(null); setDelegateNotes(""); }}
        title="Déléguer vers « Attente closing »"
        size="md"
      >
        <p className="text-[12px] leading-relaxed -mt-1" style={{ color: M.textMuted }}>
          Décrivez le contexte (produit discuté, échanges, prochaine étape) pour le closer qui reprendra la fiche.
        </p>
        <textarea
          value={delegateNotes}
          onChange={(e) => setDelegateNotes(e.target.value)}
          rows={5}
          className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[100px] w-full"
          style={{ background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary }}
          placeholder="Ex. : offre site vitrine + SEO, budget ok, rappel jeudi…"
          autoFocus
        />
        <div className="flex flex-wrap gap-2 justify-end">
          <button
            type="button"
            disabled={delegateBusy}
            onClick={() => { setDelegateRow(null); setDelegateNotes(""); }}
            className="rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50"
            style={{ color: M.textMuted }}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={delegateBusy || !delegateNotes.trim()}
            onClick={() => void handleConfirmDelegate()}
            className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            style={{ background: M.acc, color: M.onAcc }}
          >
            {delegateBusy ? "…" : "Envoyer au pool"}
          </button>
        </div>
      </Modal>

      {poolFiltre ? <PoolPrometteurToolbar /> : null}

      <div
        ref={tableContainerRef}
        className="rounded-xl border overflow-hidden flex-1 min-h-[200px] flex flex-col"
        style={{ borderColor: M.borderSubtle, background: M.surface, position: "relative" }}
      >
        <div className="overflow-x-auto overflow-y-auto flex-1">
          <table className="w-full text-left text-[12px] border-collapse min-w-[780px]">
            <thead>
              <tr style={{ borderBottom: `1px solid ${M.borderSubtle}`, background: M.elevated }}>
                <th className="py-2.5 px-3 font-semibold" style={{ color: M.textMuted }}>
                  Entreprise
                </th>
                {poolFiltre ? (
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap" style={{ color: M.textMuted }}>
                    Attente (pool)
                  </th>
                ) : null}
                {poolFiltre ? (
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap" style={{ color: M.textMuted }}>
                    {isCloser ? "Attribution" : "Closer attribué"}
                  </th>
                ) : null}
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap" style={{ color: M.textMuted }}>
                  Téléphone
                </th>
                <th className="py-2.5 px-3 font-semibold" style={{ color: M.textMuted }}>
                  Secteur
                </th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap w-[1%]" style={{ color: M.textMuted }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {displayLeads.map((lead) => {
                const phone = phoneDisplay(lead);
                const isMine = isCloser && lead.assigned_closer_id === me?.id;
                const isTakenByOther = isCloser && lead.assigned_closer_id != null && lead.assigned_closer_id !== me?.id;
                const ageBucket = poolFiltre ? poolAgeBucketFromUpdatedAt(lead.updated_at) : "fresh";
                const ageStyle = POOL_AGE_STYLES[ageBucket];
                const presenceState =
                  lead.source_lead_id != null ? setterPresence.get(lead.source_lead_id) : undefined;
                return (
                  <tr
                    key={lead.id}
                    data-classement-id={lead.id}
                    style={{
                      borderBottom: `1px solid ${M.borderSubtle}`,
                      background: presenceState
                        ? "rgba(251, 191, 36, 0.12)"
                        : poolFiltre && ageStyle.rowTint
                          ? ageStyle.rowTint
                          : undefined,
                      boxShadow: presenceState ? `inset 3px 0 0 0 #f59e0b` : undefined,
                    }}
                    className="table-row-hover lead-table-row"
                    title={
                      poolFiltre
                        ? `Fiche créée : ${fmtDateTimeFr(lead.created_at)} · Dernière maj : ${fmtDateTimeFr(lead.updated_at)}`
                        : undefined
                    }
                  >
                    <td className="py-2.5 px-3 align-top max-w-[min(100vw,280px)]">
                      {lead.source_lead_id ? (
                        <Link
                          href={`/member/leads/${lead.source_lead_id}`}
                          className="font-semibold break-words hover:underline block"
                          style={{ color: M.textPrimary }}
                        >
                          {lead.company_name?.trim() || "—"}
                        </Link>
                      ) : (
                        <div className="font-semibold break-words" style={{ color: M.textPrimary }}>
                          {lead.company_name?.trim() || "—"}
                        </div>
                      )}
                      {lead.url?.trim() ? (
                        <a
                          href={lead.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] break-all line-clamp-1 hover:underline block mt-0.5"
                          style={{ color: M.acc }}
                        >
                          {lead.url.replace(/^https?:\/\//, "")}
                        </a>
                      ) : null}
                      {presenceState ? (
                        <span className="block mt-1 text-[10px] font-semibold" style={{ color: "#d97706" }}>
                          {leadPresenceLabel(presenceState)}
                        </span>
                      ) : null}
                      {(poolFiltre || filtre === "deal_crm_complete") &&
                      (lead.owner_email_prefix?.trim() || lead.owner_role) ? (
                        <p className="text-[10px] mt-1.5 m-0 leading-snug" style={{ color: M.textMuted }}>
                          <span className="font-semibold" style={{ color: M.textSecondary }}>
                            Fiche setter :{" "}
                          </span>
                          {lead.owner_email_prefix?.trim() || "—"} · {lead.owner_role ?? "—"}
                        </p>
                      ) : null}
                      {filtre === "attente_closing" && lead.delegated_by_email_prefix ? (
                        <p className="text-[10px] mt-1 m-0 leading-snug" style={{ color: M.textMuted }}>
                          <span className="font-semibold" style={{ color: "#c4b5fd" }}>
                            Délégué par :{" "}
                          </span>
                          {lead.delegated_by_email_prefix} ({lead.delegated_by_role ?? "—"})
                          {lead.delegated_at ? ` · ${fmtDateTimeFr(lead.delegated_at)}` : ""}
                        </p>
                      ) : null}
                      {filtre === "attente_closing" && (lead.delegation_notes?.trim() ?? "") ? (
                        <p
                          className="mt-2 text-[11px] leading-snug rounded-md border px-2 py-1.5"
                          style={{ borderColor: "#7c3aed66", background: "rgba(124,58,237,0.12)", color: M.textSecondary }}
                        >
                          <span className="font-semibold" style={{ color: "#c4b5fd" }}>
                            Contexte délégation :{" "}
                          </span>
                          {lead.delegation_notes?.trim()}
                        </p>
                      ) : null}
                      {lead.script_used_label ? (
                        <p className="text-[10px] mt-1.5 m-0 leading-snug" style={{ color: M.textMuted }}>
                          <span className="font-bold" style={{ color: M.acc }}>
                            Script :{" "}
                          </span>
                          {lead.script_used_label}
                        </p>
                      ) : null}
                      {isCloser && poolFiltre && isMine ? (
                        <div className="mt-2 flex flex-col gap-1.5 items-start max-w-[min(100vw,280px)]">
                          {(() => {
                            const crm = crmExportStatusBadge(lead);
                            return crm ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border"
                                style={{ borderColor: crm.border, background: crm.bg, color: crm.color }}
                              >
                                {crm.label}
                              </span>
                            ) : null;
                          })()}
                          {canRequestCrmExport(lead) ? (
                            <button
                              type="button"
                              onClick={() => void handleRequestCrmExport(lead)}
                              disabled={crmRequestingId === lead.id}
                              className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-semibold border transition-opacity hover:opacity-90 disabled:opacity-45 whitespace-normal text-left leading-snug"
                              style={{ borderColor: "#6366f1", color: "#a5b4fc", background: "rgba(99,102,241,0.12)" }}
                            >
                              {crmRequestingId === lead.id
                                ? "Envoi…"
                                : (lead.crm_export_status ?? "none") === "realignement" ||
                                    (lead.crm_export_status ?? "none") === "revoked"
                                  ? "Redemander l’envoi CRM"
                                  : "Demander l’envoi CRM"}
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                    {poolFiltre ? (
                      <td className="py-2.5 px-3 align-top whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border"
                          style={{
                            borderColor: ageStyle.border,
                            background: ageStyle.bg,
                            color: ageStyle.color,
                          }}
                        >
                          {ageStyle.label}
                        </span>
                        <div className="text-[10px] mt-1 max-w-[140px]" style={{ color: M.textMuted }}>
                          Maj {formatAgoShortFr(lead.updated_at)}
                        </div>
                        <div className="text-[9px] mt-0.5 opacity-80 max-w-[160px]" style={{ color: M.textMuted }}>
                          Créée {fmtDateTimeFr(lead.created_at)}
                        </div>
                      </td>
                    ) : null}
                    {poolFiltre ? (
                      <td className="py-2.5 px-3 align-top whitespace-nowrap">
                        {isCloser ? (
                          // Vue closer : pool vs en charge
                          isMine ? (
                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border" style={{ color: "#4ade80", background: "#052e16", borderColor: "#166534" }}>
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "#4ade80" }} />
                              En charge (moi)
                            </span>
                          ) : isTakenByOther ? (
                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border" style={{ color: M.textMuted, background: M.elevated, borderColor: M.borderSubtle }}>
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: M.textMuted }} />
                              Pris
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border" style={{ color: M.acc, background: M.accBg, borderColor: M.accDim }}>
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: M.acc }} />
                              Pool libre
                            </span>
                          )
                        ) : (
                          // Vue setter : nom du closer ou pool libre
                          lead.assigned_closer_name ? (
                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border" style={{ color: "#4ade80", background: "#052e16", borderColor: "#166534" }}>
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "#4ade80" }} />
                              {lead.assigned_closer_name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border" style={{ color: M.acc, background: M.accBg, borderColor: M.accDim }}>
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: M.acc }} />
                              Pool libre
                            </span>
                          )
                        )}
                      </td>
                    ) : null}
                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      {phone !== "—" ? (
                        <a href={phoneToTelHref(phone) ?? "#"} className="hover:underline" style={{ color: M.textSecondary }}>
                          {phone}
                        </a>
                      ) : (
                        <span style={{ color: M.textMuted }}>—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top" style={{ color: M.textSecondary }}>
                      {lead.sector?.trim() || "—"}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex flex-row flex-nowrap items-center gap-1 justify-end">
                        <button
                          type="button"
                          onClick={() => setDetailLead(lead)}
                          className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap"
                          style={{ borderColor: M.borderDefault, color: M.textSecondary, background: M.elevated }}
                        >
                          Voir
                        </button>
                        {(!isPureCloser || isMine) ? (
                          <button
                            type="button"
                            onClick={() => setMoveRow(lead)}
                            className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap"
                            style={{ borderColor: M.acc + "66", color: M.acc, background: M.acc + "12" }}
                          >
                            Déplacer
                          </button>
                        ) : null}
                        {filtre === "prometteur" && (!isPureCloser || isMine) ? (
                          <button
                            type="button"
                            onClick={() => {
                              setDelegateNotes("");
                              setDelegateRow(lead);
                            }}
                            className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap"
                            style={{ borderColor: "#7c3aed88", color: "#c4b5fd", background: "rgba(124,58,237,0.15)" }}
                          >
                            Déléguer attente
                          </button>
                        ) : null}
                        {filtre === "non_contacte" && !isPureCloser ? (
                          <button
                            type="button"
                            onClick={() => setReleaseToBaseRow(lead)}
                            className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap"
                            style={{ borderColor: "#b91c1c88", color: "#f87171", background: "rgba(185,28,28,0.12)" }}
                          >
                            Remettre en base
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setEditRow(lead)}
                          className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap disabled:opacity-40"
                          style={{ borderColor: M.acc + "66", color: M.acc, background: M.acc + "12" }}
                          disabled={Boolean(isTakenByOther)}
                        >
                          Modifier
                        </button>
                        {isCloser && poolFiltre && !lead.assigned_closer_id ? (
                          <button
                            type="button"
                            onClick={() => void handleClaimCloser(lead)}
                            className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap"
                            style={{ borderColor: "#166534", color: "#4ade80", background: "#052e16" }}
                          >
                            S&apos;attribuer
                          </button>
                        ) : null}
                        {isCloser && poolFiltre && isMine ? (
                          <button
                            type="button"
                            onClick={() => void handleReleaseCloser(lead)}
                            className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity hover:opacity-90 whitespace-nowrap"
                            style={{ borderColor: M.borderSubtle, color: M.textMuted }}
                          >
                            Libérer
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {footer}
      </div>

      {!isLoading && displayLeads.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="text-4xl opacity-30">{isCloser && poolFiltre ? "🎯" : "📂"}</span>
          <p className="text-[14px] font-medium" style={{ color: M.textSecondary }}>
            {isCloser && poolFiltre ? "Pool vide" : "Catégorie vide"}
          </p>
          <p className="text-[12px] max-w-xs leading-relaxed" style={{ color: M.textMuted }}>
            {isCloser && poolFiltre
              ? "Aucune fiche dans le pool ou attribuée à vous pour l'instant."
              : filtre === "non_contacte"
                ? "Classez votre premier lead depuis la base centrale pour commencer."
                : "Aucune fiche dans cette catégorie pour l'instant."}
          </p>
          {filtre === "non_contacte" && !isCloser && (
            <Link
              href="/member/leads"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold border mt-1"
              style={{ borderColor: M.accDim, color: M.acc, background: M.accBg }}
            >
              Aller à la base centrale
            </Link>
          )}
        </div>
      ) : null}
    </div>
  );
}

function MemberLeadsTableContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const me = useMemberLeadsAuthMe();

  useMemberLeadsShellUrlGuard(me, searchParams, router);

  const isClassement = useMemo(() => {
    const f = searchParams.get("filtre");
    return Boolean(f && isMemberLeadFiltre(f));
  }, [searchParams]);

  return (
    <div className="flex flex-col gap-0 flex-1 min-h-0">
      <DualTutorialCoach />
      <MemberTutorialCoach />
      <CloserTutorialCoach />
      <MemberLeadsNav />
      {isClassement ? <MemberClassementView /> : <MemberApiListView />}
    </div>
  );
}

export default function MemberLeadsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[200px] flex items-center justify-center text-sm" style={{ color: M.textMuted }}>
          Chargement…
        </div>
      }
    >
      <MemberLeadsTableContent />
    </Suspense>
  );
}
