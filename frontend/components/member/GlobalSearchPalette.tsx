"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { M } from "@/lib/member-theme";
import { Icons } from "@/components/ui/icons";
import { leadsApi, memberClassementApi, type MemberClassementRow } from "@/lib/api";
import { useSearchHistory, type ViewedLeadEntry } from "@/hooks/useSearchHistory";
import type { Lead, PaginatedResponse } from "@/lib/types";
import { FILTRE_LABELS } from "@/lib/member-leads-local";
import { popIn } from "@/lib/animate";
import { isPureCloserRole, readStoredAuthUser } from "@/lib/user-role";

/** Filtres accessibles au closer dans sa palette de recherche */
const CLOSER_FILTRES = new Set(["attente_closing", "prometteur"]);

// ─── debounce ─────────────────────────────────────────────────────────────────
function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// ─── temps relatif ────────────────────────────────────────────────────────────
function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m}mn`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h}h`;
  const d = Math.floor(h / 24);
  return `il y a ${d}j`;
}

// ─── couleurs filtre ──────────────────────────────────────────────────────────
const FILTRE_COLORS: Record<string, { bg: string; color: string; border: string }> = {
  non_contacte:    { bg: "rgba(95,94,90,0.15)",   color: "#9c9a92", border: "#5f5e5a44" },
  prometteur:      { bg: "rgba(29,158,117,0.12)", color: "#1D9E75", border: "#1D9E7544" },
  recontacter:     { bg: "rgba(201,162,39,0.12)", color: "#C9A227", border: "#C9A22744" },
  leads_perdu:     { bg: "rgba(122,115,104,0.12)", color: "#7a7368", border: "#7a736844" },
  attente_closing: { bg: "rgba(168,85,247,0.12)", color: "#a855f7", border: "#a855f744" },
};

function FiltreBadge({ filtre }: { filtre: string }) {
  const colors = FILTRE_COLORS[filtre] ?? FILTRE_COLORS.non_contacte;
  const label = (FILTRE_LABELS as Record<string, string>)[filtre] ?? filtre;
  return (
    <span
      className="badge-pill shrink-0"
      style={{ background: colors.bg, color: colors.color, border: `1px solid ${colors.border}` }}
    >
      {label}
    </span>
  );
}

