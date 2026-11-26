"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { M } from "@/lib/member-theme";
import { cn } from "@/lib/utils";
import { FILTRE_LABELS } from "@/lib/member-leads-local";
import { PIPELINE_STATUS_CONFIG } from "@/lib/member-pipeline-config";
import {
  CLOSER_SANDBOX_STEPS,
  CLOSER_PIPELINE_SEGMENTS,
  closerPipelineActiveIndex,
  closerStepIndex,
} from "@/lib/member-tutorial-closer-sandbox-flow";
import TutorialSpotlightOverlay from "@/components/member/TutorialSpotlightOverlay";
import TutorialPipelineRail from "@/components/member/TutorialPipelineRail";

const MOCK_HELIOS = { name: "Helios Industries", sector: "Industrie", assignee: "Camille D." };
const MOCK_NOVA = {
  name: "Nova Tech SA",
  sector: "SaaS B2B",
  phone: "+33 7 98 76 54 32",
  email: "sales@nova-tech.demo",
  notes: "Setter : budget validé Q1, décideuse dispo jeudi matin.",
  urgence: "Modéré",
  scriptHook: "Bonjour [prénom], je contacte les DSI SaaS qui cherchent à réduire leur churn — vous avez travaillé sur ça récemment ?",
};
const MOCK_ATTENTE = { name: "Orion Capital", sector: "Finance", notes: "Renvoyé par setter — à qualifier en closing." };

