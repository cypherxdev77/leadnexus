"use client";

import { T } from "@/lib/theme";

interface StatBlockProps {
  label: string;
  value: React.ReactNode;
  sub?: string;
  accent?: string;
  mono?: boolean;
}

export default function StatBlock({ label, value, sub, accent, mono }: StatBlockProps) {
  return (
    <div
      className="flex-1 rounded-[10px] border font-syne"
      style={{
        background: T.bg2,
        padding: "16px 18px",
        borderColor: T.b1,
      }}
    >
      <div
        className="text-[10px] font-bold uppercase tracking-[0.1em] mb-2"
        style={{ color: T.t3 }}
      >
        {label}
      </div>
      <div
        className="text-[26px] font-extrabold tracking-tight"
        style={{
          color: accent ?? T.t1,
          letterSpacing: "-1.5px",
          fontFamily: mono ? "'DM Mono', monospace" : undefined,
        }}
      >
        {value}
      </div>
      {sub != null && (
        <div className="text-[11px] mt-1" style={{ color: T.t3 }}>
          {sub}
        </div>
      )}
    </div>
  );
}
