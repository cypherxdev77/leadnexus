"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { M } from "@/lib/member-theme";
import { phoneToTelHref } from "@/lib/utils";
import { VALID_FILTRES, FILTRE_LABELS, CLOSING_URGENCE_OPTIONS, type MemberLeadFiltre } from "@/lib/member-leads-local";
import type { MemberClassementCreatePayload } from "@/lib/api";
import type { Lead } from "@/lib/types";
import { apiLeadPhone } from "./modal-utils";

export default function ClassifyFromApiModal({
  lead,
  onClose,
  onSave,
}: {
  lead: Lead;
  onClose: () => void;
  onSave: (data: MemberClassementCreatePayload) => Promise<void>;
}) {
  const [filtre, setFiltre] = useState<MemberLeadFiltre>("non_contacte");
  const [notes, setNotes] = useState("");
  const [resumePremierAppel, setResumePremierAppel] = useState("");
  const [infoSecondAppel, setInfoSecondAppel] = useState("");
  const [resumeComplement, setResumeComplement] = useState("");
  const [raisonPerte, setRaisonPerte] = useState("");
  const [resumeDeuxiemeAppel, setResumeDeuxiemeAppel] = useState("");
  const [closingProbleme, setClosingProbleme] = useState("");
  const [closingUrgence, setClosingUrgence] = useState("faible");
  const [closingTimingRappel, setClosingTimingRappel] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const phone = apiLeadPhone(lead) || "—";

  const submit = async () => {
    setErr(null);
    const n = notes.trim();
    const r1 = resumePremierAppel.trim();
    const i2 = infoSecondAppel.trim();
    const rc = resumeComplement.trim();
    const rp = raisonPerte.trim();
    const r2 = resumeDeuxiemeAppel.trim();
    const cp = closingProbleme.trim();
    const ct = closingTimingRappel.trim();
    const cu = closingUrgence;
    if (filtre === "non_contacte" && !n) { setErr("Les infos complémentaires sont obligatoires."); return; }
    if (filtre === "prometteur") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!cp) { setErr("Le problème évoqué (fiche de closing) est obligatoire."); return; }
      if (!cu || !["faible", "modere", "fort"].includes(cu)) { setErr("Choisissez un niveau d'urgence."); return; }
      if (!ct) { setErr("Indiquez le bon timing du rappel."); return; }
    }
    if (filtre === "recontacter") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!i2) { setErr("L'information pour le second appel est obligatoire."); return; }
    }
    if (filtre === "leads_perdu") {
      if (!r1) { setErr("Le résumé du premier appel est obligatoire."); return; }
      if (!rp) { setErr("La raison de la perte est obligatoire."); return; }
    }
    const company = lead.company_name?.trim() || (lead.url?.trim() ? lead.url.trim() : "") || `Lead #${lead.id}`;
    setSaving(true);
    try {
      await onSave({ filtre, company_name: company, url: lead.url ?? "", primary_phone: apiLeadPhone(lead), sector: lead.sector?.trim() ?? "", notes: n, resume_premier_appel: r1, info_second_appel: i2, resume_complement: rc, raison_perte: rp, resume_deuxieme_appel: r2, closing_probleme: cp, closing_urgence: cu, closing_timing_rappel: ct, source_lead_id: lead.id });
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
    <Modal isOpen onClose={onClose} title="Classer ce lead" size="md" layer="top">
      <p className="text-[11px] leading-snug -mt-2" style={{ color: M.textMuted }}>
        La fiche sera enregistrée dans votre classement (synchronisé sur tous vos appareils), avec la catégorie choisie.
      </p>
      <div className="rounded-lg border px-3 py-2.5 text-[12px] space-y-1.5" style={{ borderColor: M.borderDefault, background: M.elevated }}>
        <div className="font-semibold" style={{ color: M.textPrimary }}>{lead.company_name?.trim() || "—"}</div>
        {lead.url?.trim() && <a href={lead.url} target="_blank" rel="noopener noreferrer" className="break-all block hover:underline" style={{ color: M.acc }}>{lead.url}</a>}
        <div style={{ color: M.textSecondary }}>
          <span className="text-[10px] font-bold uppercase mr-1" style={{ color: M.textMuted }}>Tél.</span>
          {phone !== "—" ? <a href={phoneToTelHref(phone) ?? "#"} className="hover:underline">{phone}</a> : "—"}
        </div>
        <div style={{ color: M.textSecondary }}>
          <span className="text-[10px] font-bold uppercase mr-1" style={{ color: M.textMuted }}>Secteur</span>
          {lead.sector?.trim() || "—"}
        </div>
      </div>
      <fieldset className="flex flex-col gap-2 border-0 p-0 m-0">
        <legend className={lblTxt} style={{ color: M.textMuted }}>Catégorie</legend>
        <div className="flex flex-col gap-1.5 mt-1">
          {VALID_FILTRES.map((id) => (
            <label key={id} className="flex items-center gap-2 cursor-pointer text-[13px]" style={{ color: M.textSecondary }}>
              <input type="radio" name="classify-api-filtre" checked={filtre === id} onChange={() => setFiltre(id)} style={{ accentColor: M.acc }} />
              {FILTRE_LABELS[id]}
            </label>
          ))}
        </div>
      </fieldset>
      {filtre === "non_contacte" && (
        <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Infos complémentaires *</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Contexte, échanges, prochaines actions…" className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[100px]" style={inpStyle} /></label>
      )}
      {filtre === "prometteur" && (
        <>
          <p className="text-[10px] font-bold uppercase m-0" style={{ color: M.textMuted }}>À closer</p>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={resumePremierAppel} onChange={(e) => setResumePremierAppel(e.target.value)} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du deuxième appel</span><textarea value={resumeDeuxiemeAppel} onChange={(e) => setResumeDeuxiemeAppel(e.target.value)} rows={2} placeholder="Optionnel" className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px]" style={inpStyle} /></label>
          <p className="text-[10px] font-bold uppercase m-0 mt-1" style={{ color: M.textMuted }}>Fiche de closing</p>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Problème évoqué * (ex. site, web app…)</span><textarea value={closingProbleme} onChange={(e) => setClosingProbleme(e.target.value)} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
          <label className={lbl}>
            <span className={lblTxt} style={{ color: M.textMuted }}>Niveau d&apos;urgence *</span>
            <select value={closingUrgence} onChange={(e) => setClosingUrgence(e.target.value)} className="rounded-lg border px-3 py-2 text-sm outline-none" style={inpStyle}>
              {CLOSING_URGENCE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Bon timing du rappel * (ex. jeudi matin…)</span><input value={closingTimingRappel} onChange={(e) => setClosingTimingRappel(e.target.value)} className={inp} style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Notes libres (optionnel)</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px]" style={inpStyle} /></label>
        </>
      )}
      {filtre === "recontacter" && (
        <>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={resumePremierAppel} onChange={(e) => setResumePremierAppel(e.target.value)} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Information pour le second appel *</span><textarea value={infoSecondAppel} onChange={(e) => setInfoSecondAppel(e.target.value)} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
        </>
      )}
      {filtre === "leads_perdu" && (
        <>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Résumé du premier appel *</span><textarea value={resumePremierAppel} onChange={(e) => setResumePremierAppel(e.target.value)} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Complément (optionnel)</span><textarea value={resumeComplement} onChange={(e) => setResumeComplement(e.target.value)} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px]" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Raison de la perte *</span><textarea value={raisonPerte} onChange={(e) => setRaisonPerte(e.target.value)} rows={3} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[80px]" style={inpStyle} /></label>
        </>
      )}
      {err && <p className="text-[12px] m-0" style={{ color: "#f87171" }}>{err}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold" style={{ color: M.textMuted }}>Annuler</button>
        <button type="button" disabled={saving} onClick={() => void submit()} className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50" style={{ background: M.acc, color: M.onAcc }}>
          {saving ? "Enregistrement…" : "Enregistrer dans le classement"}
        </button>
      </div>
    </Modal>
  );
}
