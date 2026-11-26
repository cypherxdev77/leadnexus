"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { M } from "@/lib/member-theme";
import { cn } from "@/lib/utils";
import { FILTRE_LABELS } from "@/lib/member-leads-local";
import {
  SANDBOX_STEPS,
  SETTER_PIPELINE_SEGMENTS,
  setterPipelineActiveIndex,
  setterStepIndex,
} from "@/lib/member-tutorial-sandbox-flow";
import TutorialSpotlightOverlay from "@/components/member/TutorialSpotlightOverlay";
import TutorialPipelineRail from "@/components/member/TutorialPipelineRail";

/** Commencer à « L’espace Leads (setter) » — affiché Étape 6 / N dans l’UI */
const SETTER_SANDBOX_INITIAL_STEP = setterStepIndex("workspace-intro");
const SETTER_SANDBOX_INITIAL_ENTER = SANDBOX_STEPS[SETTER_SANDBOX_INITIAL_STEP]?.enter;

/** Rail sans « Base → Non contacté » (étapes 1–5 non parcourues dans cet atelier). */
const SETTER_RAIL_SEGMENTS = SETTER_PIPELINE_SEGMENTS.slice(1);

const MOCK_OTHER = { name: "Atlas Logistique", sector: "Logistique", phone: "+33 1 23 45 67 89" };
const MOCK_LUMINA = {
  name: "Lumina Retail",
  sector: "Retail",
  phone: "+33 6 12 34 56 78",
  email: "contact@lumina.demo",
  email2: "b2b@lumina.demo",
  url: "https://lumina.demo",
  notes: "Prospect issu du salon Retail Week — intéressé par une démo Q2.",
};

const MOCK_SCRIPT = {
  hook: "Bonjour [prénom], je vous contacte car on accompagne des enseignes retail sur leur site : parcours mobile, pages clés et prise de contact en ligne — est-ce un sujet que vous regardez en ce moment ?",
  label: "Hook 1 — Site & conversion",
};

