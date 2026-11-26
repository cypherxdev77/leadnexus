"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createIntegrationLead,
  fetchIntegrationCompanies,
  fetchIntegrationLeads,
  memberClassementToCrmBody,
  type ClassementRowForCrm,
  type IntegrationCompany,
} from "@/lib/crm-integration";
import { adminMemberClassementApi } from "@/lib/api";
import { hasAnyClientLegal, normalizeClientLegal } from "@/lib/member-client-legal";
import { M } from "@/lib/member-theme";

function normalizeEmail(s: string): string {
  return s.trim().toLowerCase();
}

type Props = {
  row: ClassementRowForCrm;
  onClose: () => void;
  /** Après création du lead dans le CRM, enregistre la fiche classement comme « envoyée » (admin). */
  classificationIdToMarkSent?: number;
  onAfterMarkSent?: () => void;
};

export default function MemberCrmIntegrationModal({
  row,
  onClose,
  classificationIdToMarkSent,
  onAfterMarkSent,
}: Props) {
  const [companies, setCompanies] = useState<IntegrationCompany[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const [sendOk, setSendOk] = useState(false);
  const [dupHint, setDupHint] = useState<string | null>(null);
  const [checkingDup, setCheckingDup] = useState(false);

  const legal = normalizeClientLegal(row.client_legal);
  const hasLegal = hasAnyClientLegal(legal);

  useEffect(() => {
    let cancelled = false;
    setLoadErr(null);
    void (async () => {
      try {
        const { companies: list } = await fetchIntegrationCompanies();
        if (cancelled) return;
        setCompanies(list);
        if (list.length === 1) setCompanyId(list[0].id);
      } catch (e) {
        if (!cancelled) setLoadErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSend = useCallback(async () => {
    if (!companyId.trim()) return;
    setSendErr(null);
    setSendOk(false);
    setSending(true);
    try {
      const raw = await createIntegrationLead(memberClassementToCrmBody(row, companyId));
      if (classificationIdToMarkSent != null) {
        let crmContactId: string | undefined;
        if (raw && typeof raw === "object" && "contact" in raw) {
          const c = (raw as { contact?: { id?: string } }).contact;
          if (c?.id) crmContactId = c.id;
        }
        await adminMemberClassementApi.crmMarkSent(classificationIdToMarkSent, {
          crm_contact_id: crmContactId,
          crm_company_id: companyId.trim(),
        });
        onAfterMarkSent?.();
      }
      setSendOk(true);
    } catch (e) {
      setSendErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }, [row, companyId, classificationIdToMarkSent, onAfterMarkSent]);

  const handleCheckDup = useCallback(async () => {
    if (!companyId.trim()) return;
    const q =
      legal.email.trim() ||
      row.primary_phone?.trim() ||
      row.company_name?.trim() ||
      legal.company_legal_name.trim() ||
      "";
    if (!q) {
      setDupHint("Renseignez au moins un email, téléphone ou nom d’entreprise pour l’anti-doublon.");
      return;
    }
    setDupHint(null);
    setCheckingDup(true);
    try {
      const { leads: crmLeads } = await fetchIntegrationLeads(companyId, q);
      const dup = crmLeads.some(
        (l) =>
          (legal.email &&
            l.email &&
            normalizeEmail(l.email) === normalizeEmail(legal.email)) ||
          (l.phone && legal.phone && l.phone.replace(/\s/g, "") === legal.phone.replace(/\s/g, "")) ||
          (l.phone && row.primary_phone && l.phone.replace(/\s/g, "") === row.primary_phone.replace(/\s/g, "")) ||
          (l.companyName && row.company_name && l.companyName === row.company_name) ||
          (l.companyName && legal.company_legal_name && l.companyName === legal.company_legal_name),
      );
      setDupHint(
        dup
          ? "Doublon probable côté CRM (email, téléphone ou société) — vérifiez avant d’envoyer."
          : "Aucun doublon évident pour cette recherche.",
      );
    } catch (e) {
      setDupHint(e instanceof Error ? e.message : String(e));
    } finally {
      setCheckingDup(false);
    }
  }, [companyId, row, legal]);

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 overflow-y-auto"
      style={{ background: "rgba(0,0,0,0.65)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-crm-send-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border p-5 flex flex-col gap-3 my-8 shadow-xl"
        style={{ background: M.surface, borderColor: M.borderSubtle }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start gap-3">
          <h2 id="member-crm-send-title" className="font-syne font-bold text-base pr-2" style={{ color: M.textPrimary }}>
            Envoyer vers CrmNexus
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md p-1.5 text-lg leading-none opacity-70 hover:opacity-100"
            style={{ color: M.textMuted }}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>

        <p className="text-[11px] leading-snug m-0" style={{ color: M.textMuted }}>
          Crée un lead dans le CRM (contact <strong style={{ color: M.textSecondary }}>status: lead</strong>) pour l’entreprise choisie.
          Cette action est réservée aux <strong style={{ color: M.textSecondary }}>administrateurs</strong> (vue Membres → Classement) ; les setters et closers ne peuvent pas envoyer vers CrmNexus depuis leur espace.
          La clé d’intégration reste côté serveur LeadNexus (<code className="text-[10px]">INTEGRATION_API_KEY</code>).
        </p>

        {!hasLegal ? (
          <p className="text-[11px] rounded-lg px-2 py-1.5 border m-0" style={{ borderColor: M.borderSubtle, color: M.textMuted, background: M.elevated }}>
            Aucune information légale / facturation sur cette fiche — l’envoi utilisera le nom d’entreprise, téléphone et URL disponibles.
          </p>
        ) : null}

        {row.setter_email?.trim() || row.closer_email?.trim() ? (
          <div className="rounded-lg border px-2 py-2 text-[11px] space-y-1 m-0" style={{ borderColor: M.borderSubtle, background: M.elevated, color: M.textSecondary }}>
            <p className="font-bold uppercase m-0 text-[10px]" style={{ color: M.textMuted }}>
              Envoyé aussi au CRM (attribution)
            </p>
            {row.setter_email?.trim() ? (
              <p className="m-0">
                <span style={{ color: M.textMuted }}>Setter :</span> {row.setter_email.trim()}
              </p>
            ) : null}
            {row.closer_email?.trim() ? (
              <p className="m-0">
                <span style={{ color: M.textMuted }}>Closer :</span> {row.closer_email.trim()}
              </p>
            ) : (
              <p className="m-0 italic" style={{ color: M.textMuted }}>
                Aucun closer assigné — le champ « closer » ne sera pas envoyé (pool libre ou hors prometteur).
              </p>
            )}
          </div>
        ) : null}

        {loadErr ? (
          <p className="text-[12px] m-0" style={{ color: "#f87171" }}>
            {loadErr}
          </p>
        ) : null}

        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase" style={{ color: M.textMuted }}>
            Entreprise CRM cible *
          </span>
          <select
            value={companyId}
            onChange={(e) => {
              setCompanyId(e.target.value);
              setDupHint(null);
              setSendOk(false);
            }}
            className="rounded-lg border px-3 py-2 text-sm outline-none"
            style={{ background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary }}
          >
            <option value="">— Choisir —</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCheckDup()}
            disabled={!companyId || checkingDup}
            className="rounded-lg px-3 py-1.5 text-[11px] font-semibold border disabled:opacity-40"
            style={{ borderColor: M.borderDefault, color: M.textSecondary, background: M.elevated }}
          >
            {checkingDup ? "Vérification…" : "Vérifier doublons"}
          </button>
        </div>
        {dupHint ? (
          <p className="text-[11px] m-0 leading-snug" style={{ color: dupHint.startsWith("Doublon") ? "#fbbf24" : M.textMuted }}>
            {dupHint}
          </p>
        ) : null}

        {sendErr ? (
          <p className="text-[12px] m-0" style={{ color: "#f87171" }}>
            {sendErr}
          </p>
        ) : null}
        {sendOk ? (
          <p className="text-[12px] m-0 font-semibold" style={{ color: "#4ade80" }}>
            Lead créé dans le CRM.
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: M.borderSubtle }}>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-semibold border"
            style={{ borderColor: M.borderDefault, color: M.textSecondary, background: M.elevated }}
          >
            Fermer
          </button>
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={!companyId || sending}
            className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-40"
            style={{ background: M.acc, color: M.onAcc }}
          >
            {sending ? "Envoi…" : "Envoyer"}
          </button>
        </div>
      </div>
    </div>
  );
}
