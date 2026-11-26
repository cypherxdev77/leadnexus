"use client";

import { useState } from "react";
import useSWR from "swr";
import { aiAgentApi } from "@/lib/api";
import type { AiAnalysis, AiBatchStatus, PaginatedResponse } from "@/lib/types";
import { T } from "@/lib/theme";
import { getDisplaySynthesis } from "@/lib/utils";
import { devDebug } from "@/lib/devDebug";
import { Icons } from "@/components/ui/icons";
import { LeadSelector } from "@/components/ui/LeadSelector";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";

/* ── Icône robot ────────────────────────────────────────────────────────────── */
const IconRobot = (
  <svg width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
    <rect x={3} y={11} width={18} height={11} rx={2} />
    <path d="M12 2v4M8 11V8a4 4 0 018 0v3" />
    <circle cx={9} cy={16} r={1} fill="currentColor" />
    <circle cx={15} cy={16} r={1} fill="currentColor" />
    <path d="M9 20h6" />
  </svg>
);

/* ── Statut badge ───────────────────────────────────────────────────────────── */
function StatusBadge({ status, emailSkipped }: { status: string; emailSkipped?: boolean }) {
  const map: Record<string, { c: string; bg: string; label: string }> = {
    done:    { c: T.greenText,  bg: T.greenBg,  label: "Analysé" },
    running: { c: T.orangeText, bg: T.orangeBg, label: "En cours…" },
    error:   { c: T.redText,    bg: T.redBg,    label: "Erreur" },
    pending: { c: T.t2,         bg: T.bg4,      label: "En attente" },
  };
  const s = map[status] ?? map.pending;
  return (
    <span className="flex items-center gap-1.5 flex-wrap">
      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ color: s.c, background: s.bg }}>
        {s.label}
      </span>
      {emailSkipped && (
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ color: T.orangeText, background: T.orangeBg }}>
          ✕ Email ignoré
        </span>
      )}
    </span>
  );
}

/* ── Score pill compact ─────────────────────────────────────────────────────── */
function Score({ v }: { v: number | null }) {
  if (v === null) return null;
  const c = v >= 7 ? T.greenText : v >= 4 ? T.orangeText : T.redText;
  return <span className="font-mono text-[11px] font-semibold" style={{ color: c }}>{v.toFixed(1)}</span>;
}

/** Si le body est du JSON mal parsé (anciennes analyses), en extrait le texte affichable. */
function getDisplayEmailBody(body: string | null): string {
  if (!body || !body.trim()) return "";
  const t = body.trim();
  if (t.startsWith("{") && (t.includes('"body"') || t.includes("body"))) {
    try {
      const parsed = JSON.parse(t) as { subject?: string; body?: string };
      if (parsed.body && typeof parsed.body === "string") return parsed.body;
    } catch {
      // Fallback: tenter d'extraire la valeur de "body" par regex (contenu entre guillemets)
      const m = t.match(/"body"\s*:\s*"((?:[^"\\]|\\.)*)"/s);
      if (m?.[1]) return m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
    }
  }
  return body;
}

