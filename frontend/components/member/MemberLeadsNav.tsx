"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useAuthMe } from "@/hooks/useAuthMe";
import { readStoredAuthUser, isCloserRole, isPureCloserRole } from "@/lib/user-role";
import { cn } from "@/lib/utils";
import { M } from "@/lib/member-theme";
import { VALID_FILTRES, FILTRE_LABELS, isMemberLeadFiltre, type MemberLeadFiltre } from "@/lib/member-leads-local";
import { PIPELINE_STATUS_CONFIG, type PipelineStatusCode } from "@/lib/member-pipeline-config";
import { Skeleton } from "@/components/ui/Skeleton";

const TAB_BASE = { href: "/member/leads", label: "Base centrale", id: "base" as const };

/** Onglets statut base (base centrale) pour les closers : RDV posé, Disqualifié — après « À closer ». */
const CLOSER_STATUS_TABS: PipelineStatusCode[] = ["rdv", "kol"];

export default function MemberLeadsNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: meFromApi, isLoading: meLoading } = useAuthMe();
  const { isCloser, isPureCloser } = useMemo(() => {
    const role = meFromApi?.role ?? readStoredAuthUser()?.role;
    return {
      isCloser: isCloserRole(role),
      isPureCloser: isPureCloserRole(role),
    };
  }, [meFromApi?.role]);

  const filtreTabs: MemberLeadFiltre[] = useMemo(() => {
    if (isPureCloser) return ["prometteur", "attente_closing", "deal_crm_complete"];
    if (isCloser) {
      const tabs = [...VALID_FILTRES];
      const i = tabs.indexOf("prometteur") + 1;
      return [...tabs.slice(0, i), "attente_closing", "deal_crm_complete", ...tabs.slice(i)];
    }
    return [...VALID_FILTRES, "deal_crm_complete"];
  }, [isPureCloser, isCloser]);

  const onLeads = pathname === "/member/leads" || pathname.startsWith("/member/leads/");
  if (!onLeads) return null;

  if (meLoading && !readStoredAuthUser()) {
    return (
      <div
        className="rounded-[10px] border p-1.5 flex flex-wrap gap-1.5 mb-5"
        style={{ background: M.elevated, borderColor: M.borderSubtle }}
      >
        {[100, 80, 90, 70, 80].map((w, i) => (
          <div key={i} className="rounded-[8px] border px-3 py-2 min-h-[40px] flex items-center" style={{ borderColor: "transparent" }}>
            <Skeleton lines={1} widths={[`${w}px`]} height="13px" />
          </div>
        ))}
      </div>
    );
  }

  const filtreRaw = searchParams.get("filtre");
  const classementFiltre = filtreRaw && isMemberLeadFiltre(filtreRaw) ? filtreRaw : null;
  const statusParam = searchParams.get("status");
  const isBase = !classementFiltre && !statusParam;

  return (
    <div
      className="rounded-[10px] border p-1.5 flex flex-wrap gap-1.5 mb-5"
      style={{
        background: M.elevated,
        borderColor: M.borderSubtle,
        transition: M.transition,
      }}
    >
      {!isPureCloser ? (
        <Link
          href="/member/leads"
          scroll={false}
          className={cn(
            "px-3 py-2 rounded-[8px] text-[12px] font-semibold min-h-[40px] inline-flex items-center border",
            isBase ? "" : "opacity-80 hover:opacity-100",
          )}
          style={{
            background: isBase ? M.accBg : "transparent",
            color: isBase ? M.acc : M.textSecondary,
            borderColor: isBase ? M.accDim : "transparent",
          }}
        >
          {TAB_BASE.label}
        </Link>
      ) : null}

      {filtreTabs.map((id) => {
        const active = classementFiltre === id;
        const color = M.filtre[id];
        return (
          <Link
            key={id}
            href={`/member/leads?filtre=${id}`}
            scroll={false}
            className={cn(
              "px-3 py-2 rounded-[8px] text-[12px] font-semibold min-h-[40px] inline-flex items-center border",
              active ? "" : "opacity-80 hover:opacity-100"
            )}
            style={{
              background: active ? `${color}14` : "transparent",
              color: active ? color : M.textSecondary,
              borderColor: active ? `${color}55` : "transparent",
            }}
          >
            {FILTRE_LABELS[id]}
          </Link>
        );
      })}

      {/* Tabs RDV / KOL pour les closers — leads base avec ce statut */}
      {isCloser && CLOSER_STATUS_TABS.map((code) => {
        const cfg = PIPELINE_STATUS_CONFIG[code];
        const active = !classementFiltre && statusParam === code;
        return (
          <Link
            key={code}
            href={`/member/leads?status=${code}`}
            scroll={false}
            className={cn(
              "px-3 py-2 rounded-[8px] text-[12px] font-semibold min-h-[40px] inline-flex items-center gap-1.5 border",
              active ? "" : "opacity-80 hover:opacity-100"
            )}
            style={{
              background: active ? `${cfg.color}14` : "transparent",
              color: active ? cfg.color : M.textSecondary,
              borderColor: active ? `${cfg.color}55` : "transparent",
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: cfg.color }} />
            {cfg.label}
          </Link>
        );
      })}

      {!isPureCloser && classementFiltre ? (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("leadsqg-open-add-classement"))}
          className="ml-auto px-3 py-2 rounded-[8px] text-[12px] font-semibold min-h-[40px] inline-flex items-center border transition-opacity hover:opacity-90"
          style={{
            borderColor: M.borderDefault,
            color: M.acc,
            background: M.accBg,
          }}
        >
          Nouvelle fiche
        </button>
      ) : null}
    </div>
  );
}
