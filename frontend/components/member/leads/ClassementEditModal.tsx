"use client";

import { useEffect, useMemo, useState } from "react";
import { M } from "@/lib/member-theme";
import { CLOSING_URGENCE_OPTIONS } from "@/lib/member-leads-local";
import { type ClientLegalInfo, hasAnyClientLegal, normalizeClientLegal } from "@/lib/member-client-legal";
import {
  filterDigitsOnly,
  filterPostalCodeFr,
  filterPostalCodeIntl,
  filterPrimaryPhoneInput,
  isFranceCountry,
  normalizeClientLegalForSave,
  validateClientLegal,
  validatePrimaryPhone,
} from "@/lib/member-client-legal-validate";
import { isPureCloserRole } from "@/lib/user-role";
import { readStoredAuthUser } from "@/lib/user-role";
import type { MemberClassementRow } from "@/lib/api";
import type { ClassementEditSavePayload } from "./modal-utils";

export type { ClassementEditSavePayload };

type ClassementEditForm = {
  company_name: string;
  url: string;
  primary_phone: string;
  sector: string;
  notes: string;
  resume_premier_appel: string;
  resume_deuxieme_appel: string;
  closing_probleme: string;
  closing_urgence: string;
  closing_timing_rappel: string;
  info_second_appel: string;
  resume_complement: string;
  raison_perte: string;
};

