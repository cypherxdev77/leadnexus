"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Link from "next/link";
import { adminMemberClassementApi, type AdminMemberClassificationRow } from "@/lib/api";
import MemberCrmIntegrationModal from "@/components/member/MemberCrmIntegrationModal";
import { hasAnyClientLegal, normalizeClientLegal } from "@/lib/member-client-legal";
import { phoneToTelHref } from "@/lib/utils";
import { FILTRE_LABELS, type MemberLeadFiltre, filtreBadgeLabel, closingUrgenceLabel } from "@/lib/member-leads-local";
import { T } from "@/lib/theme";
import { roleLabelFr } from "@/lib/admin-activity-snapshot";

function FieldBlock({
  label,
  children,
  empty,
}: {
  label: string;
  children: ReactNode;
  empty?: boolean;
}) {
  if (empty) return null;
  return (
    <div className="min-w-0">
      <p className="text-[9px] font-bold uppercase tracking-wide mb-0.5" style={{ color: T.t3 }}>
        {label}
      </p>
      <div className="text-[12px] leading-relaxed whitespace-pre-wrap break-words rounded-md px-2 py-1.5 border" style={{ borderColor: T.b1, background: T.bg1, color: T.t2 }}>
        {children}
      </div>
    </div>
  );
}

function hasText(s: string | null | undefined): boolean {
  return Boolean(s && String(s).trim());
}

function ClientLegalAdminSection({ clientLegal }: { clientLegal: AdminMemberClassificationRow["client_legal"] }) {
  const n = normalizeClientLegal(clientLegal);
  const has = hasAnyClientLegal(n);
  const telFacturationHref = hasText(n.phone) ? phoneToTelHref(n.phone) : null;
  return (
    <div className="rounded-lg border p-3 space-y-3" style={{ borderColor: T.b1, background: T.bg1 }}>
      <p className="text-[10px] font-bold uppercase" style={{ color: T.acc }}>
        Informations légales & facturation (client)
      </p>
      {has ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FieldBlock label="SIRET" empty={!hasText(n.siret)}>
            {n.siret}
          </FieldBlock>
          <FieldBlock label="SIREN" empty={!hasText(n.siren)}>
            {n.siren}
          </FieldBlock>
          <FieldBlock label="N° TVA intracommunautaire" empty={!hasText(n.vat_number)}>
            {n.vat_number}
          </FieldBlock>
          <FieldBlock label="Forme juridique" empty={!hasText(n.legal_form)}>
            {n.legal_form}
          </FieldBlock>
          <FieldBlock label="Raison sociale / dénomination (facturation)" empty={!hasText(n.company_legal_name)}>
            {n.company_legal_name}
          </FieldBlock>
          <FieldBlock label="Prénom (contact)" empty={!hasText(n.first_name)}>
            {n.first_name}
          </FieldBlock>
          <FieldBlock label="Nom (contact)" empty={!hasText(n.last_name)}>
            {n.last_name}
          </FieldBlock>
          {hasText(n.email) ? (
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-wide mb-0.5" style={{ color: T.t3 }}>
                E-mail (facturation)
              </p>
              <div className="text-[12px] leading-relaxed rounded-md px-2 py-1.5 border" style={{ borderColor: T.b1, background: T.bg1, color: T.t2 }}>
                <a href={`mailto:${encodeURIComponent(n.email)}`} className="underline break-all" style={{ color: T.acc }}>
                  {n.email}
                </a>
              </div>
            </div>
          ) : null}
          {hasText(n.phone) ? (
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-wide mb-0.5" style={{ color: T.t3 }}>
                Téléphone (facturation)
              </p>
              <div className="text-[12px] leading-relaxed rounded-md px-2 py-1.5 border" style={{ borderColor: T.b1, background: T.bg1, color: T.t2 }}>
                {telFacturationHref ? (
                  <a href={telFacturationHref} className="underline" style={{ color: T.acc }}>
                    {n.phone}
                  </a>
                ) : (
                  <span>{n.phone}</span>
                )}
              </div>
            </div>
          ) : null}
          <FieldBlock label="Adresse ligne 1" empty={!hasText(n.address_line1)}>
            {n.address_line1}
          </FieldBlock>
          <FieldBlock label="Adresse ligne 2" empty={!hasText(n.address_line2)}>
            {n.address_line2}
          </FieldBlock>
          <FieldBlock label="Code postal" empty={!hasText(n.postal_code)}>
            {n.postal_code}
          </FieldBlock>
          <FieldBlock label="Ville" empty={!hasText(n.city)}>
            {n.city}
          </FieldBlock>
          <FieldBlock label="Pays" empty={!hasText(n.country)}>
            {n.country}
          </FieldBlock>
          <FieldBlock label="Notes (facturation / légal)" empty={!hasText(n.notes)}>
            {n.notes}
          </FieldBlock>
        </div>
      ) : (
        <p className="text-[12px] m-0" style={{ color: T.t3 }}>
          Aucune donnée légale / facturation saisie sur cette fiche.
        </p>
      )}
    </div>
  );
}