export default function SetterTutorialSandbox() {
  const router = useRouter();
  const tutorialRootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(SETTER_SANDBOX_INITIAL_STEP);
  const [mockTab, setMockTab] = useState<"base" | "nc">(SETTER_SANDBOX_INITIAL_ENTER?.mockTab ?? "base");
  const [detailOpen, setDetailOpen] = useState(SETTER_SANDBOX_INITIAL_ENTER?.detailOpen ?? false);
  const [classifyOpen, setClassifyOpen] = useState(SETTER_SANDBOX_INITIAL_ENTER?.classifyOpen ?? false);
  const [luminaClassed, setLuminaClassed] = useState(SETTER_SANDBOX_INITIAL_ENTER?.luminaClassed ?? false);
  const [luminaImported, setLuminaImported] = useState(SETTER_SANDBOX_INITIAL_ENTER?.luminaImported ?? false);

  const total = SANDBOX_STEPS.length;
  const current = SANDBOX_STEPS[step];
  const currentId = current?.id ?? "";
  const isInteractive = Boolean(current?.interactive);
  const isLast = step >= total - 1;

  useEffect(() => {
    const enter = SANDBOX_STEPS[step]?.enter;
    if (!enter) return;
    if (enter.mockTab) setMockTab(enter.mockTab);
    if (enter.detailOpen !== undefined) setDetailOpen(enter.detailOpen);
    if (enter.classifyOpen !== undefined) setClassifyOpen(enter.classifyOpen);
    if (enter.luminaClassed !== undefined) setLuminaClassed(enter.luminaClassed);
    if (enter.luminaImported !== undefined) setLuminaImported(enter.luminaImported);
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push("/settings");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const targetId = current?.target ?? "frame";
  const showSpotlight = !detailOpen && !classifyOpen;
  const workspaceIntroIdx = setterStepIndex("workspace-intro");
  const showWorkspace = step >= workspaceIntroIdx;
  const showResearch = step >= setterStepIndex("research-intro") && step < workspaceIntroIdx;
  const showIntroOnly = step < setterStepIndex("research-intro");

  const goNext = useCallback(() => {
    if (isInteractive || isLast) return;
    setStep((s) => s + 1);
  }, [isInteractive, isLast]);

  /** Simule le premier « Classer en Non contacté » depuis la base (lead déjà dans le pool). */
  const handleImport = () => {
    if (currentId !== "import-demo") return;
    setLuminaImported(true);
    setStep((s) => s + 1);
  };

  const handleRowBaseClick = () => {
    if (currentId !== "open-row") return;
    setDetailOpen(true);
    setStep(setterStepIndex("detail"));
  };

  const handleCloseDetail = () => {
    if (currentId !== "close-detail") return;
    setDetailOpen(false);
    setStep((s) => s + 1);
  };

  const handleClasserClick = () => {
    /* À l'étape « ouvrir la fiche », le bouton Classer doit aussi ouvrir le détail (comme un clic sur la ligne). */
    if (currentId === "open-row") {
      handleRowBaseClick();
      return;
    }
    if (currentId !== "classer") return;
    setClassifyOpen(true);
    setStep(setterStepIndex("modal-cat"));
  };

  const handleSaveNonContacte = () => {
    if (currentId !== "pick-nc") return;
    setClassifyOpen(false);
    setLuminaClassed(true);
    setMockTab("nc");
    setStep(setterStepIndex("tab-nc"));
  };

  const nextLabel = isLast ? "Aller à l’espace Leads réel →" : "Suivant";
  const railActive = Math.max(0, setterPipelineActiveIndex(step) - 1);

  const interactiveHint = (() => {
    if (currentId === "import-demo") return "▶ Cliquez sur « Classer en Non contacté ».";
    if (currentId === "open-row")
      return "▶ Cliquez sur la ligne « Lumina Retail » ou sur « Classer » pour ouvrir la fiche.";
    if (currentId === "close-detail") return "▶ Fermez la fiche avec ×.";
    if (currentId === "classer") return "▶ Cliquez sur « Classer » sur la ligne.";
    if (currentId === "pick-nc") return "▶ Cliquez sur « Enregistrer dans Non contacté ».";
    return null;
  })();

  return (
    <div ref={tutorialRootRef} className="flex flex-col gap-0 min-h-0 flex-1">
      <div
        className="relative z-[10] flex flex-col flex-1 min-h-0 rounded-2xl border overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
        style={{ borderColor: M.borderSubtle, background: M.base }}
        data-tutorial-target="frame"
      >
        {/* Overlay sombre absolu DANS le frame — pas de fixed, pas de mesure */}
        {showSpotlight && (
          <TutorialSpotlightOverlay targetId={targetId} scrollRootRef={scrollRef} rootRef={tutorialRootRef} />
        )}

        <div
          className="tutorial-immersion-bar shrink-0 relative z-[92] flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b"
          style={{
            borderColor: M.split,
            backgroundImage: `linear-gradient(110deg, ${M.acc}26 0%, ${M.surface} 38%, ${M.surface} 62%, ${M.acc}12 100%)`,
            backgroundSize: "220% 100%",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="inline-flex h-2 w-2 rounded-full shrink-0"
              style={{ background: M.acc, boxShadow: `0 0 12px ${M.acc}` }}
              aria-hidden
            />
            <span className="font-syne font-bold text-sm truncate" style={{ color: M.textPrimary }}>
              Atelier setter — pipeline complet
            </span>
          </div>
          <div className="flex flex-col items-end gap-1 min-w-[120px] flex-1 max-w-xs">
            <span className="text-[10px] font-semibold" style={{ color: M.textMuted }}>
              {step + 1} / {total}
            </span>
            <div
              className="h-1 w-full rounded-full overflow-hidden"
              style={{ background: M.borderDefault }}
            >
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${((step + 1) / total) * 100}%`,
                  background: M.acc,
                  boxShadow: `0 0 12px ${M.acc}66`,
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
            /* Au-dessus de l'overlay z-90 : sinon le contenu reste visuellement sous le voile et le z-92 du bouton est piégé dans le contexte du scroll */
            isInteractive && "relative z-[91]",
          )}
        >
          <TutorialPipelineRail
            segments={[...SETTER_RAIL_SEGMENTS]}
            activeIndex={railActive}
            accentColor={M.acc}
            roleLabel="setter"
          />

          {showIntroOnly ? (
            <div className="max-w-xl mx-auto rounded-2xl border px-6 py-10 text-center tutorial-modal-pop" style={{ borderColor: M.borderSubtle, background: M.surface }}>
              <p className="text-[13px] leading-relaxed m-0" style={{ color: M.textSecondary }}>
                Utilisez <strong style={{ color: M.textPrimary }}>Suivant</strong> pour parcourir l’introduction, puis la
                première action : classer un lead depuis la base centrale vers « Non contacté ».
              </p>
            </div>
          ) : null}

          {showResearch ? (
            <div
              data-tutorial-target="research-zone"
              className="max-w-xl mx-auto rounded-2xl border p-5 md:p-6 space-y-4 tutorial-modal-pop"
              style={{
                borderColor: `${M.acc}44`,
                background: `linear-gradient(165deg, ${M.elevated} 0%, ${M.surface} 100%)`,
                boxShadow: `0 16px 48px rgba(0,0,0,0.25), inset 0 1px 0 ${M.acc}22`,
              }}
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: M.acc }}>
                  Base centrale
                </span>
                <span className="rounded-full px-2 py-0.5 text-[9px] font-semibold" style={{ background: M.accBg, color: M.acc }}>
                  Pool partagé
                </span>
              </div>
              <label className="block text-left">
                <span className="text-[10px] font-bold uppercase block mb-1.5" style={{ color: M.textMuted }}>
                  Exemple (recherche / filtre fictif)
                </span>
                <input
                  readOnly
                  className="w-full rounded-xl border px-3 py-2.5 text-[13px] outline-none"
                  style={{
                    borderColor: M.borderSubtle,
                    background: M.base,
                    color: M.textPrimary,
                  }}
                  value="lumina retail site officiel"
                />
              </label>
              <div
                className="rounded-xl border p-4 text-left space-y-2"
                style={{ borderColor: M.borderSubtle, background: M.elevated }}
              >
                <p className="text-[12px] font-semibold m-0" style={{ color: M.textPrimary }}>
                  {MOCK_LUMINA.name}
                </p>
                <p className="text-[11px] m-0" style={{ color: M.textSecondary }}>
                  {MOCK_LUMINA.sector} · {MOCK_LUMINA.url}
                </p>
                <p className="text-[11px] m-0 italic" style={{ color: M.textMuted }}>
                  Déjà dans la base centrale — classez pour le suivre dans votre colonne « Non contacté ».
                </p>
              </div>
              <button
                type="button"
                data-tutorial-target="btn-import-demo"
                onClick={handleImport}
                className="w-full rounded-xl px-4 py-3 text-[13px] font-semibold transition-transform duration-300 hover:scale-[1.01] active:scale-[0.99]"
                style={{
                  background: M.acc,
                  color: M.onAcc,
                  boxShadow: currentId === "import-demo" ? `0 0 0 3px ${M.acc}99` : undefined,
                }}
              >
                Classer en Non contacté
              </button>
            </div>
          ) : null}

          {showWorkspace ? (
            <div className="max-w-4xl mx-auto w-full min-w-0 flex flex-col md:flex-row gap-5 md:gap-6">
              <aside
                data-tutorial-target="sidebar-mock"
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
                <span className="rounded-xl px-3 py-2.5 text-[12px] opacity-50 text-center md:text-left" style={{ color: M.textMuted }}>
                  Paramètres
                </span>
              </aside>

              <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
                <div className="w-full min-w-0 self-stretch" data-tutorial-spotlight-expand="">
                  <div
                    data-tutorial-target="nav-tabs"
                    className="w-full min-w-0 rounded-2xl border p-2 flex flex-wrap gap-2"
                    style={{ background: M.elevated, borderColor: M.borderSubtle }}
                  >
                  <button
                    type="button"
                    data-tutorial-target="tab-base"
                    onClick={() => setMockTab("base")}
                    className="px-3 py-2.5 rounded-xl text-[12px] font-semibold min-h-[44px] border transition-all duration-300"
                    style={{
                      background: mockTab === "base" ? M.accBg : "transparent",
                      color: mockTab === "base" ? M.acc : M.textSecondary,
                      borderColor: mockTab === "base" ? M.accDim : "transparent",
                    }}
                  >
                    Base centrale
                  </button>
                  <button
                    type="button"
                    data-tutorial-target="tab-nc"
                    onClick={() => setMockTab("nc")}
                    className="px-3 py-2.5 rounded-xl text-[12px] font-semibold min-h-[44px] border transition-all duration-300"
                    style={{
                      background: mockTab === "nc" ? `${M.filtre.non_contacte}14` : "transparent",
                      color: mockTab === "nc" ? M.filtre.non_contacte : M.textSecondary,
                      borderColor: mockTab === "nc" ? `${M.filtre.non_contacte}55` : "transparent",
                    }}
                  >
                    {FILTRE_LABELS.non_contacte}
                  </button>
                  <span
                    className="px-3 py-2.5 rounded-xl text-[12px] font-semibold min-h-[44px] opacity-45 inline-flex items-center"
                    style={{ color: M.textSecondary }}
                  >
                    {FILTRE_LABELS.prometteur}
                  </span>
                  </div>
                </div>

                {mockTab === "base" && (
                  <div data-tutorial-target="table-zone" className="rounded-2xl border overflow-hidden" style={{ borderColor: M.borderSubtle }}>
                    <div className="px-4 py-2.5 text-[10px] font-bold uppercase border-b" style={{ borderColor: M.borderSubtle, color: M.textMuted }}>
                      Base centrale — démo
                    </div>
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr style={{ color: M.textMuted, background: M.elevated }}>
                          <th className="px-4 py-2.5 font-semibold">Entreprise</th>
                          <th className="px-4 py-2.5 font-semibold hidden sm:table-cell">Secteur</th>
                          <th className="px-4 py-2.5 font-semibold hidden md:table-cell">Téléphone</th>
                          <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody style={{ color: M.textPrimary }}>
                        <tr className="border-t" style={{ borderColor: M.borderSubtle }}>
                          <td className="px-4 py-3">{MOCK_OTHER.name}</td>
                          <td className="px-4 py-3 hidden sm:table-cell">{MOCK_OTHER.sector}</td>
                          <td className="px-4 py-3 hidden md:table-cell">{MOCK_OTHER.phone}</td>
                          <td className="px-4 py-3 text-right text-[11px] opacity-50">—</td>
                        </tr>
                        {luminaImported && !luminaClassed ? (
                          <tr
                            data-tutorial-target="row-base"
                            className="border-t cursor-pointer transition-all duration-300 hover:brightness-110"
                            style={{
                              borderColor: M.borderSubtle,
                              background: currentId === "open-row" ? `${M.acc}12` : undefined,
                            }}
                            onClick={handleRowBaseClick}
                          >
                            <td className="px-4 py-3 font-medium">{MOCK_LUMINA.name}</td>
                            <td className="px-4 py-3 hidden sm:table-cell">{MOCK_LUMINA.sector}</td>
                            <td className="px-4 py-3 hidden md:table-cell">{MOCK_LUMINA.phone}</td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                data-tutorial-target="btn-classer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleClasserClick();
                                }}
                                className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border"
                                style={{
                                  borderColor: M.accDim,
                                  color: M.acc,
                                  background: M.accBg,
                                  boxShadow: currentId === "classer" ? `0 0 0 2px ${M.acc}` : undefined,
                                }}
                              >
                                Classer
                              </button>
                            </td>
                          </tr>
                        ) : null}
                        {luminaImported && luminaClassed ? (
                          <tr className="border-t" style={{ borderColor: M.borderSubtle }}>
                            <td colSpan={4} className="px-4 py-3 text-center text-[12px] italic" style={{ color: M.textMuted }}>
                              Lumina Retail est dans votre classement — onglet Non contacté.
                            </td>
                          </tr>
                        ) : null}
                        {!luminaImported ? (
                          <tr className="border-t" style={{ borderColor: M.borderSubtle }}>
                            <td colSpan={4} className="px-4 py-6 text-center text-[12px]" style={{ color: M.textMuted }}>
                              Importez le prospect de démo depuis l’étape recherche pour voir une deuxième ligne ici.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                )}

                {mockTab === "nc" && luminaClassed && (
                  <div className="rounded-2xl border overflow-hidden" style={{ borderColor: M.borderSubtle }}>
                    <div className="px-4 py-2.5 text-[10px] font-bold uppercase border-b" style={{ borderColor: M.borderSubtle, color: M.textMuted }}>
                      {FILTRE_LABELS.non_contacte} — votre classement
                    </div>
                    <div
                      data-tutorial-target="row-classement"
                      className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-4 border-b"
                      style={{ borderColor: M.borderSubtle }}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold" style={{ color: M.textPrimary }}>
                          {MOCK_LUMINA.name}
                        </div>
                        <div className="text-[12px] mt-0.5" style={{ color: M.textSecondary }}>
                          {MOCK_LUMINA.sector} · {MOCK_LUMINA.phone}
                        </div>
                      </div>
                      <div data-tutorial-target="action-row" className="flex flex-wrap gap-2 justify-end items-center">
                        <button
                          type="button"
                          className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border"
                          style={{ borderColor: M.borderDefault, color: M.textSecondary }}
                        >
                          Voir
                        </button>
                        <button
                          type="button"
                          className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border"
                          style={{ borderColor: M.borderDefault, color: M.textSecondary }}
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border"
                          style={{ borderColor: M.accDim, color: M.acc }}
                        >
                          Déplacer
                        </button>
                        <button
                          type="button"
                          data-tutorial-target="btn-remise-base"
                          className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-shadow"
                          style={{
                            borderColor: currentId === "remise-base" ? "#b91c1c88" : "#b91c1c44",
                            color: "#E24B4A",
                            background: "#200a0a",
                            boxShadow: currentId === "remise-base" ? `0 0 0 2px #E24B4A66` : undefined,
                          }}
                        >
                          Remettre en base
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {mockTab === "nc" && !luminaClassed ? (
                  <p className="text-[13px] text-center py-10 rounded-2xl border" style={{ color: M.textMuted, borderColor: M.borderSubtle }}>
                    Classez Lumina depuis la base centrale pour afficher votre ligne ici.
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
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
            data-tutorial-target="detail-modal"
            className="tutorial-modal-pop w-full max-w-lg rounded-2xl border p-5 md:p-6 flex flex-col gap-4 my-8 shadow-xl max-h-[min(90vh,680px)] overflow-y-auto"
            style={{
              background: M.surface,
              borderColor: M.borderSubtle,
              boxShadow:
                currentId === "detail" || currentId === "close-detail" || currentId === "scripts"
                  ? `0 0 0 2px ${M.acc}55, 0 24px 64px rgba(0,0,0,0.55)`
                  : undefined,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start gap-3">
              <h2 className="font-syne font-bold text-lg m-0 pr-2" style={{ color: M.textPrimary }}>
                {MOCK_LUMINA.name}
              </h2>
              {currentId === "close-detail" ? (
                <button
                  type="button"
                  data-tutorial-target="btn-close-detail"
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
              data-tutorial-target="detail-infos"
              className="flex flex-col gap-3 text-[13px] rounded-xl transition-shadow duration-300"
              style={{
                boxShadow: currentId === "detail" ? `inset 0 0 0 2px ${M.acc}44` : undefined,
              }}
            >
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
                  Notes complémentaires
                </dt>
                <dd className="whitespace-pre-wrap leading-relaxed m-0" style={{ color: M.textSecondary }}>
                  {MOCK_LUMINA.notes}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
                  Site web
                </dt>
                <dd className="m-0">
                  <span className="break-all hover:underline" style={{ color: M.acc }}>
                    {MOCK_LUMINA.url}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
                  Emails
                </dt>
                <dd className="m-0 space-y-1" style={{ color: M.textSecondary }}>
                  <div>
                    <span className="text-[10px] mr-1 opacity-70">Principal</span>
                    <span className="break-all">{MOCK_LUMINA.email}</span>
                  </div>
                  <div>
                    <span className="text-[10px] mr-1 opacity-70">Secondaire</span>
                    <span className="break-all">{MOCK_LUMINA.email2}</span>
                  </div>
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
                  Téléphone(s)
                </dt>
                <dd className="m-0" style={{ color: M.textSecondary }}>
                  {MOCK_LUMINA.phone}
                </dd>
              </div>
            </div>

            <div
              data-tutorial-target="btn-scripts"
              className="rounded-xl border p-4 flex flex-col gap-2"
              style={{
                borderColor: currentId === "scripts" ? `${M.acc}66` : M.borderSubtle,
                background: M.elevated,
                boxShadow: currentId === "scripts" ? `0 0 0 2px ${M.acc}44` : undefined,
              }}
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: M.textMuted }}>
                  Scripts de vente
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[9px] font-semibold"
                  style={{ background: M.accBg, color: M.acc }}
                >
                  Retail
                </span>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: M.accDim, background: M.accBg + "80" }}>
                <p className="text-[10px] font-bold uppercase mb-1" style={{ color: M.acc }}>
                  {MOCK_SCRIPT.label}
                </p>
                <p className="text-[12px] leading-relaxed m-0 italic" style={{ color: M.textSecondary }}>
                  «&nbsp;{MOCK_SCRIPT.hook}&nbsp;»
                </p>
              </div>
              <p className="text-[11px] m-0" style={{ color: M.textMuted }}>
                4 hooks par secteur (setter / closer) — l’admin suit les usages.
              </p>
            </div>
          </div>
        </div>
      )}

      {classifyOpen && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.8)" }}
          role="dialog"
          aria-modal="true"
        >
          <div
            data-tutorial-target="modal-classify"
            className="tutorial-modal-pop w-full max-w-md rounded-2xl border p-5 md:p-6 flex flex-col gap-4 shadow-xl"
            style={{
              background: M.elevated,
              borderColor: M.borderSubtle,
              boxShadow:
                currentId === "modal-cat" || currentId === "pick-nc"
                  ? `0 0 0 2px ${M.acc}66`
                  : undefined,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-syne font-bold text-sm m-0" style={{ color: M.textPrimary }}>
              Classer « {MOCK_LUMINA.name} »
            </h3>
            <p className="text-[12px] m-0 leading-relaxed" style={{ color: M.textSecondary }}>
              Choisissez la colonne du classement personnel (simulation).
            </p>
            <label className="flex items-center gap-2 text-[13px] cursor-pointer" style={{ color: M.textPrimary }}>
              <input type="radio" name="cat" defaultChecked className="accent-[#EF9F27]" readOnly />
              {FILTRE_LABELS.non_contacte}
            </label>
            <button
              type="button"
              data-tutorial-target="pick-non-contacte"
              onClick={handleSaveNonContacte}
              className="rounded-xl px-4 py-3 text-[12px] font-semibold self-end"
              style={{
                background: M.acc,
                color: M.onAcc,
                boxShadow: currentId === "pick-nc" ? `0 0 0 3px ${M.acc}99` : undefined,
              }}
            >
              Enregistrer dans Non contacté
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
            borderColor: M.acc + "55",
            boxShadow: `0 -12px 48px rgba(0,0,0,0.5), 0 0 0 1px ${M.acc}33`,
          }}
          role="dialog"
          aria-labelledby="sandbox-step-title"
        >
          <div className="flex justify-between items-center gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider m-0" style={{ color: M.acc }}>
              Étape {step + 1} / {total}
            </p>
            {isInteractive ? (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold animate-pulse-dot"
                style={{ background: M.acc + "22", color: M.acc }}
              >
                <span aria-hidden>▶</span> Action requise
              </span>
            ) : null}
          </div>
          <div key={step} className="tutorial-step-crossfade flex flex-col gap-3">
            <h2 id="sandbox-step-title" className="font-syne font-bold text-base m-0 pr-2" style={{ color: M.textPrimary }}>
              {current?.title}
            </h2>
            <p className="text-[13px] leading-relaxed m-0 max-h-[30vh] overflow-y-auto" style={{ color: M.textSecondary }}>
              {current?.body}
            </p>
          </div>
          {interactiveHint ? (
            <p
              className="tutorial-step-crossfade text-[11px] m-0 font-semibold rounded-lg px-2.5 py-2"
              style={{ color: M.acc, background: M.accBg, border: `1px solid ${M.accDim}` }}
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
