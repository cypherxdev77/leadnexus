"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { M } from "@/lib/member-theme";
import { FILTRE_LABELS } from "@/lib/member-leads-local";
import { PIPELINE_STATUS_CONFIG } from "@/lib/member-pipeline-config";
import { useMemberClassementCounts } from "@/hooks/useMemberClassementCounts";
import { Skeleton } from "@/components/ui/Skeleton";
import { FILTRE_DOT, classementNavRowsForRole } from "./sidebar-nav-config";
import { isPureCloserRole } from "@/lib/user-role-guards";

export function MemberClassementNav({
  onClose,
  userRole,
}: {
  onClose?: () => void;
  userRole?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: classementCounts, isLoading: classementLoading } = useMemberClassementCounts();
  const navIdle = M.textSecondary;
  const rows = classementNavRowsForRole(userRole);
  const pureCloser = isPureCloserRole(userRole);

  return (
    <div
      className="flex-1 min-h-0 flex flex-col border-t py-3 px-2 overflow-y-auto"
      style={{ borderColor: M.split }}
      role="navigation"
      aria-label="Classement personnel des leads"
    >
      <div className="px-2 mb-2 shrink-0">
        <div className="text-[10px] font-semibold uppercase tracking-[0.12em]" style={{ color: M.textMuted }}>
          {pureCloser ? "Pools closing & pipeline" : "Pipeline & classement"}
        </div>
        {pureCloser ? (
          <p className="text-[9px] mt-1 leading-snug" style={{ color: M.textMuted }}>
            À closer, attente, deals CRM — accès direct depuis ces lignes (pas d’entrée « Leads » dans le menu
            principal).
          </p>
        ) : null}
      </div>
      <div
        className="flex flex-col gap-0.5 rounded-xl border p-1.5"
        style={{ borderColor: M.borderSubtle, background: M.canvas }}
      >
        {classementLoading && !classementCounts ? (
          Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center justify-between px-2 py-1.5">
              <Skeleton lines={1} widths={["80px"]} height="12px" />
              <Skeleton lines={1} widths={["20px"]} height="12px" />
            </div>
          ))
        ) : null}
        {rows.map((row) => {
          const currentFiltre = searchParams.get("filtre");
          const currentStatus = searchParams.get("status");
          const onLeads = pathname === "/member/leads" || pathname.startsWith("/member/leads/");
          let active = false;
          let href = "/member/leads";
          let label = "";
          let dotColor: string = M.textMuted;
          let countLabel = "—";
          let countColor: string = M.textMuted;
          let rowKey: string;

          if (row.kind === "filtre") {
            const f = row.filtre;
            rowKey = `filtre-${f}`;
            href = `/member/leads?filtre=${f}`;
            active = onLeads && currentFiltre === f;
            label = FILTRE_LABELS[f];
            dotColor = FILTRE_DOT[f];
            if (f === "non_contacte") {
              countLabel = classementLoading ? "…" : String(classementCounts?.non_contacte ?? 0);
            } else if (f === "prometteur") {
              countLabel = classementLoading ? "…" : String(classementCounts?.prometteur ?? 0);
            } else if (f === "recontacter") {
              countLabel = classementLoading ? "…" : String(classementCounts?.recontacter ?? 0);
            } else if (f === "leads_perdu") {
              countLabel = classementLoading ? "…" : String(classementCounts?.leads_perdu ?? 0);
            } else if (f === "attente_closing") {
              countLabel = classementLoading ? "…" : String(classementCounts?.attente_closing ?? 0);
            } else if (f === "deal_crm_complete") {
              countLabel = classementLoading ? "…" : String(classementCounts?.deal_crm_complete ?? 0);
            }
          } else {
            const code = row.code;
            const cfg = PIPELINE_STATUS_CONFIG[code];
            rowKey = `status-${code}`;
            href = `/member/leads?status=${code}`;
            active = onLeads && !currentFiltre && currentStatus === code;
            label = cfg.label;
            dotColor = cfg.color;
            countLabel =
              code === "rdv"
                ? classementLoading
                  ? "…"
                  : String(classementCounts?.rdv ?? 0)
                : classementLoading
                  ? "…"
                  : String(classementCounts?.kol ?? 0);
            countColor = code === "rdv" ? M.acc : "#E24B4A";
          }

          return (
            <Link
              key={rowKey}
              href={href}
              onClick={onClose}
              className="flex items-center justify-between w-full rounded-lg py-2 px-2.5 text-[12px] transition-colors"
              style={{
                background: active ? M.elevated : "transparent",
                transition: M.transition,
                boxShadow: active ? `inset 0 0 0 1px ${M.borderSubtle}` : undefined,
              }}
            >
              <span className="flex items-center gap-1.5 min-w-0" style={{ color: navIdle }}>
                <span className="rounded-full shrink-0" style={{ width: 6, height: 6, background: dotColor }} />
                <span className="truncate">{label}</span>
              </span>
              <span
                className="tabular-nums shrink-0 text-[11px] font-medium"
                style={{
                  color: countColor,
                  fontWeight: row.kind === "status" ? 600 : 400,
                }}
              >
                {countLabel}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