function crmStatusLabel(st: string | undefined): string {
  const s = st ?? "none";
  if (s === "pending") return "Demande CRM en attente";
  if (s === "sent") return "Envoyé au CRM";
  if (s === "realignement") return "Réalignement (closer)";
  if (s === "revoked") return "Envoi révoqué (closer)";
  return "Pas de demande CRM";
}

export default function AdminMemberClassificationCards({
  rows,
  onRefresh,
}: {
  rows: AdminMemberClassificationRow[];
  onRefresh?: () => void;
}) {
  const [crmRow, setCrmRow] = useState<AdminMemberClassificationRow | null>(null);
  const [realignRow, setRealignRow] = useState<AdminMemberClassificationRow | null>(null);
  const [realignMsg, setRealignMsg] = useState("");
  const [realignBusy, setRealignBusy] = useState(false);
  const [realignErr, setRealignErr] = useState<string | null>(null);
  const [revokeRow, setRevokeRow] = useState<AdminMemberClassificationRow | null>(null);
  const [revokeMsg, setRevokeMsg] = useState("");
  const [revokeForceNoCrm, setRevokeForceNoCrm] = useState(false);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [revokeErr, setRevokeErr] = useState<string | null>(null);

  if (rows.length === 0) {
    return (
      <p className="text-sm py-6 text-center" style={{ color: T.t3 }}>
        Aucune fiche pour ces filtres.
      </p>
    );
  }

  return (
    <>
      {crmRow ? (
        <MemberCrmIntegrationModal
          row={{
            id: crmRow.id,
            company_name: crmRow.company_name,
            url: crmRow.url,
            primary_phone: crmRow.primary_phone,
            source_lead_id: crmRow.source_lead_id,
            client_legal: crmRow.client_legal,
            setter_email: crmRow.user_email,
            closer_email:
              crmRow.assigned_closer_id != null && crmRow.assigned_closer_id === crmRow.user_id
                ? crmRow.user_email
                : (crmRow.assigned_closer_email ?? null),
            filtre: crmRow.filtre,
            notes: crmRow.notes,
            sector: crmRow.sector,
            delegation_notes: crmRow.delegation_notes,
            resume_premier_appel: crmRow.resume_premier_appel,
            info_second_appel: crmRow.info_second_appel,
            resume_complement: crmRow.resume_complement,
            closing_probleme: crmRow.closing_probleme,
            closing_urgence: crmRow.closing_urgence,
            closing_timing_rappel: crmRow.closing_timing_rappel,
          }}
          onClose={() => setCrmRow(null)}
          classificationIdToMarkSent={crmRow.id}
          onAfterMarkSent={() => onRefresh?.()}
        />
      ) : null}
      {realignRow ? (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 overflow-y-auto"
          style={{ background: "rgba(0,0,0,0.65)" }}
          role="dialog"
          aria-modal="true"
          onClick={() => !realignBusy && setRealignRow(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border p-5 flex flex-col gap-3 my-8 shadow-xl"
            style={{ borderColor: T.b1, background: T.bg2 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-syne font-bold text-base m-0" style={{ color: T.t1 }}>
              Réalignement — éléments manquants
            </h2>
            <p className="text-[12px] m-0" style={{ color: T.t3 }}>
              Message visible par le closer sur sa fiche. Il pourra mettre à jour la fiche puis redemander l’envoi CRM.
            </p>
            <textarea
              value={realignMsg}
              onChange={(e) => setRealignMsg(e.target.value)}
              rows={6}
              className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
              style={{ borderColor: T.b1, background: T.bg3, color: T.t2 }}
              placeholder="Ex. SIRET manquant, email facturation…"
            />
            {realignErr ? (
              <p className="text-[12px] m-0" style={{ color: "#f87171" }}>
                {realignErr}
              </p>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={realignBusy}
                onClick={() => setRealignRow(null)}
                className="rounded-lg px-4 py-2 text-sm font-semibold border"
                style={{ borderColor: T.b1, color: T.t3 }}>
                Annuler
              </button>
              <button
                type="button"
                disabled={realignBusy || !realignMsg.trim()}
                onClick={() => {
                  setRealignErr(null);
                  setRealignBusy(true);
                  void adminMemberClassementApi
                    .crmRealignement(realignRow.id, realignMsg.trim())
                    .then(() => {
                      setRealignRow(null);
                      setRealignMsg("");
                      onRefresh?.();
                    })
                    .catch((e) => setRealignErr(e instanceof Error ? e.message : String(e)))
                    .finally(() => setRealignBusy(false));
                }}
                className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-40"
                style={{ background: "#b45309", color: "#fff" }}
              >
                {realignBusy ? "Envoi…" : "Envoyer au closer"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {revokeRow ? (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 overflow-y-auto"
          style={{ background: "rgba(0,0,0,0.65)" }}
          role="dialog"
          aria-modal="true"
          onClick={() => !revokeBusy && setRevokeRow(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border p-5 flex flex-col gap-3 my-8 shadow-xl"
            style={{ borderColor: T.b1, background: T.bg2 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-syne font-bold text-base m-0" style={{ color: T.t1 }}>
              Révoquer l’envoi CRM
            </h2>
            <p className="text-[12px] m-0" style={{ color: T.t3 }}>
              Le contact sera supprimé dans CrmNexus (si les identifiants sont connus). Le closer verra votre message et
              pourra redemander un envoi après correction.
            </p>
            {!revokeRow.crm_external_contact_id?.trim() || !revokeRow.crm_external_company_id?.trim() ? (
              <label className="flex items-start gap-2 text-[12px] cursor-pointer" style={{ color: T.t2 }}>
                <input
                  type="checkbox"
                  checked={revokeForceNoCrm}
                  onChange={(e) => setRevokeForceNoCrm(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Forcer sans appeler le CRM (aucun identifiant contact/entreprise en base — suppression manuelle dans
                  CrmNexus si besoin).
                </span>
              </label>
            ) : null}
            <textarea
              value={revokeMsg}
              onChange={(e) => setRevokeMsg(e.target.value)}
              rows={6}
              className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
              style={{ borderColor: T.b1, background: T.bg3, color: T.t2 }}
              placeholder="Ex. Doublon, mauvaise entreprise cible, données à corriger…"
            />
            {revokeErr ? (
              <p className="text-[12px] m-0" style={{ color: "#f87171" }}>
                {revokeErr}
              </p>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={revokeBusy}
                onClick={() => setRevokeRow(null)}
                className="rounded-lg px-4 py-2 text-sm font-semibold border"
                style={{ borderColor: T.b1, color: T.t3 }}>
                Annuler
              </button>
              <button
                type="button"
                disabled={revokeBusy || !revokeMsg.trim()}
                onClick={() => {
                  setRevokeErr(null);
                  setRevokeBusy(true);
                  void adminMemberClassementApi
                    .crmRevokeSent(revokeRow.id, {
                      message: revokeMsg.trim(),
                      force_without_crm_delete: revokeForceNoCrm,
                    })
                    .then(() => {
                      setRevokeRow(null);
                      setRevokeMsg("");
                      setRevokeForceNoCrm(false);
                      onRefresh?.();
                    })
                    .catch((e) => setRevokeErr(e instanceof Error ? e.message : String(e)))
                    .finally(() => setRevokeBusy(false));
                }}
                className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-40"
                style={{ background: "#991b1b", color: "#fff" }}
              >
                {revokeBusy ? "Révocation…" : "Révoquer"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-4">
      {rows.map((r) => {
        const catLabel = FILTRE_LABELS[r.filtre as MemberLeadFiltre] ?? filtreBadgeLabel(r.filtre);
        const isPm = r.filtre === "prometteur";
        const poolShared = isPm && !r.assigned_closer_id;

        return (
          <article
            key={r.id}
            className="rounded-xl border overflow-hidden flex flex-col gap-3 p-4"
            style={{ borderColor: T.b1, background: T.bg2 }}
          >
            <header className="flex flex-wrap items-start justify-between gap-2 border-b pb-3" style={{ borderColor: T.b1 }}>
              <div className="min-w-0">
                <p className="font-syne font-bold text-base" style={{ color: T.t1 }}>
                  {r.company_name?.trim() || "Sans nom d’entreprise"}
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: T.t3 }}>
                  Fiche classement #{r.id}
                  {r.source_lead_id != null ? (
                    <>
                      {" · "}
                      <Link href={`/leads/${r.source_lead_id}`} className="font-semibold underline" style={{ color: T.acc }}>
                        Lead base #{r.source_lead_id}
                      </Link>
                    </>
                  ) : (
                    <span> · Pas de lien base (saisie manuelle)</span>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 justify-end">
                <span className="text-[10px] font-bold uppercase px-2 py-1 rounded" style={{ background: T.bg3, color: T.acc }}>
                  {catLabel}
                </span>
                <span
                  className="text-[10px] font-bold uppercase px-2 py-1 rounded border"
                  style={{
                    borderColor: T.b1,
                    color:
                      r.crm_export_status === "pending"
                        ? "#fbbf24"
                        : r.crm_export_status === "sent"
                          ? "#4ade80"
                          : r.crm_export_status === "realignement"
                            ? "#fb923c"
                            : r.crm_export_status === "revoked"
                              ? "#f87171"
                              : T.t3,
                    background: T.bg1,
                  }}
                  title="Workflow envoi CrmNexus"
                >
                  {crmStatusLabel(r.crm_export_status)}
                </span>
                {r.deleted_at ? (
                  <span className="text-[10px] font-bold uppercase px-2 py-1 rounded" style={{ background: "#3f1a1a", color: "#f87171" }}>
                    Fiche supprimée
                  </span>
                ) : (
                  <span className="text-[10px] font-bold uppercase px-2 py-1 rounded" style={{ background: "#0d2e1a", color: "#6dc48a" }}>
                    Active
                  </span>
                )}
                <button
                  type="button"
                  disabled={Boolean(r.deleted_at)}
                  title={r.deleted_at ? "Fiche supprimée — envoi CRM désactivé" : "Créer un lead dans CrmNexus (réservé admin)"}
                  onClick={() => setCrmRow(r)}
                  className="text-[10px] font-bold uppercase px-2 py-1 rounded border transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ borderColor: T.acc, color: T.acc, background: T.bg1 }}
                >
                  Envoyer CrmNexus
                </button>
                {r.crm_export_status === "pending" && !r.deleted_at ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRealignRow(r);
                      setRealignMsg("");
                      setRealignErr(null);
                    }}
                    className="text-[10px] font-bold uppercase px-2 py-1 rounded border transition-opacity hover:opacity-90"
                    style={{ borderColor: "#fb923c", color: "#fb923c", background: T.bg1 }}
                  >
                    Réalignement
                  </button>
                ) : null}
                {r.crm_export_status === "sent" && !r.deleted_at ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRevokeRow(r);
                      setRevokeMsg("");
                      setRevokeErr(null);
                      setRevokeForceNoCrm(
                        !r.crm_external_contact_id?.trim() || !r.crm_external_company_id?.trim(),
                      );
                    }}
                    className="text-[10px] font-bold uppercase px-2 py-1 rounded border transition-opacity hover:opacity-90"
                    style={{ borderColor: "#f87171", color: "#f87171", background: T.bg1 }}
                  >
                    Révoquer envoi
                  </button>
                ) : null}
              </div>
            </header>

            {r.crm_realignement_message?.trim() && r.crm_export_status === "realignement" ? (
              <div className="rounded-lg border px-3 py-2 text-[12px]" style={{ borderColor: "#9a3412", background: "#1c1917", color: "#fdba74" }}>
                <p className="text-[10px] font-bold uppercase m-0 mb-1" style={{ color: "#fb923c" }}>
                  Révision demandée (dernier message admin)
                </p>
                <p className="m-0 whitespace-pre-wrap">{r.crm_realignement_message}</p>
              </div>
            ) : null}
            {r.crm_realignement_message?.trim() && r.crm_export_status === "revoked" ? (
              <div className="rounded-lg border px-3 py-2 text-[12px]" style={{ borderColor: "#7f1d1d", background: "#1c1917", color: "#fecaca" }}>
                <p className="text-[10px] font-bold uppercase m-0 mb-1" style={{ color: "#f87171" }}>
                  Envoi CRM révoqué — consigne pour le closer
                </p>
                <p className="m-0 whitespace-pre-wrap">{r.crm_realignement_message}</p>
              </div>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg border p-3 space-y-2" style={{ borderColor: T.b1, background: T.bg3 }}>
                <p className="text-[10px] font-bold uppercase" style={{ color: T.acc }}>
                  Propriétaire de la fiche
                </p>
                <p className="text-sm font-semibold" style={{ color: T.t1 }}>
                  {r.user_name}
                </p>
                {r.owner_email_prefix?.trim() ? (
                  <p className="text-[11px]" style={{ color: T.t2 }}>
                    <span style={{ color: T.t3 }}>Identifiant (e-mail) : </span>
                    {r.owner_email_prefix}
                  </p>
                ) : null}
                <p className="text-[11px]" style={{ color: T.t3 }}>
                  {r.user_email} · #{r.user_id}
                </p>
                <p className="text-[11px]">
                  <span style={{ color: T.t3 }}>Rôle : </span>
                  <span style={{ color: T.t2 }}>{r.owner_role?.trim() ? r.owner_role : roleLabelFr(r.user_role)}</span>
                </p>
              </div>

              <div className="rounded-lg border p-3 space-y-2" style={{ borderColor: T.b1, background: T.bg3 }}>
                <p className="text-[10px] font-bold uppercase" style={{ color: T.acc }}>
                  {isPm ? "Closer (prometteur)" : "Closer"}
                </p>
                {isPm ? (
                  poolShared ? (
                    <p className="text-sm" style={{ color: T.t2 }}>
                      <strong style={{ color: T.t1 }}>Pool partagé</strong> — aucun closer n’a encore réservé cette fiche. Les closers éligibles la voient dans leur liste « À closer ».
                    </p>
                  ) : (
                    <>
                      <p className="text-sm font-semibold" style={{ color: T.t1 }}>
                        {r.assigned_closer_name ?? "—"}
                      </p>
                      <p className="text-[11px]" style={{ color: T.t3 }}>
                        {r.assigned_closer_email ?? ""}
                        {r.assigned_closer_id != null ? ` · #${r.assigned_closer_id}` : ""}
                      </p>
                    </>
                  )
                ) : (
                  <p className="text-[12px]" style={{ color: T.t3 }}>
                    Réservé aux fiches « À closer ». Ici : catégorie « {catLabel} » — suivi par le setter / propriétaire ci-dessus.
                  </p>
                )}
              </div>
            </div>

            {r.filtre === "attente_closing" &&
            (Boolean(r.delegated_by_email_prefix?.trim()) || Boolean(r.delegated_at)) ? (
              <div className="rounded-lg border p-3 space-y-1" style={{ borderColor: T.b1, background: T.bg1 }}>
                <p className="text-[10px] font-bold uppercase m-0" style={{ color: T.acc }}>
                  Délégation « attente closing »
                </p>
                <p className="text-[12px] m-0" style={{ color: T.t2 }}>
                  {r.delegated_by_email_prefix?.trim() ? (
                    <>
                      Par <strong style={{ color: T.t1 }}>{r.delegated_by_email_prefix.trim()}</strong>
                      {r.delegated_by_role ? (
                        <>
                          {" "}
                          <span style={{ color: T.t3 }}>({r.delegated_by_role})</span>
                        </>
                      ) : null}
                    </>
                  ) : (
                    <span style={{ color: T.t3 }}>Auteur non renseigné</span>
                  )}
                </p>
                {r.delegated_at ? (
                  <p className="text-[10px] m-0" style={{ color: T.t3 }}>
                    {fmtIso(r.delegated_at)}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FieldBlock label="Téléphone" empty={!hasText(r.primary_phone)}>
                {r.primary_phone}
              </FieldBlock>
              <FieldBlock label="Secteur" empty={!hasText(r.sector)}>
                {r.sector}
              </FieldBlock>
            </div>
            {hasText(r.url) ? (
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wide mb-0.5" style={{ color: T.t3 }}>
                  Site / URL
                </p>
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-[12px] break-all underline" style={{ color: T.acc }}>
                  {r.url}
                </a>
              </div>
            ) : null}

            <FieldBlock label="Notes générales" empty={!hasText(r.notes)}>
              {r.notes}
            </FieldBlock>

            <ClientLegalAdminSection clientLegal={r.client_legal} />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <FieldBlock label="1er appel — compte-rendu" empty={!hasText(r.resume_premier_appel)}>
                {r.resume_premier_appel}
              </FieldBlock>
              <FieldBlock label="2e appel / infos" empty={!hasText(r.info_second_appel)}>
                {r.info_second_appel}
              </FieldBlock>
              <FieldBlock label="Complément" empty={!hasText(r.resume_complement)}>
                {r.resume_complement}
              </FieldBlock>
              <FieldBlock label="Raison perte" empty={!hasText(r.raison_perte)}>
                {r.raison_perte}
              </FieldBlock>
              <FieldBlock label="2e appel (closing) — synthèse" empty={!hasText(r.resume_deuxieme_appel)}>
                {r.resume_deuxieme_appel}
              </FieldBlock>
            </div>

            <div className="rounded-lg border p-3 space-y-3" style={{ borderColor: T.b1, background: T.bg1 }}>
              <p className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                Closing (closer)
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <FieldBlock label="Problème / objection" empty={!hasText(r.closing_probleme)}>
                  {r.closing_probleme}
                </FieldBlock>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wide mb-0.5" style={{ color: T.t3 }}>
                    Urgence perçue
                  </p>
                  <p className="text-[12px]" style={{ color: T.t2 }}>
                    {hasText(r.closing_urgence) ? closingUrgenceLabel(r.closing_urgence) : "—"}
                  </p>
                </div>
                <FieldBlock label="Timing / rappel" empty={!hasText(r.closing_timing_rappel)}>
                  {r.closing_timing_rappel}
                </FieldBlock>
              </div>
            </div>

            <footer className="flex flex-wrap gap-4 text-[10px] pt-1" style={{ color: T.t3 }}>
              <span>
                Création : {fmtIso(r.created_at)}
              </span>
              <span>
                Dernière mise à jour : {fmtIso(r.updated_at)}
              </span>
            </footer>
          </article>
        );
      })}
      </div>
    </>
  );
}

function fmtIso(iso: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
