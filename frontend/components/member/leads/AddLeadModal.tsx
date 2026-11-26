"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { M } from "@/lib/member-theme";
import {
  filterPrimaryPhoneInput,
  validatePrimaryPhone,
} from "@/lib/member-client-legal-validate";
import {
  VALID_FILTRES,
  FILTRE_LABELS,
  CLOSING_URGENCE_OPTIONS,
  type MemberLeadFiltre,
} from "@/lib/member-leads-local";
import type { MemberClassementCreatePayload } from "@/lib/api";

type AddForm = {
  filtre: MemberLeadFiltre;
  company_name: string;
  url: string;
  primary_phone: string;
  sector: string;
  notes: string;
  resume_premier_appel: string;
  info_second_appel: string;
  resume_complement: string;
  raison_perte: string;
  resume_deuxieme_appel: string;
  closing_probleme: string;
  closing_urgence: string;
  closing_timing_rappel: string;
};

const emptyAddForm = (defaultFiltre: MemberLeadFiltre): AddForm => ({
  filtre: defaultFiltre,
  company_name: "",
  url: "",
  primary_phone: "",
  sector: "",
  notes: "",
  resume_premier_appel: "",
  info_second_appel: "",
  resume_complement: "",
  raison_perte: "",
  resume_deuxieme_appel: "",
  closing_probleme: "",
  closing_urgence: "faible",
  closing_timing_rappel: "",
});

