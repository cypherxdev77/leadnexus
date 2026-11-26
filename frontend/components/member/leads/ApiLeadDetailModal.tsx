"use client";

import { Modal } from "@/components/ui/Modal";
import { M } from "@/lib/member-theme";
import { phoneToTelHref } from "@/lib/utils";
import type { Lead } from "@/lib/types";
import { apiLeadPhone } from "./modal-utils";

export default function ApiLeadDetailModal({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const phone = apiLeadPhone(lead) || "—";
  const emails = lead.emails?.filter(Boolean) ?? [];
  const phones = lead.phones?.filter((x) => x?.trim()) ?? [];

  return (
    <Modal isOpen onClose={onClose} title={lead.company_name?.trim() || "Sans nom"} size="md" layer="top">
      <dl className="flex flex-col gap-2.5 text-[13px] -mt-1">
        {lead.notes?.trim() ? (
          <div>
            <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>
              Infos complémentaires
            </dt>
            <dd className="whitespace-pre-wrap text-[13px] leading-relaxed" style={{ color: M.textSecondary }}>
              {lead.notes}
            </dd>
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
          <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Emails</dt>
          <dd style={{ color: M.textSecondary }}>
            {lead.primary_email?.trim() ? (
              <div>
                <span className="text-[10px] mr-1 opacity-70">Principal</span>
                <a href={`mailto:${lead.primary_email}`} className="hover:underline break-all">{lead.primary_email}</a>
              </div>
            ) : null}
            {emails.filter((e) => e && e !== lead.primary_email).map((e) => (
              <div key={e} className={lead.primary_email?.trim() ? "mt-1" : undefined}>
                <a href={`mailto:${e}`} className="hover:underline break-all">{e}</a>
              </div>
            ))}
            {!lead.primary_email?.trim() && emails.length === 0 ? "—" : null}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Téléphone(s)</dt>
          <dd style={{ color: M.textSecondary }}>
            {phone !== "—" ? (
              <a href={phoneToTelHref(phone) ?? "#"} className="hover:underline">{phone}</a>
            ) : "—"}
            {phones.filter((p) => p !== phone).map((p) => (
              <div key={p} className="mt-1">
                <a href={phoneToTelHref(p) ?? "#"} className="hover:underline">{p}</a>
              </div>
            ))}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Secteur</dt>
          <dd style={{ color: M.textSecondary }}>{lead.sector?.trim() || "—"}</dd>
        </div>
        {lead.address?.trim() ? (
          <div>
            <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Adresse</dt>
            <dd style={{ color: M.textSecondary }}>{lead.address}</dd>
          </div>
        ) : null}
        {lead.country?.trim() ? (
          <div>
            <dt className="text-[10px] font-bold uppercase mb-0.5" style={{ color: M.textMuted }}>Pays</dt>
            <dd style={{ color: M.textSecondary }}>{lead.country}</dd>
          </div>
        ) : null}
      </dl>
      <div className="flex justify-end pt-2 border-t" style={{ borderColor: M.borderSubtle }}>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm font-semibold"
          style={{ background: M.acc, color: M.onAcc }}
        >
          Fermer
        </button>
      </div>
    </Modal>
  );
}