/* ── Carte résultat ─────────────────────────────────────────────────────────── */
function AnalysisCard({
  a,
  onReanalyze,
  onDelete,
}: {
  a: AiAnalysis;
  onReanalyze: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"synthesis" | "email">("synthesis");
  const [copied, setCopied] = useState(false);

  const displayBody = getDisplayEmailBody(a.email_body ?? "");

  const copyEmail = () => {
    const text = `Objet : ${a.email_subject ?? ""}\n\n${displayBody}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div
      className="rounded-xl border overflow-hidden transition-all"
      style={{ background: T.bg2, borderColor: a.status === "error" ? T.redText + "44" : T.b1 }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:opacity-90"
        onClick={() => a.status === "done" && setOpen((o) => !o)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-syne font-bold text-[13px] truncate" style={{ color: T.t1 }}>
              {a.company_name ?? a.lead_url ?? `Lead #${a.lead_id}`}
            </span>
            <Score v={a.quality_score} />
            <StatusBadge status={a.status} emailSkipped={a.email_skipped} />
          </div>
          {a.primary_email && (
            <div className="text-[11px] truncate mt-0.5" style={{ color: T.t3 }}>
              {a.primary_email}
            </div>
          )}
          {a.status === "error" && a.error_message && (
            <div className="text-[11px] mt-1" style={{ color: T.redText }}>
              ✕ {a.error_message}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {a.status === "done" && (
            <button
              type="button"
              title={open ? "Réduire" : "Voir l'analyse"}
              className="p-1 rounded opacity-50 hover:opacity-100 transition-opacity text-[11px]"
              style={{ color: T.t2 }}
            >
              {open ? "▲" : "▼"}
            </button>
          )}
          <button
            type="button"
            title="Ré-analyser"
            onClick={(e) => { e.stopPropagation(); onReanalyze(a.lead_id); }}
            className="p-1.5 rounded opacity-40 hover:opacity-100 transition-opacity"
            style={{ color: T.blueText }}
          >
            {Icons.play}
          </button>
          <button
            type="button"
            title="Supprimer"
            onClick={(e) => { e.stopPropagation(); onDelete(a.lead_id); }}
            className="p-1.5 rounded opacity-40 hover:opacity-100 transition-opacity"
            style={{ color: T.redText }}
          >
            {Icons.trash}
          </button>
        </div>
      </div>

      {/* Contenu développé */}
      {open && a.status === "done" && (
        <div className="border-t" style={{ borderColor: T.b1 }}>
          {/* Tabs */}
          <div className="flex border-b" style={{ borderColor: T.b1 }}>
            {(["synthesis", "email"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className="px-4 py-2.5 text-[11.5px] font-semibold transition-colors"
                style={{
                  color: tab === t ? T.acc : T.t3,
                  borderBottom: tab === t ? `2px solid ${T.acc}` : "2px solid transparent",
                }}
              >
                {t === "synthesis" ? "Synthèse & Problèmes" : "Email de prospection"}
              </button>
            ))}
          </div>

          <div className="p-4">
            {tab === "synthesis" ? (
              <div className="flex flex-col gap-3">
                {a.synthesis && (
                  <p className="text-[12.5px] leading-relaxed whitespace-pre-wrap" style={{ color: T.t2 }}>
                    {getDisplaySynthesis(a.synthesis)}
                  </p>
                )}
                {a.issues.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {a.issues.map((issue, i) => (
                      <li key={i} className="flex items-start gap-2 text-[12px]" style={{ color: T.t2 }}>
                        <span className="shrink-0 mt-0.5 text-[10px]" style={{ color: T.redText }}>●</span>
                        {issue}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="text-[10px] mt-1" style={{ color: T.t3 }}>
                  Modèles : {a.model_fast} · {a.model_smart}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {a.email_skipped ? (
                  <div
                    className="rounded-lg border px-4 py-3 flex items-start gap-3"
                    style={{ background: T.orangeBg, borderColor: T.orangeText + "44" }}
                  >
                    <span className="text-base mt-0.5" style={{ color: T.orangeText }}>⚠</span>
                    <div>
                      <p className="text-[12.5px] font-semibold" style={{ color: T.orangeText }}>
                        Email non envoyé — adresse ignorée
                      </p>
                      {a.email_skip_reason && (
                        <p className="text-[11.5px] mt-0.5" style={{ color: T.t2 }}>
                          {a.email_skip_reason}
                        </p>
                      )}
                      <p className="text-[11px] mt-1.5" style={{ color: T.t3 }}>
                        Adresse : <span className="font-mono">{a.primary_email ?? "—"}</span>
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {a.email_subject && (
                      <div
                        className="rounded-md px-3 py-2 text-[12px] font-semibold"
                        style={{ background: T.bg3, color: T.acc }}
                      >
                        Objet : {a.email_subject}
                      </div>
                    )}
                    <pre
                      className="text-[12.5px] leading-relaxed whitespace-pre-wrap rounded-lg p-3"
                      style={{ background: T.bg3, color: T.t2, fontFamily: "inherit" }}
                    >
                      {displayBody || "— Aucun contenu généré —"}
                    </pre>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={copyEmail}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] border transition-opacity hover:opacity-90"
                        style={{ borderColor: T.b2, color: T.acc }}
                      >
                        {copied ? "✓ Copié !" : "Copier l'email"}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Barre de progression batch ─────────────────────────────────────────────── */
function BatchProgressBar({ state }: { state: AiBatchStatus }) {
  const pct = state.total > 0 ? Math.round((state.processed / state.total) * 100) : 0;
  return (
    <div
      className="rounded-xl border p-4 flex flex-col gap-2"
      style={{ background: T.bg2, borderColor: T.acc + "44" }}
    >
      <div className="flex items-center justify-between text-[12px]">
        <span style={{ color: T.t2 }}>
          {state.running ? (
            <><span className="font-semibold" style={{ color: T.acc }}>En cours…</span> — {state.current_lead}</>
          ) : state.cancelled ? (
            <span style={{ color: T.orangeText }}>Annulé</span>
          ) : (
            <span style={{ color: T.greenText }}>✓ Terminé</span>
          )}
        </span>
        <span className="font-mono font-bold" style={{ color: T.t1 }}>
          {state.processed} / {state.total}
          {state.errors > 0 && <span style={{ color: T.redText }}> · {state.errors} err.</span>}
        </span>
      </div>
      <div className="rounded-full h-1.5 overflow-hidden" style={{ background: T.bg4 }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: T.acc }}
        />
      </div>
    </div>
  );
}

/* ── Page principale ─────────────────────────────────────────────────────────── */
export default function AiAgentPage() {
  const { phase, retry } = useAdminPageAccess();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [analyzing, setAnalyzing] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [showSelector, setShowSelector] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState<number[]>([]);

  // Polling de l'état batch
  const { data: batchState, mutate: mutateBatch } = useSWR<AiBatchStatus>(
    "ai-batch-status",
    aiAgentApi.status,
    { refreshInterval: (d) => (d?.running ? 1500 : 5000) }
  );

  // Liste des résultats
  const { data: results, mutate: mutateResults } = useSWR<PaginatedResponse<AiAnalysis>>(
    ["ai-results", page, statusFilter],
    () => aiAgentApi.results(page, statusFilter || undefined),
    { refreshInterval: batchState?.running ? 3000 : 0 }
  );

  const items = results?.items ?? [];
  const total = results?.total ?? 0;
  const totalPages = Math.ceil(total / 30);

  const handleRunBatch = async () => {
    if (batchState?.running) {
      await aiAgentApi.cancel();
      mutateBatch();
      return;
    }
    const hasSelection = selectedLeadIds.length > 0;
    const msg = hasSelection
      ? `Lancer l'analyse IA sur ${selectedLeadIds.length} lead(s) sélectionné(s) ?`
      : "Lancer l'analyse IA sur tous les leads avec un email ? Le traitement est séquentiel et peut prendre plusieurs minutes.";
    if (!confirm(msg)) return;
    setNotice("");
    await aiAgentApi.run(hasSelection ? selectedLeadIds : undefined);
    mutateBatch();
    if (hasSelection) { setShowSelector(false); setSelectedLeadIds([]); }
  };

  const handleReanalyze = async (lead_id: number) => {
    setAnalyzing(lead_id);
    try {
      await aiAgentApi.deleteResult(lead_id).catch((e) => devDebug("ai-agent-delete-result", e));
      await aiAgentApi.analyzeOne(lead_id);
      await mutateResults();
      setNotice("✓ Lead ré-analysé.");
    } catch (e) {
      setNotice(`✕ Erreur : ${e instanceof Error ? e.message : "Inconnue"}`);
    } finally {
      setAnalyzing(null);
    }
  };

  const handleDelete = async (lead_id: number) => {
    if (!confirm("Supprimer cette analyse ?")) return;
    await aiAgentApi.deleteResult(lead_id);
    await mutateResults();
  };

  const doneCount = items.filter((i) => i.status === "done").length;
  const errorCount = items.filter((i) => i.status === "error").length;
  const runningCount = items.filter((i) => i.status === "running").length;

  return (
    <AdminPageGate phase={phase} onRetry={retry}>
    <div className="flex flex-col gap-4 flex-1">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{ background: T.acc + "22", color: T.acc }}
          >
            {IconRobot}
          </div>
          <div>
            <h2 className="font-syne font-bold text-lg leading-none" style={{ color: T.t1 }}>
              Agent IA
            </h2>
            <p className="text-[11.5px] mt-0.5" style={{ color: T.t3 }}>
              Analyse automatique des leads · Génération d'emails personnalisés Code Nexus
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {!batchState?.running && (
            <button
              type="button"
              onClick={() => setShowSelector((v) => !v)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold border transition-opacity hover:opacity-90"
              style={{
                background: showSelector ? T.acc + "22" : T.bg3,
                borderColor: showSelector ? T.acc + "66" : T.b2,
                color: showSelector ? T.acc : T.t2,
              }}
            >
              🎯 {selectedLeadIds.length > 0 ? `${selectedLeadIds.length} sélectionné(s)` : "Sélectionner des leads"}
            </button>
          )}
          <button
            type="button"
            onClick={handleRunBatch}
            disabled={analyzing !== null}
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              background: batchState?.running ? T.redBg : T.acc,
              color: batchState?.running ? T.redText : "#0a0a0a",
              border: batchState?.running ? `1px solid ${T.redText}55` : "none",
            }}
          >
            {batchState?.running ? (
              <>{Icons.stop} Arrêter le batch</>
            ) : selectedLeadIds.length > 0 ? (
              <>{Icons.play} Analyser la sélection ({selectedLeadIds.length})</>
            ) : (
              <>{Icons.play} Analyser tous les leads</>
            )}
          </button>
        </div>
      </div>

      {/* Panneau sélection manuelle */}
      {showSelector && !batchState?.running && (
        <div className="rounded-xl border p-4 flex flex-col gap-3" style={{ background: T.bg2, borderColor: T.acc + "44" }}>
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold" style={{ color: T.t1 }}>
              🎯 Sélectionner les leads à analyser
            </p>
            {selectedLeadIds.length > 0 && (
              <button type="button" onClick={() => setSelectedLeadIds([])} className="text-[11px] hover:opacity-80" style={{ color: T.redText }}>
                Effacer la sélection
              </button>
            )}
          </div>
          <LeadSelector
            selectedIds={selectedLeadIds}
            onChange={setSelectedLeadIds}
            requireEmail
            placeholder="Rechercher un lead à analyser…"
          />
        </div>
      )}

      {/* Config notice */}
      <div
        className="rounded-lg border px-4 py-3 text-[12px] flex gap-2"
        style={{ background: T.bg3, borderColor: T.b2, color: T.t3 }}
      >
        <span style={{ color: T.acc }}>ℹ</span>
        Configurez <code className="mx-1 px-1 py-0.5 rounded" style={{ background: T.bg4 }}>GROQ_API_KEY</code> dans le fichier <code className="mx-1 px-1 py-0.5 rounded" style={{ background: T.bg4 }}>backend/.env</code> pour activer l'analyse IA.
        Le traitement cible les leads avec email et les analyse par ordre de score décroissant.
      </div>

      {/* Barre de progression batch */}
      {batchState && (batchState.running || batchState.finished_at) && (
        <BatchProgressBar state={batchState} />
      )}

      {/* Notice */}
      {notice && (
        <div
          className="rounded-md px-3 py-2 text-[12px] border"
          style={{
            background: T.bg2,
            borderColor: notice.startsWith("✓") ? T.greenText + "44" : T.redText + "44",
            color: notice.startsWith("✓") ? T.greenText : T.redText,
          }}
        >
          {notice}
        </div>
      )}

      {/* Stats */}
      {total > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            { l: "Total analysés", v: total, c: T.t1 },
            { l: "Succès", v: doneCount, c: T.greenText },
            { l: "Erreurs", v: errorCount, c: T.redText },
            { l: "En cours", v: runningCount, c: T.orangeText },
          ].map(({ l, v, c }) => (
            <div key={l} className="rounded-lg border px-3.5 py-2.5 min-w-[80px]" style={{ background: T.bg2, borderColor: T.b1 }}>
              <div className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>{l}</div>
              <div className="text-lg font-mono font-medium mt-0.5" style={{ color: c }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filtres */}
      <div className="flex gap-2 flex-wrap items-center">
        {["", "done", "error", "running"].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className="text-xs px-3 py-1.5 rounded-md border transition-colors"
            style={{
              background: statusFilter === s ? T.acc + "22" : T.bg2,
              borderColor: statusFilter === s ? T.acc + "66" : T.b2,
              color: statusFilter === s ? T.acc : T.t2,
            }}
          >
            {s === "" ? "Tous" : s === "done" ? "Analysés" : s === "error" ? "Erreurs" : "En cours"}
          </button>
        ))}
        <span className="text-[11px] ml-auto" style={{ color: T.t3 }}>
          {total} résultat{total !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Liste */}
      <div className="flex flex-col gap-2">
        {items.map((a) => (
          <AnalysisCard
            key={a.id}
            a={analyzing === a.lead_id ? { ...a, status: "running" } : a}
            onReanalyze={handleReanalyze}
            onDelete={handleDelete}
          />
        ))}
        {!items.length && !batchState?.running && (
          <div className="rounded-xl border p-10 text-center" style={{ background: T.bg2, borderColor: T.b1 }}>
            <div className="mb-3 opacity-30" style={{ color: T.acc }}>{IconRobot}</div>
            <p className="text-sm mb-2" style={{ color: T.t3 }}>Aucune analyse IA pour l'instant.</p>
            <p className="text-[12px]" style={{ color: T.t3 }}>
              Cliquez sur <strong style={{ color: T.acc }}>"Analyser tous les leads"</strong> pour démarrer le traitement.
            </p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex gap-1 justify-center">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              className="w-8 h-8 rounded-md text-[12px] border transition-colors"
              style={{
                background: p === page ? T.acc + "22" : T.bg2,
                borderColor: p === page ? T.acc : T.b2,
                color: p === page ? T.acc : T.t2,
              }}
            >
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
    </AdminPageGate>
  );
}