export default function CloserTutorialSandbox() {
  const router = useRouter();
  const tutorialRootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<"pm" | "rdv" | "kol" | "attente">("pm");
  const [detailOpen, setDetailOpen] = useState(false);
  const [novaClaimed, setNovaClaimed] = useState(false);
  const [crmModalOpen, setCrmModalOpen] = useState(false);
  const [crmPending, setCrmPending] = useState(false);

  const total = CLOSER_SANDBOX_STEPS.length;
  const current = CLOSER_SANDBOX_STEPS[step];
  const currentId = current?.id ?? "";
  const isInteractive = Boolean(current?.interactive);
  const isLast = step >= total - 1;

  useEffect(() => {
    const enter = CLOSER_SANDBOX_STEPS[step]?.enter;
    if (!enter) return;
    if (enter.phase) setPhase(enter.phase);
    if (enter.detailOpen !== undefined) setDetailOpen(enter.detailOpen);
    if (enter.novaClaimed !== undefined) setNovaClaimed(enter.novaClaimed);
    if (enter.crmModalOpen !== undefined) setCrmModalOpen(enter.crmModalOpen);
    if (enter.crmPending !== undefined) {
      setCrmPending(enter.crmPending);
    }
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push("/settings");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const targetId = current?.target ?? "cl-frame";
  const showSpotlight = !detailOpen && !crmModalOpen;

  const goNext = useCallback(() => {
    if (isInteractive || isLast) return;
    setStep((s) => s + 1);
  }, [isInteractive, isLast]);

  const handleRowPoolClick = () => {
    if (currentId !== "open-pool") return;
    setDetailOpen(true);
    setStep(closerStepIndex("detail"));
  };

  const handleCloseDetail = () => {
    if (currentId !== "close-detail") return;
    setDetailOpen(false);
    setStep((s) => s + 1);
  };

  const handleClaim = () => {
    if (currentId !== "claim") return;
    setNovaClaimed(true);
    setStep(closerStepIndex("assigned"));
  };

  const handleCrmRequest = () => {
    if (currentId !== "crm-request") return;
    setCrmModalOpen(true);
    setStep(closerStepIndex("crm-modal"));
  };

  const handleCrmConfirm = () => {
    if (currentId !== "crm-modal") return;
    setCrmPending(true);
    setCrmModalOpen(false);
    setStep(closerStepIndex("crm-pending"));
  };

  const nextLabel = isLast ? "Aller à l’espace Leads réel →" : "Suivant";
  const cfgRdv = PIPELINE_STATUS_CONFIG.rdv;
  const cfgKol = PIPELINE_STATUS_CONFIG.kol;
  const cfgPm = PIPELINE_STATUS_CONFIG.pm;
  const attenteColor = "#a855f7";
  const railActive = closerPipelineActiveIndex(step);

  const interactiveHint = (() => {
    if (currentId === "open-pool") return `▶ Cliquez sur la ligne « ${MOCK_NOVA.name} ».`;
    if (currentId === "close-detail") return "▶ Fermez la fiche avec ×.";
    if (currentId === "claim") return "▶ Cliquez sur « Prendre en charge ».";
    if (currentId === "crm-request") return "▶ Cliquez sur « Demander l’envoi CRM ».";
    if (currentId === "crm-modal") return "▶ Confirmez avec « Envoyer la demande ».";
    return null;
  })();

  return (
    <div ref={tutorialRootRef} className="flex flex-col gap-0 min-h-0 flex-1">
      <div
        className="relative z-[10] flex flex-col flex-1 min-h-0 rounded-2xl border overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
        style={{ borderColor: M.borderSubtle, background: M.base }}
        data-tutorial-target="cl-frame"
      >
        {/* Overlay absolu DANS le frame — z-92 sur la cible la fait passer au-dessus */}
        {showSpotlight && (
          <TutorialSpotlightOverlay targetId={targetId} scrollRootRef={scrollRef} rootRef={tutorialRootRef} />
        )}

        <div
          className="tutorial-immersion-bar shrink-0 relative z-[92] flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b"
          style={{
            borderColor: M.split,
            backgroundImage: `linear-gradient(110deg, ${cfgPm.color}30 0%, ${M.surface} 40%, ${M.surface} 60%, ${cfgPm.color}14 100%)`,
            backgroundSize: "220% 100%",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="inline-flex h-2 w-2 rounded-full shrink-0"
              style={{ background: cfgPm.color, boxShadow: `0 0 12px ${cfgPm.color}` }}
              aria-hidden
            />
            <span className="font-syne font-bold text-sm truncate" style={{ color: M.textPrimary }}>
              Atelier closer — pipeline jusqu’au CRM
            </span>
          </div>
          <div className="flex flex-col items-end gap-1 min-w-[120px] flex-1 max-w-xs">
            <span className="text-[10px] font-semibold" style={{ color: M.textMuted }}>
              {step + 1} / {total}
            </span>
            <div className="h-1 w-full rounded-full overflow-hidden" style={{ background: M.borderDefault }}>
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${((step + 1) / total) * 100}%`,
                  background: cfgPm.color,
                  boxShadow: `0 0 12px ${cfgPm.color}66`,
                }}
              />
            </div>
          </div>
          <Link
            href="/settings"
            className="text-[11px] font-semibold underline-offset-2 hover:underline shrink-0"
            style={{ color: M.textMuted }}
          >
            Quitter l’atelier
          </Link>
        </div>

        <div
          ref={scrollRef}
          className={cn(
            "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 md:p-6 space-y-5",
            isInteractive && "relative z-[91]",
          )}
        >
          <TutorialPipelineRail
            segments={[...CLOSER_PIPELINE_SEGMENTS]}
            activeIndex={railActive}
            accentColor={cfgPm.color}
            roleLabel="closer"
            dataTutorialTarget="cl-pipeline-rail"
          />

          <div className="max-w-4xl mx-auto w-full min-w-0 flex flex-col md:flex-row gap-5 md:gap-6">
            <aside
              data-tutorial-target="cl-sidebar-mock"
              className="shrink-0 w-full md:w-48 rounded-2xl border p-4 flex flex-row md:flex-col gap-2"
              style={{ borderColor: M.borderSubtle, background: M.surface }}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider mb-1 hidden md:block" style={{ color: M.textMuted }}>
                Menu
              </div>
              <span
                className="rounded-xl px-3 py-2.5 text-[12px] font-semibold border text-center md:text-left"
                style={{ background: M.accBg, borderColor: M.accDim, color: M.acc }}
              >
                Leads
              </span>
              <Link
                href={step >= closerStepIndex("agenda") ? "/member/agenda" : "#"}
                data-tutorial-target="cl-agenda-link"
                onClick={(e) => {
                  if (step < closerStepIndex("agenda")) e.preventDefault();
                }}
                className="rounded-xl px-3 py-2.5 text-[12px] font-semibold border text-center"
                style={{
                  borderColor: currentId === "agenda" ? M.acc : M.borderSubtle,
                  color: currentId === "agenda" ? M.acc : M.textSecondary,
                  background: currentId === "agenda" ? M.accBg : "transparent",
                  boxShadow: currentId === "agenda" ? `0 0 0 2px ${M.acc}66` : undefined,
                  cursor: step >= closerStepIndex("agenda") ? "pointer" : "default",
                }}
              >
                Agenda & RDV
              </Link>
            </aside>

            <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
              <div className="w-full min-w-0 self-stretch" data-tutorial-spotlight-expand="">
                <div
                  data-tutorial-target="cl-nav-tabs"
                  className="w-full min-w-0 rounded-2xl border p-2 flex flex-wrap gap-2"
                  style={{ background: M.elevated, borderColor: M.borderSubtle }}
                >
                <button
                  type="button"
                  data-tutorial-target="cl-tab-pm"
                  onClick={() => setPhase("pm")}
                  className="px-3 py-2.5 rounded-xl text-[12px] font-semibold min-h-[44px] border inline-flex items-center gap-1.5 transition-all duration-300"
                  style={{
                    background: phase === "pm" ? `${cfgPm.color}18` : "transparent",
                    color: phase === "pm" ? cfgPm.color : M.textSecondary,
                    borderColor: phase === "pm" ? `${cfgPm.color}55` : "transparent",
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: cfgPm.color }} />
                  {FILTRE_LABELS.prometteur}
                </button>
                <button
                  type="button"
                  data-tutorial-target="cl-tab-attente"
                  onClick={() => setPhase("attente")}
                  className="px-3 py-2.5 rounded-xl text-[12px] font-semibold min-h-[44px] border inline-flex items-center gap-1.5 transition-all duration-300"
                  style={{
                    background: phase === "attente" ? `${attenteColor}18` : "transparent",
                    color: phase === "attente" ? attenteColor : M.textSecondary,
                    borderColor: phase === "attente" ? `${attenteColor}55` : "transparent",
                    boxShadow: currentId === "tab-attente" ? `0 0 0 2px ${attenteColor}88` : undefined,
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: attenteColor }} />
                  {FILTRE_LABELS.attente_closing}
                </button>
                <button
                  type="button"
                  data-tutorial-target="cl-tab-rdv"
                  onClick={() => setPhase("rdv")}
                  className="px-3 py-2.5 rounded-xl text-[12px] font-semibold min-h-[44px] border inline-flex items-center gap-1.5 transition-all duration-300"
                  style={{
                    background: phase === "rdv" ? `${cfgRdv.color}18` : "transparent",
                    color: phase === "rdv" ? cfgRdv.color : M.textSecondary,
                    borderColor: phase === "rdv" ? `${cfgRdv.color}55` : "transparent",
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: cfgRdv.color }} />
                  {cfgRdv.label}
                </button>
                <button
                  type="button"
                  data-tutorial-target="cl-tab-kol"
                  onClick={() => setPhase("kol")}
                  className="px-3 py-2.5 rounded-xl text-[12px] font-semibold min-h-[44px] border inline-flex items-center gap-1.5 transition-all duration-300"
                  style={{
                    background: phase === "kol" ? `${cfgKol.color}18` : "transparent",
                    color: phase === "kol" ? cfgKol.color : M.textSecondary,
                    borderColor: phase === "kol" ? `${cfgKol.color}55` : "transparent",
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: cfgKol.color }} />
                  {cfgKol.label}
                </button>
                </div>
              </div>

              {phase === "pm" && (
                <div data-tutorial-target="cl-table-pm" className="rounded-2xl border overflow-hidden" style={{ borderColor: M.borderSubtle }}>
                  <div className="px-4 py-2.5 text-[10px] font-bold uppercase border-b" style={{ borderColor: M.borderSubtle, color: M.textMuted }}>
                    {FILTRE_LABELS.prometteur} — démo
                  </div>
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr style={{ color: M.textMuted, background: M.elevated }}>
                        <th className="px-4 py-2.5 font-semibold">Entreprise</th>
                        <th className="px-4 py-2.5 font-semibold hidden sm:table-cell">Secteur</th>
                        <th className="px-4 py-2.5 font-semibold hidden md:table-cell">Closer</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody style={{ color: M.textPrimary }}>
                      <tr className="border-t" style={{ borderColor: M.borderSubtle }}>
                        <td className="px-4 py-3">{MOCK_HELIOS.name}</td>
                        <td className="px-4 py-3 hidden sm:table-cell">{MOCK_HELIOS.sector}</td>
                        <td className="px-4 py-3 hidden md:table-cell text-[12px]" style={{ color: M.textSecondary }}>
                          {MOCK_HELIOS.assignee}
                        </td>
                        <td className="px-4 py-3 text-right text-[11px] opacity-50">—</td>
                      </tr>
                      {!novaClaimed ? (
                        <tr
                          data-tutorial-target="cl-row-pool"
                          className="border-t cursor-pointer transition-all duration-300 hover:brightness-110"
                          style={{
                            borderColor: M.borderSubtle,
                            background: currentId === "open-pool" ? `${M.acc}10` : undefined,
                          }}
                          onClick={handleRowPoolClick}
                        >
                          <td className="px-4 py-3 font-medium">{MOCK_NOVA.name}</td>
                          <td className="px-4 py-3 hidden sm:table-cell">{MOCK_NOVA.sector}</td>
                          <td className="px-4 py-3 hidden md:table-cell text-[12px] italic" style={{ color: M.textMuted }}>
                            Pool libre
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              data-tutorial-target="cl-claim-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleClaim();
                              }}
                              className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border"
                              style={{
                                borderColor: cfgPm.color,
                                color: cfgPm.color,
                                background: `${cfgPm.color}12`,
                                boxShadow: currentId === "claim" ? `0 0 0 2px ${cfgPm.color}` : undefined,
                              }}
                            >
                              Prendre en charge
                            </button>
                          </td>
                        </tr>
                      ) : (
                        <tr
                          data-tutorial-target="cl-row-assigned"
                          className="border-t align-top"
                          style={{ borderColor: M.borderSubtle, background: `${cfgPm.color}0d` }}
                        >
                          <td className="px-4 py-3 font-medium">{MOCK_NOVA.name}</td>
                          <td className="px-4 py-3 hidden sm:table-cell">{MOCK_NOVA.sector}</td>
                          <td className="px-4 py-3 hidden md:table-cell text-[12px] font-semibold" style={{ color: cfgPm.color }}>
                            Vous
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex flex-col items-end gap-2" data-tutorial-target="cl-crm-zone">
                              {crmPending ? (
                                <span
                                  data-tutorial-target="cl-crm-badge"
                                  className="inline-flex rounded-lg px-2 py-1 text-[10px] font-bold uppercase border"
                                  style={{
                                    borderColor: "#b45309",
                                    background: "rgba(245,158,11,0.15)",
                                    color: "#fbbf24",
                                    boxShadow: currentId === "crm-pending" ? `0 0 0 2px #fbbf2488` : undefined,
                                  }}
                                >
                                  En attente validation admin
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  data-tutorial-target="cl-btn-crm-request"
                                  onClick={handleCrmRequest}
                                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border whitespace-nowrap"
                                  style={{
                                    borderColor: "#1D9E75",
                                    color: "#6ee7b7",
                                    background: "rgba(29,158,117,0.12)",
                                    boxShadow: currentId === "crm-request" ? `0 0 0 2px #34d399` : undefined,
                                  }}
                                >
                                  Demander l’envoi CRM
                                </button>
                              )}
                              <button
                                type="button"
                                data-tutorial-target="cl-btn-delegate"
                                className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border"
                                style={{
                                  borderColor: `${attenteColor}55`,
                                  color: attenteColor,
                                  background: `${attenteColor}12`,
                                  boxShadow: currentId === "delegation" ? `0 0 0 2px ${attenteColor}88` : undefined,
                                }}
                              >
                                Déléguer
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {phase === "attente" && (
                <div className="rounded-2xl border overflow-hidden" style={{ borderColor: M.borderSubtle }}>
                  <div className="px-4 py-2.5 text-[10px] font-bold uppercase border-b" style={{ borderColor: M.borderSubtle, color: M.textMuted }}>
                    Attente closing — démo
                  </div>
                  <div className="px-4 py-4 text-[13px]" style={{ color: M.textSecondary }}>
                    <div className="font-semibold" style={{ color: M.textPrimary }}>
                      {MOCK_ATTENTE.name}
                    </div>
                    <div className="text-[12px] mt-1">{MOCK_ATTENTE.sector}</div>
                    <div className="text-[11px] mt-0.5 italic" style={{ color: M.textMuted }}>{MOCK_ATTENTE.notes}</div>
                    <div className="mt-3">
                      <button
                        type="button"
                        className="rounded-lg px-3 py-2 text-[11px] font-semibold border"
                        style={{ borderColor: `${attenteColor}55`, color: attenteColor, background: `${attenteColor}10` }}
                      >
                        Prendre en charge
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {phase === "rdv" && (
                <div data-tutorial-target="cl-rdv-zone" className="rounded-2xl border overflow-hidden" style={{ borderColor: M.borderSubtle }}>
                  <div className="px-4 py-2.5 text-[10px] font-bold uppercase border-b" style={{ borderColor: M.borderSubtle, color: M.textMuted }}>
                    {cfgRdv.label} — démo
                  </div>
                  <div className="px-4 py-4 text-[13px]" style={{ color: M.textSecondary }}>
                    <div className="font-semibold" style={{ color: M.textPrimary }}>
                      Zenith Co
                    </div>
                    <div className="text-[12px] mt-1">RDV : demain 10h00 · visio</div>
                  </div>
                </div>
              )}

              {phase === "kol" && (
                <div className="rounded-2xl border px-4 py-10 text-center text-[13px]" style={{ borderColor: M.borderSubtle, color: M.textMuted }}>
                  Aucune fiche disqualifiée en démo — en production, vos leads KOL s’affichent ici.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {detailOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto"
          style={{ background: "rgba(0,0,0,0.78)" }}
          role="dialog"
          aria-modal="true"
          onClick={() => (currentId === "close-detail" ? handleCloseDetail() : undefined)}
        >
          <div
            className="tutorial-modal-pop w-full max-w-lg rounded-2xl border p-5 md:p-6 flex flex-col gap-4 my-8 shadow-xl max-h-[min(90vh,700px)] overflow-y-auto"
            style={{
              background: M.surface,
              borderColor: M.borderSubtle,
              boxShadow:
                currentId === "detail" || currentId === "close-detail"
                  ? `0 0 0 2px ${cfgPm.color}55`
                  : undefined,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start gap-3">
              <h2 className="font-syne font-bold text-lg m-0 pr-2" style={{ color: M.textPrimary }}>
                {MOCK_NOVA.name}
              </h2>
              {currentId === "close-detail" ? (
                <button
                  type="button"
                  data-tutorial-target="cl-btn-close-detail"
                  onClick={handleCloseDetail}
                  className="shrink-0 rounded-lg p-1.5 text-lg leading-none opacity-80 hover:opacity-100"
                  style={{
                    color: M.textMuted,
                    boxShadow: currentId === "close-detail" ? `0 0 0 2px ${M.acc}88` : undefined,
                  }}
                  aria-label="Fermer"
                >
                  ×
                </button>
              ) : null}
            </div>

            <div
              data-tutorial-target="cl-detail-infos"
              className="flex flex-col gap-3 text-[13px] rounded-xl"
              style={{ boxShadow: currentId === "detail" ? `inset 0 0 0 2px ${cfgPm.color}44` : undefined }}
            >
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
                  Notes setter
                </dt>
                <dd className="whitespace-pre-wrap leading-relaxed m-0" style={{ color: M.textSecondary }}>
                  {MOCK_NOVA.notes}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
                  Urgence closing
                </dt>
                <dd className="m-0" style={{ color: cfgRdv.color }}>
                  {MOCK_NOVA.urgence}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
                  Email
                </dt>
                <dd className="m-0 break-all" style={{ color: M.textSecondary }}>
                  {MOCK_NOVA.email}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
                  Téléphone
                </dt>
                <dd className="m-0" style={{ color: M.textSecondary }}>
                  {MOCK_NOVA.phone}
                </dd>
              </div>
            </div>

            <div className="rounded-xl border p-4 flex flex-col gap-2" style={{ borderColor: M.borderSubtle, background: M.elevated }}>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: M.textMuted }}>
                  Scripts de vente
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[9px] font-semibold"
                  style={{ background: M.accBg, color: M.acc }}
                >
                  SaaS B2B
                </span>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: M.accDim, background: M.accBg + "80" }}>
                <p className="text-[10px] font-bold uppercase mb-1" style={{ color: M.acc }}>
                  Hook 1 — Douleur métier
                </p>
                <p className="text-[12px] leading-relaxed m-0 italic" style={{ color: M.textSecondary }}>
                  «&nbsp;{MOCK_NOVA.scriptHook}&nbsp;»
                </p>
              </div>
              <p className="text-[11px] m-0" style={{ color: M.textMuted }}>
                Même logique que pour les setters — hooks par secteur avant l’appel.
              </p>
            </div>
          </div>
        </div>
      )}

      {crmModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.82)" }}
          role="dialog"
          aria-modal="true"
        >
          <div
            data-tutorial-target="cl-crm-modal"
            className="tutorial-modal-pop w-full max-w-md rounded-2xl border p-5 md:p-6 flex flex-col gap-4 shadow-xl"
            style={{
              background: M.surface,
              borderColor: "#1D9E7588",
              boxShadow: `0 0 0 2px #1D9E7544, 0 24px 64px rgba(0,0,0,0.5)`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-syne font-bold text-base m-0" style={{ color: M.textPrimary }}>
              Demande d’envoi CrmNexus
            </h3>
            <p className="text-[12px] m-0 leading-relaxed" style={{ color: M.textSecondary }}>
              En production, cette étape résume la fiche et l’alignement avec le CRM. L’administrateur reçoit la demande,
              contrôle les champs, puis valide ou demande une révision.
            </p>
            <ul className="text-[11px] m-0 pl-4 space-y-1" style={{ color: M.textMuted }}>
              <li>Fiche : {MOCK_NOVA.name}</li>
              <li>Statut après envoi : en attente de validation</li>
            </ul>
            <button
              type="button"
              data-tutorial-target="cl-crm-confirm"
              onClick={handleCrmConfirm}
              className="rounded-xl px-4 py-3 text-[12px] font-semibold self-end"
              style={{
                background: "#1D9E75",
                color: "#0a1f16",
                boxShadow: currentId === "crm-modal" ? `0 0 0 3px #34d39999` : undefined,
              }}
            >
              Envoyer la demande
            </button>
          </div>
        </div>
      )}

      <div
        className="fixed bottom-0 left-0 right-0 z-[120] p-4 md:p-5 flex justify-center pointer-events-none"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        <div
          className="tutorial-coach-shell pointer-events-auto w-full max-w-lg rounded-2xl border shadow-2xl flex flex-col gap-3 p-4 md:p-5 backdrop-blur-sm"
          style={{
            background: `${M.surface}f2`,
            borderColor: cfgPm.color + "55",
            boxShadow: `0 -12px 48px rgba(0,0,0,0.5), 0 0 0 1px ${cfgPm.color}33`,
          }}
          role="dialog"
          aria-labelledby="cl-sandbox-step-title"
        >
          <div className="flex justify-between items-center gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider m-0" style={{ color: cfgPm.color }}>
              Étape {step + 1} / {total}
            </p>
            {isInteractive ? (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold animate-pulse-dot"
                style={{ background: cfgPm.color + "22", color: cfgPm.color }}
              >
                <span aria-hidden>▶</span> Action requise
              </span>
            ) : null}
          </div>
          <div key={step} className="tutorial-step-crossfade flex flex-col gap-3">
            <h2 id="cl-sandbox-step-title" className="font-syne font-bold text-base m-0 pr-2" style={{ color: M.textPrimary }}>
              {current?.title}
            </h2>
            <p className="text-[13px] leading-relaxed m-0 max-h-[30vh] overflow-y-auto" style={{ color: M.textSecondary }}>
              {current?.body}
            </p>
          </div>
          {interactiveHint ? (
            <p
              className="tutorial-step-crossfade text-[11px] m-0 font-semibold rounded-lg px-2.5 py-2"
              style={{
                color: cfgPm.color,
                background: `${cfgPm.color}12`,
                border: `1px solid ${cfgPm.color}44`,
              }}
            >
              {interactiveHint}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => router.push("/settings")}
              className="rounded-xl px-3 py-2 text-[12px] font-semibold border"
              style={{ borderColor: M.borderDefault, color: M.textMuted, background: M.elevated }}
            >
              Quitter
            </button>
            {!isInteractive ? (
              <button
                type="button"
                onClick={() => {
                  if (isLast) router.push("/member/leads");
                  else goNext();
                }}
                className="rounded-xl px-4 py-2 text-[12px] font-semibold"
                style={{ background: M.acc, color: M.onAcc }}
              >
                {nextLabel}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
