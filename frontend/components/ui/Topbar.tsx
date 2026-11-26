"use client";

import { cn } from "@/lib/utils";
import { T, APP_SHELL_HEADER_MIN_H } from "@/lib/theme";
import { M } from "@/lib/member-theme";

interface TopbarProps {
  title: string;
  sub?: string;
  actions?: React.ReactNode;
  onMenuClick?: () => void;
  /** Aligné sur TemplateMemberView/leadnexus (header surface + bordure split) */
  variant?: "default" | "member";
  /** Barre sous le titre (recherche / raccourcis) — réservé à l’espace membre */
  memberToolbar?: React.ReactNode;
}

export default function Topbar({
  title,
  sub,
  actions,
  onMenuClick,
  variant = "default",
  memberToolbar,
}: TopbarProps) {
  const isMember = variant === "member";
  const hasMemberToolbar = isMember && memberToolbar != null;

  const titleRow = (
    <>
      <button
        type="button"
        onClick={onMenuClick}
        className="md:hidden p-1.5 rounded-lg opacity-60 hover:opacity-100 transition-opacity shrink-0"
        style={{ color: isMember ? M.textSecondary : T.t2 }}
        aria-label="Ouvrir le menu"
      >
        <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
      </button>

      <div className="flex-1 min-w-0">
        <div
          className={`truncate ${isMember ? "font-semibold text-[17px]" : "font-bold text-[16px] md:text-[17px] tracking-tight"}`}
          style={{ color: isMember ? M.textPrimary : T.t1 }}
        >
          {title}
        </div>
        {sub != null && (
          <div
            className={`mt-0.5 ${isMember ? "text-[12px] block" : "text-[11px] md:text-[11.5px] tracking-wide hidden sm:block"}`}
            style={{ color: isMember ? M.textMuted : T.t3 }}
          >
            {sub}
          </div>
        )}
      </div>

      {actions != null && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </>
  );

  return (
    <div
      className={cn("shrink-0 border-b w-full", !isMember && "font-syne")}
      style={{
        background: isMember ? M.surface : T.bg0,
        borderColor: isMember ? M.split : T.b1,
        fontFamily: isMember ? "var(--font-dm-sans), system-ui, sans-serif" : undefined,
      }}
    >
      <div
        className={cn(
          "flex items-center gap-3 px-4 md:px-6",
          hasMemberToolbar ? "py-3" : APP_SHELL_HEADER_MIN_H,
        )}
      >
        {titleRow}
      </div>
      {hasMemberToolbar ? (
        <div
          className="px-4 md:px-6 pb-3 pt-0 border-t"
          style={{ borderColor: M.split, background: M.summaryBand }}
        >
          {memberToolbar}
        </div>
      ) : null}
    </div>
  );
}