// ─── item résultat base centrale ──────────────────────────────────────────────
function LeadResultItem({
  lead,
  isActive,
  onSelect,
}: {
  lead: Lead;
  isActive: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full text-left flex items-start gap-3 px-4 py-3 rounded-xl transition-all duration-150"
      style={{
        background: isActive ? M.elevated : "transparent",
        border: `1px solid ${isActive ? M.borderDefault : "transparent"}`,
      }}
    >
      <span
        className="mt-0.5 shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-xs"
        style={{ background: M.elevated, color: M.textSecondary, border: `1px solid ${M.borderSubtle}` }}
      >
        🏢
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-[13px] truncate" style={{ color: M.textPrimary }}>
            {lead.company_name || lead.url}
          </span>
          {lead.sector && (
            <span className="text-[11px] shrink-0" style={{ color: M.textMuted }}>
              · {lead.sector}
            </span>
          )}
          {lead.quality_score > 0 && (
            <span
              className="badge-pill shrink-0"
              style={{ background: "rgba(239,159,39,0.1)", color: M.acc, border: `1px solid ${M.acc}33` }}
            >
              ★ {lead.quality_score}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          {lead.primary_phone && (
            <span className="text-[12px]" style={{ color: M.textSecondary }}>
              {lead.primary_phone}
            </span>
          )}
          {lead.primary_email && (
            <span className="text-[11px] truncate max-w-[160px]" style={{ color: M.textMuted }}>
              {lead.primary_email}
            </span>
          )}
          {lead.address && (
            <span className="text-[11px]" style={{ color: M.textMuted }}>
              📍 {lead.address.substring(0, 40)}
            </span>
          )}
        </div>
        {lead.tags.length > 0 && (
          <div className="flex gap-1 mt-1 flex-wrap">
            {lead.tags.slice(0, 3).map((t) => (
              <span
                key={t.id}
                className="badge-pill"
                style={{ background: `${t.color}22`, color: t.color, border: `1px solid ${t.color}44` }}
              >
                {t.name}
              </span>
            ))}
          </div>
        )}
      </div>
      <span className="shrink-0 text-[11px] mt-0.5" style={{ color: M.textMuted }}>
        Base
      </span>
    </button>
  );
}

// ─── item résultat classement ─────────────────────────────────────────────────
function ClassementResultItem({
  row,
  isActive,
  onSelect,
}: {
  row: MemberClassementRow;
  isActive: boolean;
  onSelect: () => void;
}) {
  const preview = row.resume_premier_appel || row.notes || row.delegation_notes;
  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full text-left flex items-start gap-3 px-4 py-3 rounded-xl transition-all duration-150"
      style={{
        background: isActive ? M.elevated : "transparent",
        border: `1px solid ${isActive ? M.borderDefault : "transparent"}`,
      }}
    >
      <span
        className="mt-0.5 shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-xs"
        style={{ background: M.elevated, color: M.textSecondary, border: `1px solid ${M.borderSubtle}` }}
      >
        📋
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-[13px] truncate" style={{ color: M.textPrimary }}>
            {row.company_name || row.url}
          </span>
          <FiltreBadge filtre={row.filtre} />
          {row.sector && (
            <span className="text-[11px] shrink-0" style={{ color: M.textMuted }}>
              · {row.sector}
            </span>
          )}
        </div>
        {row.primary_phone && (
          <div className="text-[12px] mt-0.5" style={{ color: M.textSecondary }}>
            {row.primary_phone}
          </div>
        )}
        {preview && (
          <p className="text-[11px] mt-0.5 line-clamp-1" style={{ color: M.textMuted }}>
            {preview.substring(0, 80)}
          </p>
        )}
        {row.crm_export_status && row.crm_export_status !== "none" && (
          <span
            className="badge-pill mt-1"
            style={{
              background: row.crm_export_status === "sent" ? "#052e16" : "rgba(245,158,11,0.12)",
              color: row.crm_export_status === "sent" ? "#4ade80" : "#fbbf24",
              border: `1px solid ${row.crm_export_status === "sent" ? "#16653488" : "#b4530988"}`,
            }}
          >
            {row.crm_export_status === "sent"
              ? "CRM envoyé"
              : row.crm_export_status === "pending"
                ? "CRM en attente"
                : "CRM révision"}
          </span>
        )}
      </div>
      <span className="shrink-0 text-[11px] mt-0.5" style={{ color: M.textMuted }}>
        Classé
      </span>
    </button>
  );
}

// ─── item historique ──────────────────────────────────────────────────────────
function HistoryItem({
  entry,
  isActive,
  onSelect,
  onRemove,
}: {
  entry: ViewedLeadEntry;
  isActive: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const colors = entry.filtre ? (FILTRE_COLORS[entry.filtre] ?? FILTRE_COLORS.non_contacte) : null;
  const filtreLabel = entry.filtre
    ? ((FILTRE_LABELS as Record<string, string>)[entry.filtre] ?? entry.filtre)
    : null;

  return (
    <div
      className="flex items-center gap-2 px-3 py-2.5 rounded-xl transition-all duration-150 group"
      style={{ background: isActive ? M.elevated : "transparent" }}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 flex items-center gap-2 text-left"
      >
        <span className="text-base shrink-0" style={{ color: M.textMuted }}>🕐</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[13px] font-medium truncate" style={{ color: M.textSecondary }}>
              {entry.company_name}
            </span>
            {colors && filtreLabel && (
              <span
                className="badge-pill"
                style={{ background: colors.bg, color: colors.color, border: `1px solid ${colors.border}` }}
              >
                {filtreLabel}
              </span>
            )}
            {entry.status && (
              <span
                className="badge-pill"
                style={{ background: M.elevated, color: M.textMuted, border: `1px solid ${M.borderSubtle}` }}
              >
                {entry.status}
              </span>
            )}
          </div>
          {entry.notes_preview && (
            <p className="text-[11px] truncate mt-0.5" style={{ color: M.textMuted }}>
              {entry.notes_preview.substring(0, 60)}
            </p>
          )}
        </div>
        <span className="text-[11px] shrink-0 ml-auto" style={{ color: M.textMuted }}>
          {relativeTime(entry.viewed_at)}
        </span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="shrink-0 opacity-0 group-hover:opacity-100 w-5 h-5 flex items-center justify-center rounded transition-opacity duration-150 text-xs"
        style={{ color: M.textMuted }}
        aria-label="Supprimer de l'historique"
      >
        ✕
      </button>
    </div>
  );
}

// ─── composant principal ──────────────────────────────────────────────────────

interface GlobalSearchPaletteProps {
  onClose: () => void;
  anchorRect?: DOMRect | null;
}

type SearchResult =
  | { kind: "base"; item: Lead }
  | { kind: "classement"; item: MemberClassementRow }
  | { kind: "history"; item: ViewedLeadEntry };

export default function GlobalSearchPalette({ onClose, anchorRect }: GlobalSearchPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query, 280);
  const { queries, viewedLeads, pushQuery, removeQuery, clearQueries, pushViewed, removeViewed, clearViewed } =
    useSearchHistory();
  const [activeIdx, setActiveIdx] = useState(-1);

  // ── détection du rôle ──────────────────────────────────────────────────────
  const isCloser = isPureCloserRole(readStoredAuthUser()?.role);

  // ── fetch base centrale (setters uniquement) ───────────────────────────────
  const { data: baseResult, isValidating: baseLoading } = useSWR<PaginatedResponse<Lead>>(
    !isCloser && debouncedQuery.length >= 2 ? ["global-search-leads", debouncedQuery] : null,
    () => leadsApi.list({ search: debouncedQuery, page_size: 6 }),
    { revalidateOnFocus: false },
  );
  const baseLeads = isCloser ? [] : (baseResult?.items ?? []);

  // ── fetch classement (une seule fois, filtre côté client) ──────────────────
  const { data: classementAll } = useSWR<MemberClassementRow[]>(
    "global-search-classement-all",
    () => memberClassementApi.listAll(),
    { revalidateOnFocus: false },
  );
  const classementLeads: MemberClassementRow[] =
    debouncedQuery.length >= 2
      ? (classementAll ?? [])
          .filter((r) => {
            // Closers : uniquement attente_closing + prometteur
            if (isCloser && !CLOSER_FILTRES.has(r.filtre)) return false;
            const q = debouncedQuery.toLowerCase();
            return (
              r.company_name.toLowerCase().includes(q) ||
              r.sector?.toLowerCase().includes(q) ||
              r.primary_phone?.toLowerCase().includes(q) ||
              r.notes?.toLowerCase().includes(q) ||
              r.resume_premier_appel?.toLowerCase().includes(q) ||
              r.closing_probleme?.toLowerCase().includes(q)
            );
          })
          .slice(0, 5)
      : [];

  // ── animation entrée ───────────────────────────────────────────────────────
  useEffect(() => {
    if (panelRef.current) {
      popIn(panelRef.current, { duration: 340, fromY: -8 });
    }
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, []);

  // ── fermer au click extérieur ──────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  // ── liste unifiée pour navigation clavier ──────────────────────────────────
  const allResults: SearchResult[] = [
    ...baseLeads.map((item) => ({ kind: "base" as const, item })),
    ...classementLeads.map((item) => ({ kind: "classement" as const, item })),
    ...(debouncedQuery.length < 2
      ? viewedLeads.slice(0, 8).map((item) => ({ kind: "history" as const, item }))
      : []),
  ];

  useEffect(() => setActiveIdx(-1), [debouncedQuery]);

  const handleSelect = useCallback(
    (r: SearchResult) => {
      if (debouncedQuery.length >= 2) pushQuery(debouncedQuery);

      if (r.kind === "base") {
        pushViewed({
          id: r.item.id,
          type: "base",
          company_name: r.item.company_name ?? r.item.url,
          sector: r.item.sector ?? undefined,
          primary_phone: r.item.primary_phone ?? undefined,
          status: r.item.status,
          url: r.item.url,
        });
        router.push(`/member/leads/${r.item.id}`);
      } else if (r.kind === "classement") {
        pushViewed({
          id: r.item.id,
          type: "classement",
          company_name: r.item.company_name ?? r.item.url,
          sector: r.item.sector ?? undefined,
          primary_phone: r.item.primary_phone ?? undefined,
          filtre: r.item.filtre,
          notes_preview: r.item.resume_premier_appel || r.item.notes || undefined,
        });
        router.push(`/member/leads?filtre=${r.item.filtre}&open_classement=${r.item.id}`);
      } else {
        if (r.item.type === "base") {
          router.push(`/member/leads/${r.item.id}`);
        } else {
          router.push(
            `/member/leads?filtre=${r.item.filtre ?? "non_contacte"}&open_classement=${r.item.id}`,
          );
        }
      }
      onClose();
    },
    [debouncedQuery, pushQuery, pushViewed, router, onClose],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, allResults.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter") {
      if (activeIdx >= 0 && activeIdx < allResults.length) {
        handleSelect(allResults[activeIdx]);
      } else if (debouncedQuery.length >= 2) {
        pushQuery(debouncedQuery);
        if (isCloser) {
          router.push(`/member/leads?filtre=attente_closing`);
        } else {
          router.push(`/member/leads?search=${encodeURIComponent(debouncedQuery)}`);
        }
        onClose();
      }
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  function handleHistoryQueryClick(q: string) {
    setQuery(q);
    inputRef.current?.focus();
  }

  const hasResults = baseLeads.length > 0 || classementLeads.length > 0;
  const hasHistory = viewedLeads.length > 0;
  const hasQueryHistory = queries.length > 0;
  const isEmpty = debouncedQuery.length < 2;

  const resultClassOffset = baseLeads.length;
  const historyOffset = baseLeads.length + classementLeads.length;

  const panelWidth =
    typeof window !== "undefined" ? Math.min(580, window.innerWidth - 32) : 580;

  const posStyle: React.CSSProperties = anchorRect
    ? {
        position: "fixed",
        top: anchorRect.bottom + 8,
        left: Math.max(16, anchorRect.left),
        width: panelWidth,
      }
    : {
        position: "fixed",
        top: 80,
        left: "50%",
        transform: "translateX(-50%)",
        width: panelWidth,
      };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0"
        style={{
          zIndex: "calc(var(--z-modal) - 1)",
          background: "rgba(0,0,0,0.3)",
          backdropFilter: "blur(2px)",
        }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className="flex flex-col overflow-hidden"
        style={{
          ...posStyle,
          zIndex: "var(--z-modal)",
          background: M.surface,
          border: `1px solid ${M.borderSubtle}`,
          borderRadius: 18,
          boxShadow: "0 24px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.04) inset",
          maxHeight: "min(540px, 80vh)",
        }}
      >
        {/* Input */}
        <div
          className="flex items-center gap-3 px-4 py-3.5"
          style={{ borderBottom: `1px solid ${M.borderSubtle}` }}
        >
          <span
            style={{ color: baseLoading ? M.acc : M.textMuted }}
            className="shrink-0 flex transition-colors duration-200"
          >
            {baseLoading ? (
              <span className="animate-spin-slow inline-block w-4 h-4 rounded-full border-2 border-current border-t-transparent" />
            ) : (
              Icons.search
            )}
          </span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isCloser ? "Rechercher dans le pool closing et vos fiches…" : "Rechercher un lead, entreprise, secteur…"}
            className="flex-1 bg-transparent outline-none text-[14px]"
            style={{ color: M.textPrimary, caretColor: M.acc }}
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="shrink-0 w-6 h-6 flex items-center justify-center rounded-lg transition-opacity opacity-60 hover:opacity-100 text-sm"
              style={{ color: M.textMuted, background: M.elevated }}
            >
              ✕
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 flex items-center justify-center rounded-lg px-2 py-1 text-[11px] font-medium transition-opacity opacity-60 hover:opacity-100"
            style={{ color: M.textMuted, background: M.elevated, border: `1px solid ${M.borderSubtle}` }}
          >
            Esc
          </button>
        </div>

        {/* Contenu scrollable */}
        <div className="overflow-y-auto flex-1 p-2">

          {/* — Résultats base centrale (setters uniquement) — */}
          {!isEmpty && !isCloser && (
            <div className="mb-1">
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: M.textMuted }}>
                  Base centrale
                </span>
                <span className="badge-pill" style={{ background: M.elevated, color: M.textMuted, border: `1px solid ${M.borderSubtle}` }}>
                  {baseLeads.length}
                </span>
              </div>
              {baseLeads.length === 0 && !baseLoading && (
                <p className="px-4 py-2 text-[12px]" style={{ color: M.textMuted }}>
                  Aucun lead trouvé dans la base.
                </p>
              )}
              {baseLeads.map((lead, i) => (
                <LeadResultItem
                  key={lead.id}
                  lead={lead}
                  isActive={activeIdx === i}
                  onSelect={() => handleSelect({ kind: "base", item: lead })}
                />
              ))}
            </div>
          )}

          {/* — Résultats classement — */}
          {!isEmpty && (
            <div className="mb-1">
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: M.textMuted }}>
                  {isCloser ? "Pool closing & vos fiches" : "Classement personnel"}
                </span>
                {isCloser && (
                  <div className="flex items-center gap-1">
                    <span className="badge-pill" style={{ background: "rgba(168,85,247,0.12)", color: "#a855f7", border: "1px solid #a855f744" }}>
                      attente
                    </span>
                    <span className="badge-pill" style={{ background: "rgba(29,158,117,0.12)", color: "#1D9E75", border: "1px solid #1D9E7544" }}>
                      prometteur
                    </span>
                  </div>
                )}
                {!isCloser && (
                  <span className="badge-pill" style={{ background: M.elevated, color: M.textMuted, border: `1px solid ${M.borderSubtle}` }}>
                    {classementLeads.length}
                  </span>
                )}
              </div>
              {classementLeads.length === 0 && (
                <p className="px-4 py-2 text-[12px]" style={{ color: M.textMuted }}>
                  {isCloser
                    ? "Aucune fiche dans le pool closing ou vos prometteurs."
                    : "Aucune fiche classée correspondante."}
                </p>
              )}
              {classementLeads.map((row, i) => (
                <ClassementResultItem
                  key={row.id}
                  row={row}
                  isActive={activeIdx === resultClassOffset + i}
                  onSelect={() => handleSelect({ kind: "classement", item: row })}
                />
              ))}
            </div>
          )}

          {!isEmpty && hasResults && <div className="sep-line my-2 mx-3" />}

          {/* — Récemment consulté — */}
          {hasHistory && (
            <div className="mb-1">
              <div className="flex items-center justify-between px-3 py-1.5">
                <span
                  className="text-[11px] font-semibold uppercase tracking-widest"
                  style={{ color: M.textMuted }}
                >
                  Récemment consulté
                </span>
                <button
                  type="button"
                  onClick={clearViewed}
                  className="text-[11px] transition-opacity opacity-60 hover:opacity-100"
                  style={{ color: M.textMuted }}
                >
                  Effacer
                </button>
              </div>
              {viewedLeads.slice(0, isEmpty ? 8 : 4).map((entry, i) => (
                <HistoryItem
                  key={`${entry.type}-${entry.id}`}
                  entry={entry}
                  isActive={activeIdx === historyOffset + i}
                  onSelect={() => handleSelect({ kind: "history", item: entry })}
                  onRemove={() => removeViewed(entry.id, entry.type)}
                />
              ))}
            </div>
          )}

          {/* — Recherches récentes — */}
          {isEmpty && hasQueryHistory && (
            <div className="mb-1">
              <div className="flex items-center justify-between px-3 py-1.5">
                <span
                  className="text-[11px] font-semibold uppercase tracking-widest"
                  style={{ color: M.textMuted }}
                >
                  Recherches récentes
                </span>
                <button
                  type="button"
                  onClick={clearQueries}
                  className="text-[11px] transition-opacity opacity-60 hover:opacity-100"
                  style={{ color: M.textMuted }}
                >
                  Effacer
                </button>
              </div>
              <div className="px-3 py-1 flex flex-wrap gap-1.5">
                {queries.map((q) => (
                  <span
                    key={q}
                    className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] group"
                    style={{
                      background: M.elevated,
                      border: `1px solid ${M.borderSubtle}`,
                      color: M.textSecondary,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleHistoryQueryClick(q)}
                      className="hover:text-white transition-colors"
                    >
                      {q}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQuery(q)}
                      className="opacity-0 group-hover:opacity-100 text-[10px] ml-0.5 transition-opacity"
                      style={{ color: M.textMuted }}
                      aria-label="Supprimer"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* État vide total */}
          {isEmpty && !hasHistory && !hasQueryHistory && (
            <div className="py-8 text-center">
              <div className="text-3xl mb-2">🔍</div>
              <p className="text-[13px]" style={{ color: M.textSecondary }}>
                Tapez au moins 2 caractères pour rechercher
              </p>
              <p className="text-[11px] mt-1" style={{ color: M.textMuted }}>
                {isCloser
                  ? "Recherche dans le pool closing (attente + prometteur)"
                  : "Recherche dans la base centrale et votre classement"}
              </p>
            </div>
          )}

          {/* Voir tous les résultats */}
          {!isEmpty && (
            <button
              type="button"
              onClick={() => {
                pushQuery(debouncedQuery);
                if (isCloser) {
                  router.push(`/member/leads?filtre=attente_closing`);
                } else {
                  router.push(`/member/leads?search=${encodeURIComponent(debouncedQuery)}`);
                }
                onClose();
              }}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-150 mt-1"
              style={{ background: `${M.acc}11`, border: `1px solid ${M.acc}33` }}
            >
              <span className="text-[13px] font-medium" style={{ color: M.acc }}>
                {isCloser
                  ? "Voir le pool closing complet"
                  : `Voir tous les résultats pour « ${debouncedQuery} »`}
              </span>
              <span className="text-[11px]" style={{ color: M.acc }}>↵</span>
            </button>
          )}
        </div>

        {/* Footer keyboard hints */}
        <div
          className="px-4 py-2 flex items-center gap-4 text-[11px]"
          style={{ borderTop: `1px solid ${M.borderSubtle}`, color: M.textMuted }}
        >
          <span>↑↓ naviguer</span>
          <span>↵ ouvrir</span>
          <span>Esc fermer</span>
          <span className="ml-auto" style={{ color: M.textMuted }}>
            {isCloser ? "Pool closing" : "Base + Classement"}
          </span>
        </div>
      </div>
    </>
  );
}
