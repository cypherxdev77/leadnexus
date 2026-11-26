"use client";

import { T } from "@/lib/theme";
import type { ButtonHTMLAttributes, ReactNode } from "react";

const variants: Record<string, { bg: string; color: string; border: string }> = {
  primary: { bg: T.acc, color: "#0a0a0a", border: "none" },
  ghost: { bg: "transparent", color: T.t2, border: `1px solid ${T.b2}` },
  danger: { bg: T.redBg, color: T.redText, border: `1px solid ${T.red}55` },
  success: { bg: T.greenBg, color: T.greenText, border: `1px solid ${T.green}55` },
  subtle: { bg: T.bg3, color: T.t2, border: `1px solid ${T.b2}` },
};

interface BtnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  children?: ReactNode;
  variant?: keyof typeof variants;
  icon?: ReactNode;
  small?: boolean;
}

export default function Btn({ children, variant = "ghost", icon, small, style, ...props }: BtnProps) {
  const v = variants[variant] ?? variants.ghost;
  return (
    <button
      type="button"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: small ? "4px 10px" : "7px 14px",
        borderRadius: 6,
        fontSize: small ? 11 : 12.5,
        fontWeight: 600,
        cursor: "pointer",
        transition: "opacity 0.15s",
        letterSpacing: "0.02em",
        background: v.bg,
        color: v.color,
        border: v.border,
        ...style,
      }}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