export default function AddLeadModal({
  defaultFiltre,
  onClose,
  onSave,
}: {
  defaultFiltre: MemberLeadFiltre;
  onClose: () => void;
  onSave: (data: MemberClassementCreatePayload) => Promise<void>;
}) {
  const [form, setForm] = useState<AddForm>(() => emptyAddForm(defaultFiltre));
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(emptyAddForm(defaultFiltre));
  }, [defaultFiltre]);

  const submit = async () => {
    setErr(null);
    const name = form.company_name.trim();
    const notes = form.notes.trim();
    const r1 = form.resume_premier_appel.trim();
    const i2 = form.info_second_appel.trim();
    const rc = form.resume_complement.trim();
    const rp = form.raison_perte.trim();
    const r2 = form.resume_deuxieme_appel.trim();
    const cp = form.closing_probleme.trim();
    const ct = form.closing_timing_rappel.trim();
    const cu = form.closing_urgence;
    if (!name) { setErr("Le nom de l'entreprise est obligatoire."); return; }
    if (form.filtre === "non_contacte" && !notes) { setErr("Les infos complémentaires sont obligatoires."); return; }
    if (form.filtre === "prometteur") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!cp) { setErr("Le problème évoqué (fiche de closing) est obligatoire."); return; }
      if (!cu || !["faible", "modere", "fort"].includes(cu)) { setErr("Choisissez un niveau d'urgence."); return; }
      if (!ct) { setErr("Indiquez le bon timing du rappel."); return; }
    }
    if (form.filtre === "recontacter") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!i2) { setErr("L'information pour le second appel est obligatoire."); return; }
    }
    if (form.filtre === "leads_perdu") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!rp) { setErr("La raison de la perte est obligatoire."); return; }
    }
    const phoneErr = validatePrimaryPhone(form.primary_phone);
    if (phoneErr) { setErr(phoneErr); return; }
    setSaving(true);
    try {
      await onSave({ filtre: form.filtre, company_name: name, url: form.url.trim(), primary_phone: filterPrimaryPhoneInput(form.primary_phone), sector: form.sector.trim(), notes, resume_premier_appel: r1, info_second_appel: i2, resume_complement: rc, raison_perte: rp, resume_deuxieme_appel: r2, closing_probleme: cp, closing_urgence: cu, closing_timing_rappel: ct });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur à l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const inp = "rounded-lg border px-3 py-2 text-sm outline-none w-full";
  const inpStyle = { background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary };
  const lbl = "flex flex-col gap-1";
  const lblTxt = "text-[10px] font-bold uppercase";

  return (
    <Modal isOpen onClose={onClose} title="Ajouter une fiche" size="md" layer="top">
      <p className="text-[11px] leading-snug -mt-2" style={{ color: M.textMuted }}>
        Enregistré sur votre compte (serveur) — visible sur tous vos appareils.
      </p>
      <fieldset className="flex flex-col gap-2 border-0 p-0 m-0">
        <legend className={lblTxt} style={{ color: M.textMuted }}>Catégorie</legend>
        <div className="flex flex-col gap-1.5 mt-1">
          {VALID_FILTRES.map((id) => (
            <label key={id} className="flex items-center gap-2 cursor-pointer text-[13px]" style={{ color: M.textSecondary }}>
              <input type="radio" name="member-lead-filtre-add" checked={form.filtre === id} onChange={() => setForm((f) => ({ ...f, filtre: id }))} style={{ accentColor: M.acc }} />
              {FILTRE_LABELS[id]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={lbl}>
        <span className={lblTxt} style={{ color: M.textMuted }}>Nom de l'entreprise *</span>
        <input value={form.company_name} onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))} className={inp} style={inpStyle} />
      </label>
      <label className={lbl}>
        <span className={lblTxt} style={{ color: M.textMuted }}>Site web</span>
        <input value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} placeholder="https://…" className={inp} style={inpStyle} />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className={lbl}>
          <span className={lblTxt} style={{ color: M.textMuted }}>Téléphone</span>
          <input inputMode="numeric" autoComplete="tel" placeholder="Chiffres uniquement (8–15)" value={form.primary_phone} onChange={(e) => setForm((f) => ({ ...f, primary_phone: filterPrimaryPhoneInput(e.target.value) }))} className={inp} style={inpStyle} />
        </label>
        <label className={lbl}>
          <span className={lblTxt} style={{ color: M.textMuted }}>Secteur</span>
          <input value={form.sector} onChange={(e) => setForm((f) => ({ ...f, sector: e.target.value }))} className={inp} style={inpStyle} />
        </label>
      </div>
      {form.filtre === "non_contacte" && (
        <label className={lbl}>
          <span className={lblTxt} style={{ color: M.textMuted }}>Infos complémentaires *</span>
          <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={4} placeholder="Contexte, échanges, prochaines actions…" className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[100px]" style={inpStyle} />
        </label>
      )}
      {form.filtre === "prometteur" && (
        <>
          <p className="text-[10px] font-bold uppercase m-0" style={{ color: M.textMuted }}>À closer</p>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={form.resume_premier_appel} onChange={(e) => setForm((f) => ({ ...f, resume_premier_appel: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du deuxième appel</span><textarea value={form.resume_deuxieme_appel} onChange={(e) => setForm((f) => ({ ...f, resume_deuxieme_appel: e.target.value }))} rows={2} placeholder="Optionnel" className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px]" style={inpStyle} /></label>
          <p className="text-[10px] font-bold uppercase m-0 mt-1" style={{ color: M.textMuted }}>Fiche de closing</p>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Problème évoqué * (ex. site, web app…)</span><textarea value={form.closing_probleme} onChange={(e) => setForm((f) => ({ ...f, closing_probleme: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
          <label className={lbl}>
            <span className={lblTxt} style={{ color: M.textMuted }}>Niveau d&apos;urgence *</span>
            <select value={form.closing_urgence} onChange={(e) => setForm((f) => ({ ...f, closing_urgence: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm outline-none" style={inpStyle}>
              {CLOSING_URGENCE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Bon timing du rappel * (ex. jeudi matin…)</span><input value={form.closing_timing_rappel} onChange={(e) => setForm((f) => ({ ...f, closing_timing_rappel: e.target.value }))} className={inp} style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Notes libres (optionnel)</span><textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px]" style={inpStyle} /></label>
        </>
      )}
      {form.filtre === "recontacter" && (
        <>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={form.resume_premier_appel} onChange={(e) => setForm((f) => ({ ...f, resume_premier_appel: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Information pour le second appel *</span><textarea value={form.info_second_appel} onChange={(e) => setForm((f) => ({ ...f, info_second_appel: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
        </>
      )}
      {form.filtre === "leads_perdu" && (
        <>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={form.resume_premier_appel} onChange={(e) => setForm((f) => ({ ...f, resume_premier_appel: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Complément (optionnel)</span><textarea value={form.resume_complement} onChange={(e) => setForm((f) => ({ ...f, resume_complement: e.target.value }))} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px]" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Raison de la perte *</span><textarea value={form.raison_perte} onChange={(e) => setForm((f) => ({ ...f, raison_perte: e.target.value }))} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
        </>
      )}
      {err && <p className="text-[12px] m-0" style={{ color: "#f87171" }}>{err}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold" style={{ color: M.textMuted }}>Annuler</button>
        <button type="button" disabled={saving} onClick={() => void submit()} className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50" style={{ background: M.acc, color: M.onAcc }}>
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </Modal>
  );
}
