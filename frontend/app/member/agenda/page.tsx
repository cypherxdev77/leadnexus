"use client";

import Link from "next/link";
import useSWR from "swr";
import { memberAgendaApi } from "@/lib/api";
import type { LeadAppointment } from "@/lib/types";
import { M } from "@/lib/member-theme";
import { Icons } from "@/components/ui/icons";
import { MemberSectionLabel } from "@/components/member/template-ui";

function groupByDay(items: LeadAppointment[]): Record<string, LeadAppointment[]> {
  const out: Record<string, LeadAppointment[]> = {};
  for (const a of items) {
    const d = new Date(a.scheduled_at);
    const key = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    if (!out[key]) out[key] = [];
    out[key].push(a);
  }
  return out;
}

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  pending: { bg: "#378ADD22", color: "#378ADD" },
  confirmed: { bg: "#EF9F2722", color: "#EF9F27" },
  done: { bg: "#1D9E7522", color: "#1D9E75" },
  cancelled: { bg: "#5f5e5a33", color: "#9c9a92" },
  no_show: { bg: "#E24B4A22", color: "#E24B4A" },
};

const STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmé",
  done: "Terminé",
  cancelled: "Annulé",
  no_show: "No-show",
};

export default function MemberAgendaPage() {
  const { data: items = [], error, isLoading } = useSWR("member-agenda-list", () => memberAgendaApi.list(), {
    revalidateOnFocus: true,
  });

  const grouped = groupByDay(items);

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <header>
        <h1 className="text-[18px] font-medium" style={{ color: M.textPrimary }}>
          Agenda & RDV
        </h1>
        <p className="text-[13px] mt-1" style={{ color: M.textSecondary }}>
          Tous vos rendez-vous créés depuis les fiches leads. Cliquez sur une ligne pour ouvrir le détail du RDV (créneau,
          contact, lien vers la fiche complète).
        </p>
      </header>

      {error ? (
        <p className="text-sm" style={{ color: "#f87171" }}>
          {error instanceof Error ? error.message : String(error)}
        </p>
      ) : null}

      {isLoading ? (
        <p className="text-sm" style={{ color: M.textMuted }}>
          Chargement…
        </p>
      ) : items.length === 0 ? (
        <div
          className="rounded-[10px] border px-6 py-14 text-center text-[13px]"
          style={{ background: M.surface, borderColor: M.borderSubtle, color: M.textMuted }}
        >
          <p className="mb-3">Aucun rendez-vous pour la période affichée.</p>
          <Link href="/member/leads" className="font-semibold underline" style={{ color: M.acc }}>
            Ouvrir la base leads
          </Link>
          <span className="mx-1">·</span>
          <span>depuis une fiche, utilisez « Poser un RDV ».</span>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {Object.entries(grouped).map(([day, appts]) => (
            <div key={day}>
              <div className="flex items-center gap-2 text-[12px] font-medium mb-3 capitalize" style={{ color: M.textSecondary }}>
                <span style={{ color: M.acc }}>{Icons.calendar}</span>
                {day}
              </div>
              <ul className="flex flex-col gap-3">
                {appts.map((a) => {
                  const st = STATUS_STYLE[a.status] ?? STATUS_STYLE.pending;
                  return (
                    <li key={a.id} className="flex gap-3 items-stretch">
                      <div className="text-[12px] pt-1 w-12 text-right shrink-0 tabular-nums" style={{ color: M.textMuted }}>
                        {fmtTime(a.scheduled_at)}
                      </div>
                      <div className="w-0.5 rounded-full shrink-0" style={{ background: st.color }} />
                      <Link
                        href={`/member/agenda/${a.id}`}
                        className="flex-1 rounded-[10px] border px-4 py-3 text-left transition-opacity hover:opacity-95 min-w-0"
                        style={{ background: M.surface, borderColor: M.borderSubtle }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-[14px] font-medium" style={{ color: M.textPrimary }}>
                              {a.lead_company_name?.trim() || `Lead #${a.lead_id}`}
                            </div>
                            <div className="text-[12px] mt-1" style={{ color: M.textMuted }}>
                              {a.duration_minutes} min
                              {a.notes ? ` · ${a.notes}` : ""}
                            </div>
                          </div>
                          <span
                            className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full shrink-0"
                            style={{ background: st.bg, color: st.color }}
                          >
                            {STATUS_LABEL[a.status] ?? a.status}
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <MemberSectionLabel>Raccourcis</MemberSectionLabel>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/member/leads"
          className="inline-flex items-center rounded-[7px] border px-3 py-2 text-[12px] font-medium"
          style={{ borderColor: M.borderDefault, color: M.textSecondary }}
        >
          Base centrale
        </Link>
        <Link
          href="/member/leads?status=rdv"
          className="inline-flex items-center rounded-[7px] border px-3 py-2 text-[12px] font-medium"
          style={{ borderColor: M.acc + "66", color: M.acc }}
        >
          Leads en RDV
        </Link>
      </div>
    </div>
  );
}
