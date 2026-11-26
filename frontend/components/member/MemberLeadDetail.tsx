"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import useSWR from "swr";
import { leadsApi, memberPresenceApi, memberClassementApi, type UserRole } from "@/lib/api";
import { canPostLeadPresence, isCloserRole, isPureCloserRole, isSetterRole } from "@/lib/user-role";
import { revalidateMemberWorkspace } from "@/lib/member-workspace-revalidate";
import { phoneToTelHref } from "@/lib/utils";
import { M } from "@/lib/member-theme";
import { PIPELINE_STATUS_CONFIG, type PipelineStatusCode } from "@/lib/member-pipeline-config";
import { MemberSectionLabel, MemberStatusBadge, MemberScoreDots, MemberTemplateBtn } from "@/components/member/template-ui";
import { Icons } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import ScriptSelector from "@/components/member/ScriptSelector";
import { filtreBadgeLabel } from "@/lib/member-leads-local";
import { useMyClassementForLead } from "@/hooks/useMyClassementForLead";
import { useAuthMe } from "@/hooks/useAuthMe";
import { devDebug } from "@/lib/devDebug";

const VALID_NEXT: Record<PipelineStatusCode, PipelineStatusCode[]> = {
  nc: ["ct", "kol"],
  ct: ["pm", "kol"],
  pm: ["rdv", "kol"],
  rdv: ["kol"],
  kol: ["nc"],
};

const CLOSER_ALLOWED: Set<PipelineStatusCode> = new Set(["rdv", "kol"]);

function statusLabel(code: string | null | undefined): string {
  if (!code) return "—";
  const c = PIPELINE_STATUS_CONFIG[code as PipelineStatusCode];
  return c?.label ?? code;
}

function fmtWhen(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    const dayPart = sameDay
      ? "Aujourd'hui"
      : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" });
    const timePart = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    return `${dayPart} ${timePart}`;
  } catch {
    return iso;
  }
}

function scoreToStars(score: number): number {
  const s = Math.max(0, Math.min(10, score));
  return Math.round(s / 2);
}

function fromDatetimeLocalValue(local: string): string {
  const d = new Date(local);
  return d.toISOString();
}

const RDV_STATUS_FR: Record<string, string> = {
  confirmed: "Confirmé",
  pending: "En attente",
  done: "Effectué",
  cancelled: "Annulé",
  no_show: "Absent",
};
function rdvStatusLabel(s: string): string {
  return RDV_STATUS_FR[s] ?? s;
}

/** Badge de filtre classement (non contacté, prometteur, etc.) */
function FiltreBadge({ filtre }: { filtre: string }) {
  const color = M.filtre[filtre as keyof typeof M.filtre] ?? M.textMuted;
  return (
    <span
      className="inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold border"
      style={{ borderColor: color + "55", color, background: color + "18" }}
    >
      {filtreBadgeLabel(filtre)}
    </span>
  );
}

