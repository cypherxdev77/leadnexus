"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { campaignsApi } from "@/lib/api";
import type { CampaignAiStats } from "@/lib/types";
import { T } from "@/lib/theme";
import { Btn, LeadSelector } from "@/components/ui";

const TEMPLATE_VARS = ["{{company_name}}", "{{primary_email}}", "{{country}}", "{{sector}}", "{{score}}", "{{url}}"];

const DEFAULT_TEMPLATE = `<h2>Bonjour {{company_name}},</h2>

<p>Nous avons trouvé votre entreprise dans le secteur <strong>{{sector}}</strong>.</p>

<p>Nous aimerions vous proposer nos services.</p>

<p>Cordialement,<br/>L'équipe Code Nexus — https://codenexus.fr</p>`;

const inputCls = "w-full rounded-md border px-3 py-2 text-sm outline-none";
const inputStyle = { background: T.bg3, borderColor: T.b2, color: T.t1 };

/* ── Sélecteur de mode ──────────────────────────────────────────────────────── */
function ModeCard({
  selected,
  onClick,
  icon,
  title,
  description,
  badge,
  badgeColor,
}: {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
  badge?: string;
  badgeColor?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex-1 rounded-xl border-2 p-4 text-left transition-all hover:opacity-90 flex flex-col gap-2"
      style={{
        borderColor: selected ? T.acc : T.b1,
        background: selected ? T.acc + "11" : T.bg3,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xl">{icon}</span>
        {badge && (
          <span
            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
            style={{ background: (badgeColor ?? T.acc) + "22", color: badgeColor ?? T.acc }}
          >
            {badge}
          </span>
        )}
      </div>
      <p className="font-syne font-bold text-[13px]" style={{ color: selected ? T.acc : T.t1 }}>
        {title}
      </p>
      <p className="text-[11.5px] leading-relaxed" style={{ color: T.t3 }}>
        {description}
      </p>
    </button>
  );
}

/* ── Section IA ─────────────────────────────────────────────────────────────── */
function AiStatsPanel({ stats }: { stats: CampaignAiStats | undefined }) {
  if (!stats) return (
    <div className="rounded-xl border p-5 flex items-center justify-center h-32" style={{ background: T.bg2, borderColor: T.b1 }}>
      <span className="text-sm" style={{ color: T.t3 }}>Chargement des stats IA…</span>
    </div>
  );

  const hasReady = stats.ready_to_send > 0;

  return (
    <div className="rounded-xl border p-5 flex flex-col gap-4" style={{ background: T.bg2, borderColor: T.b1 }}>
      <div>
        <p className="font-syne font-bold text-[13px] mb-1" style={{ color: T.t1 }}>
          🤖 Leads analysés par l'Agent IA
        </p>
        <p className="text-[12px]" style={{ color: T.t3 }}>
          La campagne enverra les brouillons personnalisés générés par l'IA, uniquement aux leads déjà analysés avec un email valide.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3" style={{ minWidth: 0 }}>
        <div className="rounded-lg p-3 text-center" style={{ background: T.bg3, border: `1px solid ${T.b2}` }}>
          <p className="text-xl font-bold font-mono" style={{ color: T.acc }}>{stats.total_analyzed}</p>
          <p className="text-[10px] uppercase tracking-wider mt-0.5" style={{ color: T.t3 }}>Analysés</p>
        </div>
        <div className="rounded-lg p-3 text-center" style={{ background: T.bg3, border: `1px solid ${T.b2}` }}>
          <p className="text-xl font-bold font-mono" style={{ color: T.greenText }}>{stats.ready_to_send}</p>
          <p className="text-[10px] uppercase tracking-wider mt-0.5" style={{ color: T.t3 }}>Prêts à envoyer</p>
        </div>
        <div className="rounded-lg p-3 text-center" style={{ background: T.bg3, border: `1px solid ${T.b2}` }}>
          <p className="text-xl font-bold font-mono" style={{ color: T.orangeText }}>{stats.skipped}</p>
          <p className="text-[10px] uppercase tracking-wider mt-0.5" style={{ color: T.t3 }}>Emails ignorés</p>
        </div>
      </div>
      {!hasReady && (
        <div
          className="rounded-lg border px-4 py-3 text-[12.5px]"
          style={{ background: T.orangeBg, borderColor: T.orangeText + "44", color: T.orangeText }}
        >
          ⚠ Aucun lead n'a encore de brouillon IA valide. Lancez d'abord l'Agent IA depuis la page{" "}
          <a href="/ai-agent" className="underline font-semibold">Agent IA</a>.
        </div>
      )}
      {hasReady && (
        <div
          className="rounded-lg border px-4 py-3 text-[12.5px]"
          style={{ background: T.greenBg, borderColor: T.greenText + "44", color: T.greenText }}
        >
          ✓ {stats.ready_to_send} email{stats.ready_to_send > 1 ? "s" : ""} personnalisé{stats.ready_to_send > 1 ? "s" : ""} prêt{stats.ready_to_send > 1 ? "s" : ""} à être envoyé{stats.ready_to_send > 1 ? "s" : ""}.
          Chaque destinataire recevra son brouillon unique généré par l'IA.
        </div>
      )}
    </div>
  );
}

/* ── Page principale ─────────────────────────────────────────────────────────── */
export default function NewCampaignPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"template" | "ai" | "selection">("template");
  const [selectedLeadIds, setSelectedLeadIds] = useState<number[]>([]);
  const [form, setForm] = useState({
    name: "",
    subject: "Proposition de partenariat — {{company_name}}",
    body_template: DEFAULT_TEMPLATE,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const { data: aiStats } = useSWR<CampaignAiStats>(
    mode === "ai" ? "campaign-ai-stats" : null,
    campaignsApi.aiStats,
    { revalidateOnFocus: true }
  );

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const insertVar = (v: string) => setForm((f) => ({ ...f, body_template: f.body_template + v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const campaign = await campaignsApi.create({
        name: form.name,
        subject: mode !== "template" ? "_ai_draft_" : form.subject,
        body_template: mode !== "template" ? "_ai_draft_" : form.body_template,
        mode,
        lead_ids: selectedLeadIds.length > 0 ? selectedLeadIds : [],
      });
      router.push(`/campaigns/${campaign.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur");
    } finally {
      setLoading(false);
    }
  };

  const previewHtml = form.body_template
    .replace(/\{\{company_name\}\}/g, "Boulangerie Martin")
    .replace(/\{\{primary_email\}\}/g, "contact@boulangerie-martin.fr")
    .replace(/\{\{country\}\}/g, "France")
    .replace(/\{\{sector\}\}/g, "restauration")
    .replace(/\{\{score\}\}/g, "8.5")
    .replace(/\{\{url\}\}/g, "https://boulangerie-martin.fr");

  const canSubmit = (() => {
    if (!form.name.trim()) return false;
    if (mode === "ai") return (aiStats?.ready_to_send ?? 0) > 0;
    if (mode === "selection") return selectedLeadIds.length > 0;
    return form.subject.trim() && form.body_template.trim();
  })();

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-4">
      <h2 className="font-syne font-bold text-lg" style={{ color: T.t1 }}>
        Nouvelle campagne
      </h2>

      {error && (
        <div className="rounded-md px-4 py-2 text-sm border" style={{ background: T.redBg, borderColor: T.redText + "55", color: T.redText }}>
          {error}
        </div>
      )}

      {/* ── Sélecteur de mode ──────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-3">
        <ModeCard
          selected={mode === "template"}
          onClick={() => setMode("template")}
          icon="📝"
          title="Template"
          description="Email générique avec variables. Cible les leads selon des filtres (secteur, pays…)."
          badge="Classique"
          badgeColor={T.blueText}
        />
        <ModeCard
          selected={mode === "ai"}
          onClick={() => setMode("ai")}
          icon="🤖"
          title="Agent IA"
          description="Brouillons personnalisés générés par l'IA. Chaque lead reçoit un email unique basé sur l'analyse de son site."
          badge="IA"
          badgeColor={T.acc}
        />
        <ModeCard
          selected={mode === "selection"}
          onClick={() => setMode("selection")}
          icon="🎯"
          title="Sélection"
          description="Choisissez manuellement les leads à cibler. Recherchez, filtrez et cochez les leads souhaités."
          badge="Manuel"
          badgeColor={T.greenText}
        />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* ── Nom (commun aux deux modes) ─────────────────────────────────── */}
        <div className="rounded-xl border p-5" style={{ background: T.bg2, borderColor: T.b1 }}>
          <label className="block text-sm font-medium mb-1" style={{ color: T.t2 }}>
            Nom de la campagne <span style={{ color: T.redText }}>*</span>
          </label>
          <input
            required
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder={mode === "ai" ? "Ex : Prospection IA — Mai 2026" : "Ex : Prospection restaurateurs"}
            className={inputCls}
            style={inputStyle}
          />
        </div>

        {/* ── Mode template ────────────────────────────────────────────────── */}
        {mode === "template" && (
          <>
            <div className="rounded-xl border p-5 flex flex-col gap-4" style={{ background: T.bg2, borderColor: T.b1 }}>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: T.t2 }}>
                  Sujet <span style={{ color: T.redText }}>*</span>
                </label>
                <input
                  required
                  value={form.subject}
                  onChange={(e) => set("subject", e.target.value)}
                  className={inputCls}
                  style={inputStyle}
                />
              </div>
            </div>

            <div className="rounded-xl border p-5" style={{ background: T.bg2, borderColor: T.b1 }}>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium" style={{ color: T.t2 }}>Template HTML</label>
                <button type="button" onClick={() => setShowPreview(!showPreview)} className="text-xs hover:opacity-90" style={{ color: T.acc }}>
                  {showPreview ? "Masquer" : "Aperçu"}
                </button>
              </div>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {TEMPLATE_VARS.map((v) => (
                  <button key={v} type="button" onClick={() => insertVar(v)}
                    className="text-xs rounded border px-2 py-0.5 font-mono hover:opacity-90"
                    style={{ background: T.bg3, borderColor: T.b2, color: T.acc }}>
                    {v}
                  </button>
                ))}
              </div>
              {showPreview ? (
                <div className="rounded border p-4 text-sm min-h-40 bg-white text-slate-900" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              ) : (
                <textarea value={form.body_template} onChange={(e) => set("body_template", e.target.value)}
                  rows={12} className={`${inputCls} font-mono resize-y`} style={inputStyle} />
              )}
            </div>
          </>
        )}

        {/* ── Mode IA ──────────────────────────────────────────────────────── */}
        {mode === "ai" && <AiStatsPanel stats={aiStats} />}

        {/* ── Mode sélection manuelle ──────────────────────────────────────── */}
        {mode === "selection" && (
          <div className="rounded-xl border p-5 flex flex-col gap-3" style={{ background: T.bg2, borderColor: T.b1 }}>
            <div>
              <p className="font-syne font-bold text-[13px] mb-1" style={{ color: T.t1 }}>
                🎯 Leads sélectionnés ({selectedLeadIds.length})
              </p>
              <p className="text-[12px]" style={{ color: T.t3 }}>
                Recherchez et sélectionnez les leads à inclure dans cette campagne. Les leads déjà contactés sont indiqués.
                Les brouillons IA seront utilisés si disponibles, sinon le template par défaut.
              </p>
            </div>
            <LeadSelector
              selectedIds={selectedLeadIds}
              onChange={setSelectedLeadIds}
              requireEmail
              placeholder="Rechercher un lead (nom, email, URL, secteur)…"
            />
            {selectedLeadIds.length === 0 && (
              <p className="text-[12px]" style={{ color: T.orangeText }}>
                ⚠ Sélectionnez au moins un lead pour créer la campagne.
              </p>
            )}
          </div>
        )}

        <div className="flex gap-3 justify-end">
          <Btn type="button" onClick={() => router.back()}>Annuler</Btn>
          <Btn type="submit" variant="primary" disabled={loading || !canSubmit}>
            {loading
            ? "Création…"
            : mode === "ai"
            ? "Créer la campagne IA"
            : mode === "selection"
            ? `Créer la campagne (${selectedLeadIds.length} leads)`
            : "Créer la campagne"}
          </Btn>
        </div>
      </form>
    </div>
  );
}
