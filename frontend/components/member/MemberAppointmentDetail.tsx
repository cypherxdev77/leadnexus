"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import useSWR from "swr";
import { leadsApi, memberAgendaApi } from "@/lib/api";
import { revalidateMemberWorkspace } from "@/lib/member-workspace-revalidate";
import { phoneToTelHref } from "@/lib/utils";
import { M } from "@/lib/member-theme";
import { MemberSectionLabel } from "@/components/member/template-ui";
import { Icons } from "@/components/ui/icons";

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

function fmtDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wide mb-0.5" style={{ color: M.textMuted }}>
        {label}
      </div>
      <div className="text-[13px] break-words" style={{ color: M.textPrimary }}>
        {value}
      </div>
    </div>
  );
}

export default function MemberAppointmentDetail({ appointmentId }: { appointmentId: number }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const {
    data: ap,
    error: apErr,
    isLoading: apLoading,
  } = useSWR(["member-appointment", appointmentId], () => memberAgendaApi.get(appointmentId));

  const { data: lead, error: leadErr } = useSWR(
    ap?.lead_id ? ["member-lead-for-appt", ap.lead_id] : null,
    () => leadsApi.get(ap!.lead_id),
  );

  if (apLoading) {
    return (
      <p className="text-sm" style={{ color: M.textMuted }}>
        Chargement…
      </p>
    );
  }

  if (apErr || !ap) {
    return (
      <div className="rounded-[10px] border px-4 py-6 text-[13px]" style={{ borderColor: M.borderSubtle, color: "#f87171" }}>
        {apErr instanceof Error ? apErr.message : "Rendez-vous introuvable ou non autorisé."}
      </div>
    );
  }

  const st = STATUS_STYLE[ap.status] ?? STATUS_STYLE.pending;
  const company = ap.lead_company_name?.trim() || lead?.company_name?.trim() || `Lead #${ap.lead_id}`;

  const handleDelete = async () => {
    if (
      !confirm(
        "Supprimer ce rendez-vous ? Cette action est définitive.",
      )
    ) {
      return;
    }
    setDeleteErr(null);
    setDeleting(true);
    try {
      await memberAgendaApi.delete(appointmentId);
      revalidateMemberWorkspace();
      router.push("/member/agenda");
      router.refresh();
    } catch (e) {
      setDeleteErr(e instanceof Error ? e.message : "Suppression impossible.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-3xl">
      <Link
        href="/member/agenda"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium w-fit hover:opacity-90"
        style={{ color: M.textSecondary }}
      >
        <span className="inline-block rotate-180">{Icons.arrow}</span>
        Retour à l&apos;agenda
      </Link>

      <header>
        <h1 className="text-[18px] font-medium" style={{ color: M.textPrimary }}>
          {company}
        </h1>
        <p className="text-[13px] mt-1" style={{ color: M.textSecondary }}>
          Vue rendez-vous — résumé du créneau et du contact. Pour modifier le statut ou poser un autre RDV, ouvrez la fiche
          complète.
        </p>
      </header>

      <section className="rounded-[10px] border p-4 md:p-5" style={{ background: M.surface, borderColor: M.borderSubtle }}>
        <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
          <MemberSectionLabel>Rendez-vous</MemberSectionLabel>
          <span
            className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full shrink-0"
            style={{ background: st.bg, color: st.color }}
          >
            {STATUS_LABEL[ap.status] ?? ap.status}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          <InfoRow label="Date et heure" value={fmtDateTime(ap.scheduled_at)} />
          <InfoRow label="Durée" value={`${ap.duration_minutes} min`} />
          {ap.notes?.trim() ? <InfoRow label="Notes RDV" value={ap.notes.trim()} /> : null}
        </div>
        <div className="mt-4 pt-4 border-t flex flex-col sm:flex-row sm:items-center gap-2" style={{ borderColor: M.borderSubtle }}>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleDelete()}
            className="inline-flex items-center justify-center gap-2 rounded-[7px] px-3 py-2 text-[12px] font-semibold border transition-opacity disabled:opacity-50 w-full sm:w-auto"
            style={{
              borderColor: "#5c2020",
              color: "#f87171",
              background: "#1f0a0a",
            }}
          >
            {Icons.trash}
            {deleting ? "Suppression…" : "Supprimer ce rendez-vous"}
          </button>
          {deleteErr ? (
            <span className="text-[12px]" style={{ color: "#f87171" }}>
              {deleteErr}
            </span>
          ) : null}
        </div>
      </section>

      <section className="rounded-[10px] border p-4 md:p-5" style={{ background: M.surface, borderColor: M.borderSubtle }}>
        <MemberSectionLabel>Contact</MemberSectionLabel>
        {leadErr ? (
          <p className="text-[13px] mt-2" style={{ color: M.textMuted }}>
            Impossible de charger les infos du lead (vous pouvez toujours ouvrir la fiche).
          </p>
        ) : lead ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mt-3">
            <InfoRow
              label="Téléphone"
              value={
                lead.primary_phone?.trim() ? (
                  <a href={phoneToTelHref(lead.primary_phone.trim()) ?? "#"} className="hover:underline" style={{ color: M.acc }}>
                    {lead.primary_phone.trim()}
                  </a>
                ) : (
                  "—"
                )
              }
            />
            <InfoRow
              label="Email"
              value={
                lead.primary_email?.trim() ? (
                  <a href={`mailto:${lead.primary_email.trim()}`} className="hover:underline" style={{ color: M.acc }}>
                    {lead.primary_email.trim()}
                  </a>
                ) : (
                  "—"
                )
              }
            />
            <InfoRow
              label="Site web"
              value={
                lead.url?.trim() ? (
                  <a href={lead.url} target="_blank" rel="noopener noreferrer" className="hover:underline break-all" style={{ color: "#378ADD" }}>
                    {lead.url.replace(/^https?:\/\//, "")}
                  </a>
                ) : (
                  "—"
                )
              }
            />
            <InfoRow label="Pays" value={lead.country?.trim() || "—"} />
            <InfoRow label="Source" value={lead.source?.trim() || "—"} />
          </div>
        ) : (
          <p className="text-[13px] mt-2" style={{ color: M.textMuted }}>
            Chargement du contact…
          </p>
        )}
      </section>

      <Link
        href={`/member/leads/${ap.lead_id}`}
        className="inline-flex items-center justify-center gap-2 rounded-[7px] px-3.5 py-2.5 text-[12px] font-semibold border transition-opacity hover:opacity-95 w-full sm:w-auto"
        style={{
          background: M.acc,
          borderColor: M.acc,
          color: "#1a1200",
        }}
      >
        {Icons.chevronRight}
        Ouvrir la fiche lead complète
      </Link>
    </div>
  );
}
