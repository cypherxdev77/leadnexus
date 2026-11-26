"use client";

import { M } from "@/lib/member-theme";

/**
 * Squelette de chargement — animation pulse (globals.css animate-skeleton).
 * Remplace les textes "Chargement…" partout dans l'UI membre.
 */

interface SkeletonLineProps {
  width?: string;
  height?: string;
}

function SkeletonLine({ width = "100%", height = "14px" }: SkeletonLineProps) {
  return (
    <div
      className="skeleton-shimmer rounded-[5px]"
      style={{ width, height, background: "#232220" }}
    />
  );
}

interface SkeletonProps {
  lines?: number;
  /** Largeurs optionnelles par ligne. Boucle si plus de lignes que de largeurs. */
  widths?: string[];
  gap?: number;
  height?: string;
}

export function Skeleton({ lines = 3, widths, gap = 10, height = "14px" }: SkeletonProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap }}>
      {Array.from({ length: lines }, (_, i) => (
        <SkeletonLine
          key={i}
          height={height}
          width={widths ? (widths[i % widths.length] ?? "100%") : i === lines - 1 ? "65%" : "100%"}
        />
      ))}
    </div>
  );
}

interface SkeletonCardProps {
  rows?: number;
}

/** Cartes stat skeleton (ex. MemberDashboard) */
export function SkeletonCard({ rows = 2 }: SkeletonCardProps) {
  return (
    <div
      className="skeleton-shimmer rounded-[10px] border p-4 flex flex-col gap-3"
      style={{ background: M.surface, borderColor: M.borderSubtle, minHeight: 80 }}
    >
      <SkeletonLine width="40%" height="10px" />
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonLine key={i} width={i === 0 ? "60%" : "80%"} height="18px" />
      ))}
    </div>
  );
}

interface SkeletonTableProps {
  rows?: number;
  cols?: number;
}

/** Tableau skeleton */
export function SkeletonTable({ rows = 5, cols = 4 }: SkeletonTableProps) {
  return (
    <div className="flex flex-col gap-2">
      {/* header */}
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {Array.from({ length: cols }, (_, c) => (
          <SkeletonLine key={c} height="10px" width="70%" />
        ))}
      </div>
      {/* rows */}
      {Array.from({ length: rows }, (_, r) => (
        <div
          key={r}
          className="grid gap-3 py-2"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            borderTop: `1px solid ${M.borderSubtle}`,
            opacity: 1 - r * 0.12,
          }}
        >
          {Array.from({ length: cols }, (_, c) => (
            <SkeletonLine key={c} height="14px" width={c === 0 ? "85%" : c === cols - 1 ? "50%" : "70%"} />
          ))}
        </div>
      ))}
    </div>
  );
}