export default function MemberLeadDetail({ leadId }: { leadId: number }) {
  const { data: lead, error: leadErr, isLoading: leadLoading, mutate: mutateLead } = useSWR(
    ["member-lead", leadId],
    () => leadsApi.get(leadId),
  );
  const { data: events = [], mutate: mutateEvents } = useSWR(
    ["member-lead-events", leadId],
    () => leadsApi.statusEvents(leadId),
  );
  const { data: appointments = [], mutate: mutateAppts } = useSWR(
    ["member-lead-appts", leadId],
    () => leadsApi.appointments(leadId),
  );

  const { data: me } = useAuthMe();
  const myRole = me?.role ?? null;
  const isCloser = isCloserRole(myRole);
  const isSetterRole_ = isSetterRole(myRole);
  const isPureCloser = isPureCloserRole(myRole);

  const { row: classementRow, isLoading: classementLoading, mutate: mutateClassement } = useMyClassementForLead(leadId, {
    pureCloser: isPureCloser,
  });

  const [statusDraft, setStatusDraft] = useState<string | null>(null);
  const [transitionNote, setTransitionNote] = useState("");
  const [ficheNotes, setFicheNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveMsgIsError, setSaveMsgIsError] = useState(false);

  /** Présence temps réel */
  useEffect(() => {
    if (myRole == null) return;
    if (!canPostLeadPresence(myRole)) {
      void memberPresenceApi.setViewingLead(null).catch((e) => devDebug("presence-lead-detail", e));
      return;
    }
    void memberPresenceApi.setViewingLead(leadId).catch((e) => devDebug("presence-lead-detail", e));
    return () => {
      void memberPresenceApi.setViewingLead(null).catch((e) => devDebug("presence-lead-detail", e));
    };
  }, [leadId, myRole]);

  const [rdvLocal, setRdvLocal] = useState("");
  const [rdvDuration, setRdvDuration] = useState(30);
  const [rdvNotes, setRdvNotes] = useState("");
  const [rdvSetStatus, setRdvSetStatus] = useState(true);
  const [rdvSaving, setRdvSaving] = useState(false);

  /** Création fiche NC depuis la base (permet d’associer un script sans passer par la liste classement). */
  const [ncBootstrapNotes, setNcBootstrapNotes] = useState("");
  const [ncBootstrapSaving, setNcBootstrapSaving] = useState(false);

  useEffect(() => {
    setStatusDraft(null);
    setTransitionNote("");
    setSaveMsg(null);
    setNcBootstrapNotes("");
  }, [leadId]);

  useEffect(() => {
    if (saveMsg && !saveMsgIsError) {
      const t = setTimeout(() => setSaveMsg(null), 3000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [saveMsg, saveMsgIsError]);

  useEffect(() => {
    if (lead?.notes !== undefined) setFicheNotes(lead.notes ?? "");
  }, [lead?.notes]);

  const currentStatus = (lead?.status ?? "nc") as PipelineStatusCode;
  const effectiveStatus = (statusDraft ?? currentStatus) as PipelineStatusCode;
  const stars = useMemo(() => scoreToStars(lead?.quality_score ?? 0), [lead?.quality_score]);

  const selectableStatuses = useMemo((): PipelineStatusCode[] => {
    const nexts = VALID_NEXT[currentStatus] ?? [];
    const candidates: PipelineStatusCode[] = [currentStatus, ...nexts];
    if (isCloser) {
      return candidates.filter((s) => s === currentStatus || CLOSER_ALLOWED.has(s));
    }
    return candidates;
  }, [currentStatus, isCloser]);

  const handleSaveStatus = useCallback(async () => {
    if (!lead) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const next = effectiveStatus;
      const payload: Record<string, unknown> = {};
      if (next !== lead.status) {
        payload.status = next;
        if (transitionNote.trim()) payload.transition_note = transitionNote.trim();
      }
      if (ficheNotes !== (lead.notes ?? "")) {
        payload.notes = ficheNotes.trim() || null;
      }
      if (Object.keys(payload).length === 0) {
        setSaveMsgIsError(false);
        setSaveMsg("Aucun changement à enregistrer.");
        return;
      }
      await leadsApi.update(leadId, payload);
      setTransitionNote("");
      await mutateLead();
      await mutateEvents();
      revalidateMemberWorkspace();
      setSaveMsgIsError(false);
      setSaveMsg("Enregistré.");
    } catch (e) {
      setSaveMsgIsError(true);
      setSaveMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [lead, leadId, effectiveStatus, transitionNote, ficheNotes, mutateLead, mutateEvents]);

  const handleCreateRdv = useCallback(async () => {
    if (!rdvLocal.trim()) {
      setSaveMsg("Indiquez une date et une heure pour le RDV.");
      return;
    }
    setRdvSaving(true);
    setSaveMsg(null);
    try {
      await leadsApi.createAppointment(leadId, {
        scheduled_at: fromDatetimeLocalValue(rdvLocal),
        duration_minutes: rdvDuration,
        notes: rdvNotes.trim() || null,
        meeting_link: null,
        status: "confirmed",
        set_lead_status_rdv: rdvSetStatus,
      });
      setRdvLocal("");
      setRdvNotes("");
      await mutateLead();
      await mutateEvents();
      await mutateAppts();
      revalidateMemberWorkspace();
      setSaveMsgIsError(false);
      setSaveMsg("Rendez-vous créé.");
    } catch (e) {
      setSaveMsgIsError(true);
      setSaveMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setRdvSaving(false);
    }
  }, [leadId, rdvLocal, rdvDuration, rdvNotes, rdvSetStatus, mutateLead, mutateEvents, mutateAppts]);

  /* ── Actions classement ─────────────────────────────────────────────── */
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [releaseBusy, setReleaseBusy] = useState(false);

  const [delegateOpen, setDelegateOpen] = useState(false);
  const [delegateNotes, setDelegateNotes] = useState("");
  const [delegateBusy, setDelegateBusy] = useState(false);

  const handleReleaseToBase = useCallback(async () => {
    if (!classementRow) return;
    setReleaseBusy(true);
    try {
      await memberClassementApi.releaseToBase(classementRow.id);
      setReleaseOpen(false);
      mutateClassement();
      revalidateMemberWorkspace();
    } finally {
      setReleaseBusy(false);
    }
  }, [classementRow, mutateClassement]);

  const handleDelegate = useCallback(async () => {
    if (!classementRow || !delegateNotes.trim()) return;
    setDelegateBusy(true);
    try {
      await memberClassementApi.delegateToClosingPool(classementRow.id, delegateNotes.trim());
      setDelegateOpen(false);
      setDelegateNotes("");
      mutateClassement();
      revalidateMemberWorkspace();
    } finally {
      setDelegateBusy(false);
    }
  }, [classementRow, delegateNotes, mutateClassement]);

  const handleCreateNcFromLead = useCallback(async () => {
    if (!lead || !ncBootstrapNotes.trim()) return;
    setNcBootstrapSaving(true);
    setSaveMsg(null);
    try {
      await memberClassementApi.create({
        filtre: "non_contacte",
        source_lead_id: leadId,
        notes: ncBootstrapNotes.trim(),
      });
      setNcBootstrapNotes("");
      setSaveMsgIsError(false);
      setSaveMsg("Fiche ajoutée à votre classement — vous pouvez choisir un script ci-dessous.");
      mutateClassement();
      revalidateMemberWorkspace();
    } catch (e) {
      setSaveMsgIsError(true);
      setSaveMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setNcBootstrapSaving(false);
    }
  }, [lead, leadId, ncBootstrapNotes, mutateClassement]);

  /* ── Chargement / erreur lead ───────────────────────────────────────── */
  if (leadErr && !lead) {
    const msg = leadErr instanceof Error ? leadErr.message : String(leadErr);
    return (
      <div className="flex flex-col gap-4 max-w-[1100px] pb-10 pt-4">
        <Link
          href="/member/leads"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium w-fit"
          style={{ color: M.textSecondary }}
        >
          <span className="inline-block rotate-180">{Icons.arrow}</span>
          Retour aux leads
        </Link>
        <div
          className="rounded-[10px] border px-4 py-4 text-[13px] leading-relaxed"
          style={{ borderColor: "#f8717144", background: "rgba(248,113,113,0.08)", color: M.textSecondary }}
        >
          <p className="font-semibold m-0 mb-2" style={{ color: "#f87171" }}>
            Impossible de charger cette fiche
          </p>
          <p className="m-0">{msg}</p>
        </div>
      </div>
    );
  }

  if (leadLoading || !lead) {
    return (
      <div className="flex flex-col gap-6 max-w-[1100px] pb-10 pt-4">
        <div style={{ maxWidth: 320 }}>
          <Skeleton lines={1} widths={["140px"]} height="12px" />
        </div>
        <Skeleton lines={4} widths={["60%", "100%", "80%", "45%"]} height="16px" gap={12} />
      </div>
    );
  }

  const canReleaseToBase =
    classementRow != null &&
    classementRow.filtre === "non_contacte" &&
    !isPureCloser &&
    isSetterRole_;

  const canDelegate =
    classementRow != null &&
    classementRow.filtre === "prometteur" &&
    ((!isPureCloser && isSetterRole_) || (isCloser && classementRow.assigned_closer_id === me?.id));

  return (
    <>
      <div className="flex flex-col gap-6 max-w-[1100px] pb-10">
        {/* En-tête */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <Link
              href="/member/leads"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium mb-3"
              style={{ color: M.textSecondary }}
            >
              <span className="inline-block rotate-180">{Icons.arrow}</span>
              Retour aux leads
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[20px] md:text-[22px] font-semibold" style={{ color: M.textPrimary }}>
                {lead.company_name?.trim() || "Sans nom"}
              </h1>
              <MemberStatusBadge status={currentStatus} treatNcAsPoolAvailable={classementRow == null} />
              {classementRow && <FiltreBadge filtre={classementRow.filtre} />}
              <div className="flex items-center gap-2 text-[12px]" style={{ color: M.textMuted }}>
                <MemberScoreDots value={stars} max={5} />
                <span className="tabular-nums">
                  {stars}/5 · score {lead.quality_score?.toFixed(1) ?? "0"}
                </span>
              </div>
            </div>
          </div>

          {/* Actions contextuelles classement */}
          <div className="flex flex-wrap gap-2 shrink-0">
            {canReleaseToBase && (
              <MemberTemplateBtn
                variant="danger"
                size="sm"
                onClick={() => setReleaseOpen(true)}
              >
                Remettre en base
              </MemberTemplateBtn>
            )}
            {canDelegate && (
              <MemberTemplateBtn
                size="sm"
                style={{ borderColor: "#7c3aed88", color: "#c4b5fd", background: "rgba(124,58,237,0.15)" }}
                onClick={() => setDelegateOpen(true)}
              >
                Déléguer au closing
              </MemberTemplateBtn>
            )}
            {currentStatus !== "kol" && (
              <MemberTemplateBtn
                variant="primary"
                size="sm"
                onClick={() => document.getElementById("member-rdv-panel")?.scrollIntoView({ behavior: "smooth" })}
              >
                {Icons.plus}
                Poser un RDV
              </MemberTemplateBtn>
            )}
          </div>
        </div>

        {isCloser && (
          <div className="rounded-[8px] border px-3 py-2.5 text-[12px] leading-relaxed" style={{ borderColor: M.accDim, background: M.accBg, color: M.acc }}>
            Mode closer — vous pouvez passer ce lead en <strong>RDV posé</strong> ou <strong>Disqualifié</strong> uniquement.
          </div>
        )}

        {/* Scripts & accroches : toujours visibles (secteur lead) ; enregistrement sur fiche si classement */}
        {leadLoading || !lead ? (
          <div className="rounded-[10px] border p-4" style={{ background: M.surface, borderColor: M.borderSubtle }}>
            <Skeleton lines={2} widths={["40%", "70%"]} height="13px" />
          </div>
        ) : (
          <details
            className="group/scripts rounded-[10px] border overflow-hidden"
            style={{ background: M.surface, borderColor: M.borderSubtle }}
          >
            <summary
              className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 md:px-5 md:py-4 [&::-webkit-details-marker]:hidden"
            >
              <div className="min-w-0 flex-1 flex flex-col gap-1 items-start text-left">
                <span
                  className="text-[10px] font-semibold uppercase tracking-[0.12em]"
                  style={{ color: M.textMuted }}
                >
                  Scripts site web & accroches
                </span>
                {classementRow?.script_used_label ? (
                  <span className="text-[11px] leading-snug line-clamp-2" style={{ color: M.textSecondary }}>
                    <span className="font-semibold" style={{ color: M.acc }}>
                      Script fiche :{" "}
                    </span>
                    {classementRow.script_used_label}
                  </span>
                ) : (
                  <span className="text-[11px] leading-snug" style={{ color: M.textMuted }}>
                    Hooks création / refonte web — déplier pour lire
                  </span>
                )}
              </div>
              <span
                className="shrink-0 text-[10px] opacity-50 transition-transform duration-200 group-open/scripts:rotate-180"
                aria-hidden
              >
                ▼
              </span>
            </summary>
            <div
              className="border-t px-4 pb-4 pt-3 md:px-5 md:pb-5 space-y-3"
              style={{ borderColor: M.split }}
            >
              <ScriptSelector
                classement={classementRow ?? null}
                baseLeadSector={lead?.sector ?? null}
                listFiltre={classementRow?.filtre ?? "non_contacte"}
                userRole={(myRole ?? undefined) as UserRole | undefined}
                onPatched={classementRow ? () => void mutateClassement() : undefined}
              />
            </div>
          </details>
        )}

        {!classementLoading && !classementRow && isSetterRole_ && !isPureCloser && (
          <section
            className="rounded-[10px] border p-4 md:p-5"
            style={{ background: M.surface, borderColor: M.borderSubtle }}
          >
            <MemberSectionLabel>Classement & script</MemberSectionLabel>
            <p className="text-[12px] m-0 mb-3 leading-relaxed" style={{ color: M.textSecondary }}>
              Ce lead n’est pas encore dans votre classement. Ajoutez une fiche <strong style={{ color: M.textPrimary }}>non contacté</strong>{" "}
              pour enregistrer le script utilisé (visible côté admin pour les analyses).
            </p>
            <label className="flex flex-col gap-1.5 text-[12px] mb-3" style={{ color: M.textSecondary }}>
              <span>Infos complémentaires (obligatoire)</span>
              <textarea
                rows={3}
                className="rounded-lg border px-3 py-2 text-[13px] outline-none resize-y w-full max-w-xl"
                style={{ background: M.elevated, borderColor: M.borderSubtle, color: M.textPrimary }}
                value={ncBootstrapNotes}
                onChange={(e) => setNcBootstrapNotes(e.target.value)}
                placeholder="Contexte, source, remarque…"
              />
            </label>
            <MemberTemplateBtn
              variant="primary"
              size="sm"
              disabled={ncBootstrapSaving || !ncBootstrapNotes.trim()}
              onClick={() => void handleCreateNcFromLead()}
            >
              {ncBootstrapSaving ? "…" : "Ajouter au classement"}
            </MemberTemplateBtn>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
          {/* Colonne gauche */}
          <div className="flex flex-col gap-5">
            <section
              className="rounded-[10px] border p-4 md:p-5"
              style={{ background: M.surface, borderColor: M.borderSubtle }}
            >
              <MemberSectionLabel>Informations</MemberSectionLabel>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-[13px]">
                <InfoRow
                  label="Téléphone"
                  value={
                    lead.primary_phone?.trim()
                      ? <a href={phoneToTelHref(lead.primary_phone.trim()) ?? "#"} className="hover:underline" style={{ color: M.acc }}>{lead.primary_phone.trim()}</a>
                      : "—"
                  }
                />
                <InfoRow label="Email" value={lead.primary_email?.trim() || "—"} />
                <InfoRow
                  label="Site web"
                  value={
                    lead.url?.trim() ? (
                      <a href={lead.url} target="_blank" rel="noopener noreferrer" className="hover:underline break-all" style={{ color: "#378ADD" }}>
                        {lead.url.replace(/^https?:\/\//, "")}
                      </a>
                    ) : "—"
                  }
                />
                <InfoRow label="Secteur" value={lead.sector?.trim() || "—"} />
                <InfoRow label="Pays" value={lead.country?.trim() || "—"} />
                <InfoRow label="Source" value={lead.source?.trim() || "—"} />
              </div>
            </section>

            <section
              className="rounded-[10px] border p-4 md:p-5"
              style={{ background: M.surface, borderColor: M.borderSubtle }}
            >
              <MemberSectionLabel>Historique des actions</MemberSectionLabel>
              {events.length === 0 ? (
                <p className="text-[13px]" style={{ color: M.textMuted }}>
                  Aucun changement de statut enregistré pour l'instant.
                </p>
              ) : (
                <ul className="relative pl-4 border-l border-[#333330] space-y-5">
                  {events.map((ev) => (
                    <li key={ev.id} className="relative">
                      <span
                        className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full border-2"
                        style={{
                          background: PIPELINE_STATUS_CONFIG[ev.to_status as PipelineStatusCode]?.color ?? M.textMuted,
                          borderColor: M.surface,
                        }}
                      />
                      <div className="text-[13px] font-medium" style={{ color: M.textPrimary }}>
                        {statusLabel(ev.from_status)} → {statusLabel(ev.to_status)}
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: M.textMuted }}>
                        {fmtWhen(ev.created_at)}
                        {ev.user_name ? ` · ${ev.user_name}` : ""}
                      </div>
                      {ev.note ? (
                        <p className="text-[12px] mt-2 leading-relaxed" style={{ color: M.textSecondary }}>
                          {ev.note}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Colonne droite */}
          <div className="flex flex-col gap-5 lg:sticky lg:top-4">
            <section
              className="rounded-[10px] border p-4 md:p-5"
              style={{ background: M.surface, borderColor: M.borderSubtle }}
            >
              <MemberSectionLabel>Mettre à jour le statut</MemberSectionLabel>
              {selectableStatuses.length === 0 ? (
                <p className="text-[12px] mb-4" style={{ color: M.textMuted }}>
                  Statut terminal — aucune modification possible.
                </p>
              ) : (
                <div className="flex flex-col gap-2 mb-4">
                  {selectableStatuses.map((code) => {
                    const cfg = PIPELINE_STATUS_CONFIG[code];
                    const sel = effectiveStatus === code;
                    const isCurrent = code === currentStatus;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setStatusDraft(code)}
                        className="flex items-center gap-2.5 w-full text-left rounded-[7px] px-3 py-2 text-[13px] border transition-colors"
                        style={{
                          borderColor: sel ? cfg.border : M.borderSubtle,
                          background: sel ? cfg.bg : "transparent",
                          color: sel ? cfg.color : M.textSecondary,
                          opacity: isCurrent && !sel ? 0.6 : 1,
                        }}
                      >
                        <span className="rounded-full w-2 h-2 shrink-0" style={{ background: cfg.color }} />
                        {code === "nc" && currentStatus === "kol" ? "Réhabiliter (remettre en Non contacté)" : cfg.label}
                        {isCurrent && (
                          <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide" style={{ color: M.textMuted }}>
                            actuel
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: M.textMuted }}>
                Notes internes (fiche)
              </p>
              <textarea
                value={ficheNotes}
                onChange={(e) => setFicheNotes(e.target.value)}
                rows={3}
                className="w-full rounded-[7px] border px-3 py-2 text-[13px] outline-none mb-3"
                style={{ background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary }}
                placeholder="Informations de suivi…"
              />
              <p className="text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: M.textMuted }}>
                Note post-appel (journal si le statut change)
              </p>
              <textarea
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
                rows={3}
                className="w-full rounded-[7px] border px-3 py-2 text-[13px] outline-none mb-4"
                style={{ background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary }}
                placeholder="Ex. intéressé, rappel demandé…"
              />
              <MemberTemplateBtn
                type="button"
                variant="primary"
                className="w-full justify-center"
                disabled={saving}
                onClick={() => void handleSaveStatus()}
              >
                {saving ? "Enregistrement…" : "Enregistrer"}
              </MemberTemplateBtn>
              {saveMsg ? (
                <p className="text-[12px] mt-2" style={{ color: saveMsgIsError ? "#f87171" : M.textMuted }}>
                  {saveMsg}
                </p>
              ) : null}
            </section>

            <section
              id="member-rdv-panel"
              className="rounded-[10px] border p-4 md:p-5"
              style={{ background: M.surface, borderColor: M.borderSubtle }}
            >
              <MemberSectionLabel>Poser un rendez-vous</MemberSectionLabel>
              <p className="text-[12px] mb-3 leading-relaxed" style={{ color: M.textMuted }}>
                Crée un créneau dans votre agenda et peut passer le lead en « RDV posé ».
              </p>
              <label className="block text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: M.textMuted }}>
                Date et heure
              </label>
              <input
                type="datetime-local"
                value={rdvLocal}
                onChange={(e) => setRdvLocal(e.target.value)}
                className="w-full rounded-[7px] border px-3 py-2 text-[13px] mb-3 outline-none"
                style={{ background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary }}
              />
              <label className="block text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: M.textMuted }}>
                Durée (min)
              </label>
              <input
                type="number"
                min={5}
                max={480}
                value={rdvDuration}
                onChange={(e) => setRdvDuration(Number(e.target.value) || 30)}
                className="w-full rounded-[7px] border px-3 py-2 text-[13px] mb-3 outline-none"
                style={{ background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary }}
              />
              <label className="block text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: M.textMuted }}>
                Notes RDV
              </label>
              <textarea
                value={rdvNotes}
                onChange={(e) => setRdvNotes(e.target.value)}
                rows={2}
                className="w-full rounded-[7px] border px-3 py-2 text-[13px] mb-3 outline-none"
                style={{ background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary }}
              />
              <label className="flex items-center gap-2 text-[12px] mb-4 cursor-pointer" style={{ color: M.textSecondary }}>
                <input
                  type="checkbox"
                  checked={rdvSetStatus}
                  onChange={(e) => setRdvSetStatus(e.target.checked)}
                  className="rounded border"
                />
                Passer le lead en « RDV posé » après création
              </label>
              <MemberTemplateBtn
                type="button"
                variant="primary"
                className="w-full justify-center"
                disabled={rdvSaving}
                onClick={() => void handleCreateRdv()}
              >
                {rdvSaving ? "Création…" : "Confirmer le RDV"}
              </MemberTemplateBtn>
            </section>

            {appointments.length > 0 && (
              <section
                className="rounded-[10px] border p-4 md:p-5"
                style={{ background: M.surface, borderColor: M.borderSubtle }}
              >
                <MemberSectionLabel>RDV planifiés</MemberSectionLabel>
                <ul className="flex flex-col gap-3">
                  {appointments.map((a) => (
                    <li
                      key={a.id}
                      className="rounded-[8px] border px-3 py-2.5 text-[12px]"
                      style={{ borderColor: M.borderSubtle }}
                    >
                      <div style={{ color: M.textPrimary }}>
                        {new Date(a.scheduled_at).toLocaleString("fr-FR")}
                      </div>
                      <div style={{ color: M.textMuted }}>
                        {a.duration_minutes} min · {rdvStatusLabel(a.status)}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>

      {/* Modal : Remettre en base */}
      <ConfirmDialog
        isOpen={releaseOpen}
        onClose={() => setReleaseOpen(false)}
        onConfirm={() => void handleReleaseToBase()}
        title="Remettre en base centrale ?"
        description={
          <>
            Le prospect <strong style={{ color: M.textPrimary }}>{classementRow?.company_name?.trim() || "—"}</strong> sera
            retiré de votre classement et repassera en <strong>non contacté</strong> dans la base centrale.
          </>
        }
        confirmLabel="Confirmer"
        variant="danger"
        busy={releaseBusy}
      />

      {/* Modal : Déléguer vers attente closing */}
      <Modal
        isOpen={delegateOpen}
        onClose={() => { setDelegateOpen(false); setDelegateNotes(""); }}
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
            onClick={() => { setDelegateOpen(false); setDelegateNotes(""); }}
            className="rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50"
            style={{ color: M.textMuted }}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={delegateBusy || !delegateNotes.trim()}
            onClick={() => void handleDelegate()}
            className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            style={{ background: M.acc, color: M.onAcc }}
          >
            {delegateBusy ? "…" : "Envoyer au pool"}
          </button>
        </div>
      </Modal>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wide mb-0.5" style={{ color: M.textMuted }}>
        {label}
      </div>
      <div className="text-[13px] break-words" style={{ color: M.textPrimary }}>
        {value}
      </div>
    </div>
  );
}
