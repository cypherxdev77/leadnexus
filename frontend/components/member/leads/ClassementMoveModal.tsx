"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { M } from "@/lib/member-theme";
import {
  VALID_FILTRES,
  FILTRE_LABELS,
  CLOSING_URGENCE_OPTIONS,
  isMemberLeadFiltre,
  type MemberLeadFiltre,
} from "@/lib/member-leads-local";
import type { MemberClassementRow } from "@/lib/api";
import type { ClassementMovePayload } from "./modal-utils";

export type { ClassementMovePayload };

export default function ClassementMoveModal({
  row,
  onClose,
  onMoved,
}: {
  row: MemberClassementRow;
  onClose: () => void;
  onMoved: (newFiltre: MemberLeadFiltre, fields: ClassementMovePayload) => Promise<void>;
}) {
  const current: MemberLeadFiltre = isMemberLeadFiltre(row.filtre) ? row.filtre : "non_contacte";
  const [filtre, setFiltre] = useState<MemberLeadFiltre>(current);
  const [notesMove, setNotesMove] = useState(row.notes ?? "");
  const [resumePremierAppel, setResumePremierAppel] = useState(row.resume_premier_appel ?? "");
  const [infoSecondAppel, setInfoSecondAppel] = useState(row.info_second_appel ?? "");
  const [resumeComplement, setResumeComplement] = useState(row.resume_complement ?? "");
  const [raisonPerte, setRaisonPerte] = useState(row.raison_perte ?? "");
  const [resumeDeuxiemeAppel, setResumeDeuxiemeAppel] = useState(row.resume_deuxieme_appel ?? "");
  const [closingProbleme, setClosingProbleme] = useState(row.closing_probleme ?? "");
  const [closingUrgence, setClosingUrgence] = useState(row.closing_urgence || "faible");
  const [closingTimingRappel, setClosingTimingRappel] = useState(row.closing_timing_rappel ?? "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** Délégation vers le pool « Attente closing » (API dédiée, depuis « À closer » uniquement). */
  const [delegationNotes, setDelegationNotes] = useState("");

  const destinationFiltres: MemberLeadFiltre[] = (() => {
    const out: MemberLeadFiltre[] = [];
    for (const id of VALID_FILTRES) {
      out.push(id);
      if (id === "prometteur" && current === "prometteur") {
        out.push("attente_closing");
      }
    }
    return out;
  })();

  useEffect(() => {
    const c: MemberLeadFiltre = isMemberLeadFiltre(row.filtre) ? row.filtre : "non_contacte";
    setFiltre(c);
    setNotesMove(row.notes ?? "");
    setResumePremierAppel(row.resume_premier_appel ?? "");
    setInfoSecondAppel(row.info_second_appel ?? "");
    setResumeComplement(row.resume_complement ?? "");
    setRaisonPerte(row.raison_perte ?? "");
    setResumeDeuxiemeAppel(row.resume_deuxieme_appel ?? "");
    setClosingProbleme(row.closing_probleme ?? "");
    setClosingUrgence(row.closing_urgence || "faible");
    setClosingTimingRappel(row.closing_timing_rappel ?? "");
    setDelegationNotes("");
    setErr(null);
  }, [row]);

  const submit = async () => {
    setErr(null);
    if (filtre === current) { onClose(); return; }
    if (filtre === "attente_closing") {
      const dn = delegationNotes.trim();
      if (!dn) {
        setErr("Le contexte pour le pool attente closing est obligatoire.");
        return;
      }
      setSaving(true);
      try {
        await onMoved("attente_closing", {
          notes: notesMove.trim(),
          resume_premier_appel: resumePremierAppel.trim(),
          resume_deuxieme_appel: resumeDeuxiemeAppel.trim(),
          closing_probleme: closingProbleme.trim(),
          closing_urgence: closingUrgence,
          closing_timing_rappel: closingTimingRappel.trim(),
          info_second_appel: infoSecondAppel.trim(),
          resume_complement: resumeComplement.trim(),
          raison_perte: raisonPerte.trim(),
          delegation_notes: dn,
        });
        onClose();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Erreur.");
      } finally {
        setSaving(false);
      }
      return;
    }
    const r1 = resumePremierAppel.trim();
    const i2 = infoSecondAppel.trim();
    const rc = resumeComplement.trim();
    const rp = raisonPerte.trim();
    const n = notesMove.trim();
    const r2 = resumeDeuxiemeAppel.trim();
    const cp = closingProbleme.trim();
    const ct = closingTimingRappel.trim();
    const cu = closingUrgence;
    if (filtre === "non_contacte" && !n) { setErr("Les infos complémentaires sont obligatoires pour cette catégorie."); return; }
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
    setSaving(true);
    try {
      await onMoved(filtre, { notes: n, resume_premier_appel: r1, resume_deuxieme_appel: r2, closing_probleme: cp, closing_urgence: cu, closing_timing_rappel: ct, info_second_appel: i2, resume_complement: rc, raison_perte: rp });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur.");
    } finally {
      setSaving(false);
    }
  };

  const inpStyle = { background: M.elevated, borderColor: M.borderDefault, color: M.textPrimary };
  const lbl = "flex flex-col gap-1";
  const lblTxt = "text-[10px] font-bold uppercase";

  return (
    <Modal isOpen onClose={onClose} title="Changer de catégorie" size="md" layer="top">
      <p className="text-[11px] leading-snug -mt-2" style={{ color: M.textMuted }}>
        <strong style={{ color: M.textSecondary }}>{row.company_name?.trim() || "Fiche"}</strong> — choisissez la catégorie de destination.
      </p>
      <fieldset className="flex flex-col gap-2 border-0 p-0 m-0">
        <legend className={lblTxt} style={{ color: M.textMuted }}>Catégorie</legend>
        <div className="flex flex-col gap-1.5 mt-1">
          {destinationFiltres.map((id) => (
            <label key={id} className="flex items-center gap-2 cursor-pointer text-[13px]" style={{ color: M.textSecondary }}>
              <input type="radio" name="classement-move-filtre" checked={filtre === id} onChange={() => setFiltre(id)} style={{ accentColor: M.acc }} />
              {FILTRE_LABELS[id]}
            </label>
          ))}
        </div>
      </fieldset>
      {filtre === "non_contacte" && <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Infos complémentaires *</span><textarea value={notesMove} onChange={(e) => setNotesMove(e.target.value)} rows={4} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[100px]" style={inpStyle} /></label>}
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
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Bon timing du rappel * (ex. jeudi matin…)</span><input value={closingTimingRappel} onChange={(e) => setClosingTimingRappel(e.target.value)} className="rounded-lg border px-3 py-2 text-sm outline-none w-full" style={inpStyle} /></label>
          <label className={lbl}><span className={lblTxt} style={{ color: M.textMuted }}>Notes libres (optionnel)</span><textarea value={notesMove} onChange={(e) => setNotesMove(e.target.value)} rows={2} className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[60px]" style={inpStyle} /></label>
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
      {filtre === "attente_closing" && (
        <label className={lbl}>
          <span className={lblTxt} style={{ color: M.textMuted }}>
            Contexte pour le pool attente closing *
          </span>
          <p className="text-[11px] m-0 mb-1 leading-snug" style={{ color: M.textMuted }}>
            Décrivez l’échange et le contexte pour l’équipe closing (produit, objections, prochaine étape…).
          </p>
          <textarea
            value={delegationNotes}
            onChange={(e) => setDelegationNotes(e.target.value)}
            rows={5}
            className="rounded-lg border px-3 py-2 text-sm outline-none resize-y min-h-[120px]"
            style={inpStyle}
          />
        </label>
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
