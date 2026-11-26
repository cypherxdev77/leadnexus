"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { M } from "@/lib/member-theme";
import { T } from "@/lib/theme";

/**
 * Bouton unifié — remplace Btn (admin) et MemberTemplateBtn (membre).
 *
 * `theme="admin"` → tokens T (palette BizLinkDark dorée)
 * `theme="member"` → tokens M (palette membre ambre)
 *
 * Usage member : <Button theme="member" variant="primary">Enregistrer</Button>
 * Usage admin  : <Button theme="admin"  variant="ghost">Annuler</Button>
 */

type ButtonVariant = "primary" | "ghost" | "danger" | "success" | "subtle" | "purple";
type ButtonSize = "sm" | "md" | "lg";
type ButtonTheme = "admin" | "member";

function resolveStyle(variant: ButtonVariant, size: ButtonSize, theme: ButtonTheme): React.CSSProperties {
  const radius = theme === "member" ? M.radius.xl : 8;
  const fontSize = size === "sm" ? 11 : size === "lg" ? 14 : 12.5;
  const padding = size === "sm" ? "4px 10px" : size === "lg" ? "10px 20px" : "7px 14px";

  const base: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radius,
    fontSize,
    fontWeight: 600,
    cursor: "pointer",
    transition: "opacity 0.15s, transform 0.15s, box-shadow 0.15s",
    letterSpacing: "0.02em",
    whiteSpace: "nowrap",
    padding,
    border: "1px solid transparent",
    position: "relative",
    overflow: "hidden",
  };

  if (theme === "member") {
    const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
      primary: {
        background: `linear-gradient(135deg, ${M.acc}, #f5c76e)`,
        borderColor: M.acc,
        color: M.onAcc,
        boxShadow: `0 2px 12px ${M.acc}33`,
      },
      ghost: {
        background: "transparent",
        borderColor: "transparent",
        color: M.textSecondary,
      },
      danger: {
        background: "#1a0808",
        borderColor: "#400a0a",
        color: "#E24B4A",
      },
      success: {
        background: "rgba(29,158,117,0.1)",
        borderColor: "#1D9E7544",
        color: "#1D9E75",
      },
      subtle: {
        background: M.elevated,
        borderColor: M.borderDefault,
        color: M.textSecondary,
      },
      purple: {
        background: "rgba(168,85,247,0.1)",
        borderColor: "#a855f744",
        color: "#c084fc",
      },
    };
    return { ...base, ...variantStyles[variant] };
  }

  // admin / T
  const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
    primary: {
      background: `linear-gradient(135deg, ${T.acc}, #deb97a)`,
      color: "#0a0a0a",
      boxShadow: `0 2px 10px ${T.acc}44`,
    },
    ghost: { background: "transparent", borderColor: T.b2, color: T.t2 },
    danger: { background: T.redBg, borderColor: `${T.red}55`, color: T.redText },
    success: { background: T.greenBg, borderColor: `${T.green}55`, color: T.greenText },
    subtle: { background: T.bg3, borderColor: T.b2, color: T.t2 },
    purple: { background: T.purpleBg, borderColor: `${T.purple}55`, color: T.purpleText },
  };
  return { ...base, ...variantStyles[variant] };
}

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  theme?: ButtonTheme;
  loading?: boolean;
  icon?: ReactNode;
  /** Permet de passer un className Tailwind supplémentaire (ex. "w-full justify-center") */
  className?: string;
}

export default function Button({
  children,
  variant = "ghost",
  size = "md",
  theme = "admin",
  loading = false,
  icon,
  style,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  const resolvedStyle = resolveStyle(variant, size, theme);
  return (
    <button
      type="button"
      className={`btn-ripple ${className}`}
      style={{
        ...resolvedStyle,
        ...style,
        opacity: disabled || loading ? 0.5 : 1,
      }}
      disabled={disabled || loading}
      onMouseEnter={(e) => {
        if (disabled || loading) return;
        const el = e.currentTarget;
        el.style.transform = "translateY(-1px)";
        el.style.opacity = "0.92";
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget;
        el.style.transform = "translateY(0)";
        el.style.opacity = disabled || loading ? "0.5" : "1";
      }}
      {...props}
    >
      {loading ? (
        <span className="animate-spin-slow inline-block w-3 h-3 rounded-full border-2 border-current border-t-transparent" />
      ) : icon}
      {children}
    </button>
  );
}
