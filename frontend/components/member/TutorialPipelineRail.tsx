"use client";

import { M } from "@/lib/member-theme";

export type PipelineSegment = {
  id: string;
  label: string;
  hint?: string;
};

type Props = {
  segments: PipelineSegment[];
  /** Index du segment mis en avant (0-based) */
  activeIndex: number;
  accentColor?: string;
  roleLabel: "setter" | "closer";
  /** Attribut data-tutorial-target pour le spotlight (ex. cl-pipeline-rail) */
  dataTutorialTarget?: string;
};

/**
 * Bandeau de parcours A→B pour les ateliers tutoriels (motion-friendly, lisible mobile).
 */
export default function TutorialPipelineRail({
  segments,
  activeIndex,
  accentColor = M.acc,
  roleLabel,
  dataTutorialTarget = "pipeline-rail",
}: Props) {
  return (
    <div
      data-tutorial-target={dataTutorialTarget}
      className="w-full rounded-2xl border px-3 py-3 md:px-4 md:py-3.5 tutorial-step-crossfade"
      style={{
        borderColor: `${accentColor}33`,
        background: `linear-gradient(135deg, ${M.elevated} 0%, ${M.surface} 55%, ${accentColor}08 100%)`,
        boxShadow: `0 8px 32px rgba(0,0,0,0.2), inset 0 1px 0 ${accentColor}18`,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <p className="text-[9px] font-bold uppercase tracking-[0.14em] m-0" style={{ color: accentColor }}>
          Parcours {roleLabel === "setter" ? "setter" : "closer"}
        </p>
        <span className="text-[9px] font-medium m-0" style={{ color: M.textMuted }}>
          A → B
        </span>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-stretch gap-2 sm:gap-0">
        {segments.map((seg, i) => {
          const done = i < activeIndex;
          const active = i === activeIndex;
          return (
            <div key={seg.id} className="flex sm:flex-1 min-w-0 items-center gap-0">
              <div
                className="flex-1 min-w-0 rounded-xl px-2.5 py-2 md:py-2.5 transition-all duration-500 ease-out"
                style={{
                  background: active
                    ? `${accentColor}22`
                    : done
                      ? `${accentColor}0d`
                      : "transparent",
                  border: `1px solid ${
                    active ? `${accentColor}55` : done ? `${accentColor}28` : M.borderSubtle
                  }`,
                  boxShadow: active ? `0 0 20px ${accentColor}22` : undefined,
                }}
              >
                <p
                  className="text-[11px] md:text-[12px] font-semibold m-0 leading-snug"
                  style={{ color: active ? M.textPrimary : done ? M.textSecondary : M.textMuted }}
                >
                  {seg.label}
                </p>
                {seg.hint ? (
                  <p className="text-[9px] md:text-[10px] m-0 mt-0.5 leading-snug" style={{ color: M.textMuted }}>
                    {seg.hint}
                  </p>
                ) : null}
              </div>
              {i < segments.length - 1 ? (
                <div
                  className="hidden sm:flex shrink-0 w-4 items-center justify-center"
                  aria-hidden
                >
                  <span
                    className="block h-px w-full transition-colors duration-500"
                    style={{
                      background: i < activeIndex ? accentColor : M.borderDefault,
                      opacity: i < activeIndex ? 0.85 : 0.35,
                    }}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