export default function ClassementEditModal({
  row,
  isCloser: isPureCloserUi,
  onClose,
  onSave,
}: {
  row: MemberClassementRow;
  isCloser: boolean;
  onClose: () => void;
  onSave: (data: ClassementEditSavePayload) => Promise<void>;
}) {
  const [form, setForm] = useState<ClassementEditForm>({
    company_name: row.company_name,
    url: row.url,
    primary_phone: row.primary_phone,
    sector: row.sector,
    notes: row.notes ?? "",
    resume_premier_appel: row.resume_premier_appel ?? "",
    resume_deuxieme_appel: row.resume_deuxieme_appel ?? "",
    closing_probleme: row.closing_probleme ?? "",
    closing_urgence: row.closing_urgence || "faible",
    closing_timing_rappel: row.closing_timing_rappel ?? "",
    info_second_appel: row.info_second_appel ?? "",
    resume_complement: row.resume_complement ?? "",
    raison_perte: row.raison_perte ?? "",
  });

  const isCloserResolved = useMemo(
    () => isPureCloserUi || isPureCloserRole(readStoredAuthUser()?.role),
    [isPureCloserUi],
  );

  const filtreNorm = String(row.filtre ?? "").trim().toLowerCase();
  const isPrometteurFiche = filtreNorm === "prometteur";
  const showLegalSection = isCloserResolved || isPrometteurFiche;
  const [legalForm, setLegalForm] = useState<ClientLegalInfo>(() => normalizeClientLegal(row.client_legal));
  const [legalOpen, setLegalOpen] = useState(() => hasAnyClientLegal(normalizeClientLegal(row.client_legal)));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setForm({
      company_name: row.company_name, url: row.url, primary_phone: row.primary_phone, sector: row.sector,
      notes: row.notes ?? "", resume_premier_appel: row.resume_premier_appel ?? "",
      resume_deuxieme_appel: row.resume_deuxieme_appel ?? "", closing_probleme: row.closing_probleme ?? "",
      closing_urgence: row.closing_urgence || "faible", closing_timing_rappel: row.closing_timing_rappel ?? "",
      info_second_appel: row.info_second_appel ?? "", resume_complement: row.resume_complement ?? "",
      raison_perte: row.raison_perte ?? "",
    });
    const n = normalizeClientLegal(row.client_legal);
    setLegalForm(n);
    setLegalOpen(hasAnyClientLegal(n));
  }, [row]);

  /* Escape key */
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const submit = async () => {
    setErr(null);
    const name = form.company_name.trim();
    const notes = form.notes.trim();
    const r1 = form.resume_premier_appel.trim();
    const r2 = form.resume_deuxieme_appel.trim();
    const cp = form.closing_probleme.trim();
    const ct = form.closing_timing_rappel.trim();
    const cu = form.closing_urgence;
    const i2 = form.info_second_appel.trim();
    const rc = form.resume_complement.trim();
    const rp = form.raison_perte.trim();
    const cat = row.filtre;
    if (!name) { setErr("Le nom de l'entreprise est obligatoire."); return; }
    if (cat === "non_contacte" && !notes) { setErr("Les infos complémentaires sont obligatoires."); return; }
    if (cat === "prometteur") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!cp) { setErr("Le problème évoqué (fiche de closing) est obligatoire."); return; }
      if (!cu || !["faible", "modere", "fort"].includes(cu)) { setErr("Choisissez un niveau d'urgence."); return; }
      if (!ct) { setErr("Indiquez le bon timing du rappel."); return; }
    }
    if (cat === "recontacter") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!i2) { setErr("L'information pour le second appel est obligatoire."); return; }
    }
    if (cat === "leads_perdu") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!rp) { setErr("La raison de la perte est obligatoire."); return; }
    }
    const phoneMainErr = validatePrimaryPhone(form.primary_phone);
    if (phoneMainErr) { setErr(phoneMainErr); return; }
    if (showLegalSection) {
      const legalErr = validateClientLegal(legalForm);
      if (legalErr) { setErr(legalErr); return; }
    }
    setSaving(true);
    try {
      const base: ClassementEditSavePayload = {
        company_name: name, url: form.url.trim(), primary_phone: filterPrimaryPhoneInput(form.primary_phone),
        sector: form.sector.trim(), notes, resume_premier_appel: r1, resume_deuxieme_appel: r2,
        closing_probleme: cp, closing_urgence: cu, closing_timing_rappel: ct, info_second_appel: i2,
        resume_complement: rc, raison_perte: rp,
      };
      await onSave(showLegalSection ? { ...base, client_legal: normalizeClientLegalForSave(legalForm) } : base);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur à l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const inpStyle = { background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary };
  const legalInpStyle = { background: M.surface, borderColor: M.borderDefault, color: M.textPrimary };
  const lbl = "flex flex-col gap-1";
  const lblTxt = "text-[10px] font-bold uppercase";
  const inp = "rounded-lg border px-3 py-2 text-sm outline-none w-full";

  return (
    <div
      className="fixed inset-0 flex items-start justify-center p-4 overflow-y-auto overscroll-contain"
      style={{ background: "rgba(0,0,0,0.68)", zIndex: "var(--z-modal-top)" as unknown as number }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="classement-edit-title"
      onClick={onClose}
    >
      <div
        className={`animate-modal-in w-full rounded-xl border p-0 flex flex-col min-h-0 max-h-[min(90dvh,calc(100vh-2rem))] overflow-hidden shadow-2xl my-auto ${showLegalSection ? "max-w-xl" : "max-w-md"}`}
        style={{ background: M.surface, borderColor: M.borderSubtle }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex justify-between items-start gap-2 px-5 pt-5 pb-2">
          <h2 id="classement-edit-title" className="font-syne font-bold text-base" style={{ color: M.textPrimary }}>
            Modifier les infos
          </h2>
          <button type="button" onClick={onClose} className="text-lg leading-none opacity-60 hover:opacity-100 transition-opacity" style={{ color: M.textMuted }} aria-label="Fermer">×</button>
        </div>
        <p className="shrink-0 text-[11px] leading-snug px-5 pb-3" style={{ color: M.textMuted }}>
          {showLegalSection
            ? isCloserResolved
              ? "Complétez « Informations légales » (section dépliable ci‑dessous), puis faites défiler pour le reste (devis, factures, contrats)."
              : "Complétez la section « Informations légales » (client, facturation) pour devis, factures et contrats."
            : "Mettez à jour les champs saisis lors du classement (entreprise, contact et champs de catégorie)."}
        </p>

        {/* Alertes CRM */}
        {isCloserResolved && isPrometteurFiche && row.crm_export_status === "realignement" && row.crm_realignement_message?.trim() ? (
          <div className="shrink-0 mx-5 mb-3 rounded-lg border px-3 py-2.5" style={{ borderColor: "#f59e0b", background: "rgba(245,158,11,0.12)" }}>
            <p className="text-[10px] font-bold uppercase m-0 mb-1" style={{ color: "#f59e0b" }}>Révision demandée avant envoi CRM</p>
            <p className="text-[12px] m-0 whitespace-pre-wrap" style={{ color: M.textSecondary }}>{row.crm_realignement_message}</p>
          </div>
        ) : null}
        {isCloserResolved && isPrometteurFiche && row.crm_export_status === "revoked" && row.crm_realignement_message?.trim() ? (
          <div className="shrink-0 mx-5 mb-3 rounded-lg border px-3 py-2.5" style={{ borderColor: "#f87171", background: "rgba(248,113,113,0.1)" }}>
            <p className="text-[10px] font-bold uppercase m-0 mb-1" style={{ color: "#f87171" }}>Envoi CRM révoqué — consigne admin</p>
            <p className="text-[12px] m-0 whitespace-pre-wrap" style={{ color: M.textSecondary }}>{row.crm_realignement_message}</p>
          </div>
        ) : null}

        {/* Section légale */}
        {showLegalSection ? (
          <div className="shrink-0 px-5 pb-3">
            <div className="rounded-lg border overflow-hidden" style={{ borderColor: M.borderSubtle }}>
              <button type="button" onClick={() => setLegalOpen((o) => !o)} aria-expanded={legalOpen}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 border-b text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
                style={{ borderColor: M.borderSubtle, color: M.textPrimary, background: M.elevated }}
              >
                <span className="text-[12px] font-semibold">Informations légales & facturation (client)</span>
                <span className={`inline-block text-[10px] opacity-70 transition-transform duration-200 ${legalOpen ? "rotate-90" : ""}`} aria-hidden>▸</span>
              </button>
              {legalOpen ? (
                <div className="max-h-[min(52vh,560px)] overflow-y-auto [scrollbar-gutter:stable] overscroll-contain">
                  <div className="px-3 pb-3 pt-2 flex flex-col gap-2.5" style={{ background: M.elevated }}>
                    <p className="text-[10px] m-0 leading-snug" style={{ color: M.textMuted }}>SIRET (14 chiffres), SIREN (9 chiffres), TVA UE, adresse et contact pour devis, factures et contrats.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>SIRET</span><input inputMode="numeric" autoComplete="off" placeholder="14 chiffres" value={legalForm.siret} onChange={(e) => setLegalForm((f) => ({ ...f, siret: filterDigitsOnly(e.target.value, 14) }))} className={inp} style={legalInpStyle} /></label>
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>SIREN</span><input inputMode="numeric" autoComplete="off" placeholder="9 chiffres" value={legalForm.siren} onChange={(e) => setLegalForm((f) => ({ ...f, siren: filterDigitsOnly(e.target.value, 9) }))} className={inp} style={legalInpStyle} /></label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>N° TVA intracommunautaire</span><input autoComplete="off" placeholder="ex. FR12345678901" value={legalForm.vat_number} onChange={(e) => setLegalForm((f) => ({ ...f, vat_number: filterPostalCodeIntl(e.target.value) }))} className={inp} style={legalInpStyle} /></label>
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Forme juridique</span><input value={legalForm.legal_form} onChange={(e) => setLegalForm((f) => ({ ...f, legal_form: e.target.value }))} placeholder="SAS, SARL, EURL…" className={inp} style={legalInpStyle} /></label>
                    </div>
                    <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Raison sociale / dénomination (facturation)</span><input value={legalForm.company_legal_name} onChange={(e) => setLegalForm((f) => ({ ...f, company_legal_name: e.target.value }))} className={inp} style={legalInpStyle} /></label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Prénom (contact)</span><input value={legalForm.first_name} onChange={(e) => setLegalForm((f) => ({ ...f, first_name: e.target.value }))} className={inp} style={legalInpStyle} /></label>
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Nom (contact)</span><input value={legalForm.last_name} onChange={(e) => setLegalForm((f) => ({ ...f, last_name: e.target.value }))} className={inp} style={legalInpStyle} /></label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>E-mail (facturation)</span><input type="email" autoComplete="email" value={legalForm.email} onChange={(e) => setLegalForm((f) => ({ ...f, email: e.target.value }))} className={inp} style={legalInpStyle} /></label>
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Téléphone (facturation)</span><input inputMode="numeric" autoComplete="tel" placeholder="Chiffres uniquement (8–15)" value={legalForm.phone} onChange={(e) => setLegalForm((f) => ({ ...f, phone: filterDigitsOnly(e.target.value, 15) }))} className={inp} style={legalInpStyle} /></label>
                    </div>
                    <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Adresse ligne 1</span><input value={legalForm.address_line1} onChange={(e) => setLegalForm((f) => ({ ...f, address_line1: e.target.value }))} className={inp} style={legalInpStyle} /></label>
                    <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Adresse ligne 2</span><input value={legalForm.address_line2} onChange={(e) => setLegalForm((f) => ({ ...f, address_line2: e.target.value }))} className={inp} style={legalInpStyle} /></label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Code postal</span><input inputMode={isFranceCountry(legalForm.country) ? "numeric" : "text"} autoComplete="postal-code" placeholder={isFranceCountry(legalForm.country) ? "5 chiffres" : "Code postal"} value={legalForm.postal_code} onChange={(e) => setLegalForm((f) => ({ ...f, postal_code: isFranceCountry(f.country) ? filterPostalCodeFr(e.target.value) : filterPostalCodeIntl(e.target.value) }))} className={inp} style={legalInpStyle} /></label>
                      <label className={`${lbl} sm:col-span-1`}><span className={lblTxt} style={{ color: M.textMuted }}>Ville</span><input value={legalForm.city} onChange={(e) => setLegalForm((f) => ({ ...f, city: e.target.value }))} className={inp} style={legalInpStyle} /></label>
                      <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Pays</span><input value={legalForm.country} onChange={(e) => setLegalForm((f) => ({ ...f, country: e.target.value }))} placeholder="France" className={inp} style={legalInpStyle} /></label>
                    </div>
                    <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Notes (facturation / légal)</span><textarea value={legalForm.notes} onChange={(e) => setLegalForm((f) => ({ ...f, notes: e.target.value }))} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[52px] w-full" style={legalInpStyle} /></label>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Scrollable form body */}
        <div className="min-h-0 max-h-[min(72vh,640px)] flex-1 overflow-y-auto overflow-x-hidden px-5 flex flex-col gap-3 pb-2 [scrollbar-gutter:stable] overscroll-contain">
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Nom de l'entreprise *</span><input value={form.company_name} onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))} className={inp} style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Site web</span><input value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} placeholder="https://…" className={inp} style={inpStyle} /></label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Téléphone</span><input inputMode="numeric" autoComplete="tel" placeholder="Chiffres uniquement (8–15)" value={form.primary_phone} onChange={(e) => setForm((f) => ({ ...f, primary_phone: filterPrimaryPhoneInput(e.target.value) }))} className={inp} style={inpStyle} /></label>
            <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Secteur</span><input value={form.sector} onChange={(e) => setForm((f) => ({ ...f, sector: e.target.value }))} className={inp} style={inpStyle} /></label>
          </div>
          {row.filtre === "non_contacte" && <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Infos complémentaires *</span><textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={4} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[100px] w-full" style={inpStyle} /></label>}
          {isPrometteurFiche && (
            <>
              <p className="text-[10px] font-bold uppercase m-0" style={{ color: M.textMuted }}>À closer</p>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={form.resume_premier_appel} onChange={(e) => setForm((f) => ({ ...f, resume_premier_appel: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px] w-full" style={inpStyle} /></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du deuxième appel</span><textarea value={form.resume_deuxieme_appel} onChange={(e) => setForm((f) => ({ ...f, resume_deuxieme_appel: e.target.value }))} rows={2} placeholder="Optionnel" className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px] w-full" style={inpStyle} /></label>
              <p className="text-[10px] font-bold uppercase m-0 mt-1" style={{ color: M.textMuted }}>Fiche de closing</p>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Problème évoqué * (ex. site, web app…)</span><textarea value={form.closing_probleme} onChange={(e) => setForm((f) => ({ ...f, closing_probleme: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px] w-full" style={inpStyle} /></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Niveau d&apos;urgence *</span><select value={form.closing_urgence} onChange={(e) => setForm((f) => ({ ...f, closing_urgence: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm outline-none w-full" style={inpStyle}>{CLOSING_URGENCE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Bon timing du rappel * (ex. jeudi matin…)</span><input value={form.closing_timing_rappel} onChange={(e) => setForm((f) => ({ ...f, closing_timing_rappel: e.target.value }))} className={inp} style={inpStyle} /></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Notes libres (optionnel)</span><textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px] w-full" style={inpStyle} /></label>
            </>
          )}
          {row.filtre === "recontacter" && (
            <>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={form.resume_premier_appel} onChange={(e) => setForm((f) => ({ ...f, resume_premier_appel: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px] w-full" style={inpStyle} /></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Information pour le second appel *</span><textarea value={form.info_second_appel} onChange={(e) => setForm((f) => ({ ...f, info_second_appel: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px] w-full" style={inpStyle} /></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Notes libres (optionnel)</span><textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px] w-full" style={inpStyle} /></label>
            </>
          )}
          {row.filtre === "leads_perdu" && (
            <>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={form.resume_premier_appel} onChange={(e) => setForm((f) => ({ ...f, resume_premier_appel: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px] w-full" style={inpStyle} /></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Complément (optionnel)</span><textarea value={form.resume_complement} onChange={(e) => setForm((f) => ({ ...f, resume_complement: e.target.value }))} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px] w-full" style={inpStyle} /></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Raison de la perte *</span><textarea value={form.raison_perte} onChange={(e) => setForm((f) => ({ ...f, raison_perte: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px] w-full" style={inpStyle} /></label>
              <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Notes libres (optionnel)</span><textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px] w-full" style={inpStyle} /></label>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-col gap-2 px-5 pt-3 pb-5 border-t" style={{ borderColor: M.borderSubtle }}>
          {err && <p className="text-[12px] m-0" style={{ color: "#f87171" }}>{err}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold" style={{ color: M.textMuted }}>Annuler</button>
            <button type="button" disabled={saving} onClick={() => void submit()} className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50" style={{ background: M.acc, color: M.onAcc }}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
