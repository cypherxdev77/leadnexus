"use client";

import { Modal } from "@/components/ui/Modal";
import { M } from "@/lib/member-theme";
import { phoneToTelHref } from "@/lib/utils";
import ScriptSelector from "@/components/member/ScriptSelector";
import { filtreBadgeLabel, closingUrgenceLabel, type MemberLeadFiltre } from "@/lib/member-leads-local";
import type { MemberClassementRow, UserRole } from "@/lib/api";
import { fmtDate, phoneDisplay } from "./modal-utils";

export default function LocalLeadDetailModal({
  lead,
  listFiltre,
  userRole,
  onClose,
  onLeadPatched,
}: {
  lead: MemberClassementRow;
  listFiltre: MemberLeadFiltre | string;
  userRole?: UserRole;
  onClose: () => void;
  onLeadPatched: (row: MemberClassementRow) => void;
}) {
  const phone = phoneDisplay(lead);
  const pmLike = lead.filtre === "prometteur" || lead.filtre === "attente_closing";

  return (
    <Modal isOpen onClose={onClose} size="md" layer="top">
      {/* Header custom (pas de titre standard car on a un badge filtre à côté) */}
      <div className="flex justify-between items-start gap-3 -mt-1">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-syne font-bold text-base leading-snug" style={{ color: M.textPrimary }}>
            {lead.company_name?.trim() || "Sans nom"}
          </h2>
          <span
            className="inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold border w-fit"
            style={{ borderColor: M.acc + "55", color: M.acc, background: M.acc + "14" }}
          >
            {filtreBadgeLabel(lead.filtre)}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-md p-1.5 text-lg leading-none opacity-60 hover:opacity-100 transition-opacity"
          style={{ color: M.textMuted }}
          aria-label="Fermer"
        >
          ×
        </button>
      </div>

      {lead.script_used_label ? (
        <p className="text-[12px] m-0" style={{ color: M.textSecondary }}>
          <span className="font-semibold" style={{ color: M.acc }}>Script : </span>
          {lead.script_used_label}
        </p>
      ) : null}

      <ScriptSelector
        classement={lead}
        listFiltre={listFiltre}
        userRole={userRole}
        onPatched={onLeadPatched}
      />

      {(pmLike || lead.filtre === "deal_crm_complete") && (lead.owner_email_prefix?.trim() || lead.owner_role) ? (
        <p
          className="text-[12px] m-0 rounded-lg border px-3 py-2 -mt-1"
          style={{ borderColor: M.borderSubtle, color: M.textSecondary }}
        >
          <span className="font-semibold" style={{ color: M.textMuted }}>Propriétaire fiche : </span>
          {lead.owner_email_prefix?.trim() || "—"} · {lead.owner_role ?? "—"}
        </p>
      ) : null}
      {lead.filtre === "attente_closing" && lead.delegated_by_email_prefix ? (
        <p
          className="text-[12px] m-0 rounded-lg border px-3 py-2 -mt-1"
          style={{ borderColor: "#7c3aed44", color: M.textSecondary }}
        >
          <span className="font-semibold" style={{ color: "#c4b5fd" }}>Délégué par : </span>
          {lead.delegated_by_email_prefix} ({lead.delegated_by_role ?? "—"})
          {lead.delegated_at ? ` · ${fmtDate(lead.delegated_at)}` : ""}
        </p>
      ) : null}

      <dl className="flex flex-col gap-2.5 text-[13px]">
        {lead.source_lead_id != null ? (
          <div>
            <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Réf. base</dt>
            <dd style={{ color: M.textSecondary }}>#{lead.source_lead_id}</dd>
          </div>
        ) : null}
        {lead.url?.trim() ? (
          <div>
            <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Site web</dt>
            <dd>
              <a href={lead.url} target="_blank" rel="noopener noreferrer" className="break-all hover:underline" style={{ color: M.acc }}>
                {lead.url}
              </a>
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Téléphone</dt>
          <dd style={{ color: M.textSecondary }}>
            {phone !== "—" ? <a href={phoneToTelHref(phone) ?? "#"} className="hover:underline">{phone}</a> : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Secteur</dt>
          <dd style={{ color: M.textSecondary }}>{lead.sector?.trim() || "—"}</dd>
        </div>
        {pmLike ? (
          <>
            <div>
              <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Résumé du premier appel</dt>
              <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>
                {lead.resume_premier_appel?.trim() || "—"}
              </dd>
            </div>
            {lead.resume_deuxieme_appel?.trim() ? (
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Résumé du deuxième appel</dt>
                <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.resume_deuxieme_appel}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Fiche de closing — problème évoqué</dt>
              <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.closing_probleme?.trim() || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Niveau d'urgence</dt>
              <dd style={{ color: M.textSecondary }}>{closingUrgenceLabel(lead.closing_urgence)}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Bon timing du rappel</dt>
              <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.closing_timing_rappel?.trim() || "—"}</dd>
            </div>
          </>
        ) : null}
        {lead.filtre === "recontacter" ? (
          <>
            <div>
              <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Résumé du premier appel</dt>
              <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.resume_premier_appel?.trim() || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Information pour le second appel</dt>
              <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.info_second_appel?.trim() || "—"}</dd>
            </div>
          </>
        ) : null}
        {lead.filtre === "leads_perdu" ? (
          <>
            <div>
              <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Résumé du premier appel</dt>
              <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.resume_premier_appel?.trim() || "—"}</dd>
            </div>
            {lead.resume_complement?.trim() ? (
              <div>
                <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Complément</dt>
                <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.resume_complement}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Raison de la perte</dt>
              <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.raison_perte?.trim() || "—"}</dd>
            </div>
          </>
        ) : null}
        {lead.notes?.trim() ? (
          <div>
            <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
              {lead.filtre === "non_contacte" ? "Infos complémentaires" : "Notes libres"}
            </dt>
            <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>{lead.notes}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Ajouté le</dt>
          <dd style={{ color: M.textMuted }}>{fmtDate(lead.created_at)}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Dernière mise à jour</dt>
          <dd style={{ color: M.textMuted }}>{fmtDate(lead.updated_at)}</dd>
        </div>
      </dl>
      <div className="flex justify-end pt-2 border-t" style={{ borderColor: M.borderSubtle }}>
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{ background: M.acc, color: M.onAcc }}>
          Fermer
        </button>
      </div>
    </Modal>
  );
}
