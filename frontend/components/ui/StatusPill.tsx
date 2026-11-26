"use client";

import { statusToLabel, STATUS_PILL_STYLES, T } from "@/lib/theme";

export default function StatusPill({ status }: { status: string }) {
  const label = statusToLabel(status);
  const s = STATUS_PILL_STYLES[label] ?? { c: T.t2, bg: T.bg3 };
  return (
    <span
      className="inline-block whitespace-nowrap font-semibold text-[10.5px] tracking-wide"
      style={{
        padding: "2px 8px",
        borderRadius: 4,
        color: s.c,
        background: s.bg,
        letterSpacing: "0.03em",
      }}
    >
      {label}
    </span>
  );
}
