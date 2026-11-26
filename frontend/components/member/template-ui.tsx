"use client";

import type { PipelineStatusCode } from "@/lib/member-pipeline-config";
import { BASE_CENTRALE_POOL_STATUS_DISPLAY, PIPELINE_STATUS_CONFIG } from "@/lib/member-pipeline-config";
import { M } from "@/lib/member-theme";

/**
 * @param treatNcAsPoolAvailable — si vrai et statut `nc` : affiche « Disponible » (lead encore dans la base centrale, sans fiche classement).
 */
export function MemberStatusBadge({
  status,
  treatNcAsPoolAvailable,
}: {
  status: PipelineStatusCode | string;
  treatNcAsPoolAvailable?: boolean;
}) {
  const cfg =
    treatNcAsPoolAvailable && status === "nc"
      ? BASE_CENTRALE_POOL_STATUS_DISPLAY
      : PIPELINE_STATUS_CONFIG[status as PipelineStatusCode];
  if (!cfg) {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          padding: "3px 9px",
          borderRadius: 12,
          fontSize: 11,
          fontWeight: 500,
          color: M.textMuted,
          background: M.surface,
          border: `1px solid ${M.borderSubtle}`,
        }}
      >
        {status}
      </span>
    );
  }
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "3px 9px",
        borderRadius: 12,
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.01em",
        color: cfg.color,
        background: cfg.bg,
        border: `1px solid ${cfg.border}`,
        whiteSpace: "nowrap",
      }}
    >
      {cfg.label}
    </span>
  );
}

export function MemberScoreDots({ value, max = 5, size = 8 }: { value: number; max?: number; size?: number }) {
  return (
    <span style={{ display: "inline-flex", gap: 3, alignItems: "center" }}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            background: i < value ? M.acc : "#2a2926",
            border: i < value ? "none" : `1px solid ${M.borderDefault}`,
            flexShrink: 0,
            transition: "background .15s",
          }}
        />
      ))}
    </span>
  );
}

export function MemberTemplateBtn({
  variant = "default",
  size = "md",
  className = "",
  style,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "ghost" | "danger";
  size?: "sm" | "md";
}) {
  const base: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    borderRadius: 10,
    border: `1px solid ${M.borderDefault}`,
    background: "transparent",
    color: M.textPrimary,
    fontFamily: "inherit",
    cursor: "pointer",
    transition: "all .15s",
    whiteSpace: "nowrap",
    fontSize: size === "sm" ? 11 : 12,
    padding: size === "sm" ? "5px 10px" : "7px 14px",
  };
  const variants: Record<string, React.CSSProperties> = {
    default: {},
    primary: {
      background: M.acc,
      border: `1px solid ${M.acc}`,
      color: "#1a1200",
      fontWeight: 600,
    },
    ghost: { border: "1px solid transparent" },
    danger: {
      border: "1px solid #400a0a",
      color: "#E24B4A",
      background: "#200a0a",
    },
  };
  return (
    <button type="button" className={className} style={{ ...base, ...variants[variant], ...style }} {...props}>
      {children}
    </button>
  );
}

export function MemberSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 10,
        fontWeight: 600,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        color: M.textMuted,
        marginBottom: 10,
      }}
    >
      {children}
    </div>
  );
}

export function MemberTemplateAvatar({ initials, size = 28 }: { initials: string; size?: number }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: M.accBg,
        border: `1px solid ${M.accDim}`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.38,
        fontWeight: 600,
        color: M.acc,
        flexShrink: 0,
        letterSpacing: "0.02em",
      }}
    >
      {initials}
    </span>
  );
}
