"use client";

import { T } from "@/lib/theme";

/** Score 0–10 (backend) affiché en X/10 avec couleurs sémantiques */
export default function ScorePill({ score }: { score: number }) {
  const pct = score * 10; // 0-100 pour la logique couleur
  const color = pct >= 85 ? T.greenText : pct >= 70 ? T.orangeText : T.redText;
  const bg = pct >= 85 ? T.greenBg : pct >= 70 ? T.orangeBg : T.redBg;
  return (
    <span
      className="inline-flex items-center font-semibold text-[11px] tracking-wide"
      style={{
        padding: "2px 8px",
        borderRadius: 4,
        background: bg,
        color,
        letterSpacing: "0.02em",
        fontFamily: "'DM Mono', monospace",
      }}
    >
      {score.toFixed(1)}/10
    </span>
  );
}
