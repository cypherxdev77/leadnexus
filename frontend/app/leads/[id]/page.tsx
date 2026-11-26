"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import useSWR from "swr";
import { leadsApi, tagsApi, categoriesApi, aiAgentApi } from "@/lib/api";
import type { Lead, Tag, CategoryFlat, AiAnalysis } from "@/lib/types";
import { formatDate, getDisplaySynthesis, phoneToTelHref } from "@/lib/utils";
import { T, statusToLabel } from "@/lib/theme";
import { ScorePill, StatusPill, Btn } from "@/components/ui";
import { Icons } from "@/components/ui/icons";

/** Extrait le corps email affichable depuis un body potentiellement stocké en JSON. */
function getDisplayEmailBody(body: string | null): string {
  if (!body || !body.trim()) return "";
  const t = body.trim();
  if (t.startsWith("{") && (t.includes('"body"') || t.includes("body"))) {
    try {
      const parsed = JSON.parse(t) as { subject?: string; body?: string };
      if (parsed.body && typeof parsed.body === "string") return parsed.body;
    } catch {
      const m = t.match(/"body"\s*:\s*"((?:[^"\\]|\\.)*)"/s);
      if (m?.[1]) return m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
    }
  }
  return body;
}

const inputCls = "w-full rounded-md border px-3 py-2 text-sm outline-none";
const inputStyle = { background: T.bg3, borderColor: T.b2, color: T.t1 };

function InfoRow({ label, value }: { label: string; value: React.ReactNode | string | null }) {
  if (value == null || value === "") return null;
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: T.t3 }}>{label}</p>
      <p className="text-sm leading-relaxed break-words" style={{ color: T.t2 }}>{value}</p>
    </div>
  );
}

export default function LeadDetailPage() {
  const routeParams = useParams();
  const id = typeof routeParams?.id === "string" ? routeParams.id : "";
  const router = useRouter();
  const { data: lead, mutate, isLoading } = useSWR<Lead>(
    id ? `lead-${id}` : null,
    () => leadsApi.get(Number(id))
  );
  const { data: allTags } = useSWR<Tag[]>("all-tags", tagsApi.list);
  const { data: flatCats } = useSWR<CategoryFlat[]>("categories-flat", categoriesApi.flat);
  const { data: analysis, mutate: mutateAnalysis, isLoading: analysisLoading } = useSWR<AiAnalysis | null>(
    lead ? `ai-analysis-${lead.id}` : null,
    () => aiAgentApi.getResultOptional(lead!.id),
    { revalidateOnFocus: false }
  );
  const [notes, setNotes] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  const [catLoading, setCatLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedHooks, setCopiedHooks] = useState(false);
  const [favLoading, setFavLoading] = useState(false);

  if (!id) return <div className="text-center py-10" style={{ color: T.t3 }}>Chargement…</div>;
  if (isLoading) return <div className="text-center py-10" style={{ color: T.t3 }}>Chargement…</div>;
  if (!lead) return <div className="text-center py-10" style={{ color: T.redText }}>Lead introuvable</div>;

  const handleToggleFavorite = async () => {
    setFavLoading(true);
    try {
      await leadsApi.toggleFavorite(lead.id, !lead.is_favorite);
      await mutate();
    } finally {
      setFavLoading(false);
    }
  };

  const handleAddTag = async (tagId: number) => {
    const tag = allTags?.find((t) => t.id === tagId);
    const mn = allTags?.find((t) => t.slug === "manual_no_reply")?.id;
    const mr = allTags?.find((t) => t.slug === "manual_replied")?.id;
    if (tag && mn != null && mr != null) {
      if (tag.slug === "manual_no_reply" && lead.tags.some((t) => t.slug === "manual_replied")) {
        await leadsApi.removeTag(lead.id, mr);
      }
      if (tag.slug === "manual_replied" && lead.tags.some((t) => t.slug === "manual_no_reply")) {
        await leadsApi.removeTag(lead.id, mn);
      }
    }
    await leadsApi.addTag(lead.id, tagId);
    await mutate();
  };
  const handleRemoveTag = async (tagId: number) => { await leadsApi.removeTag(lead.id, tagId); await mutate(); };
  const handleSaveNotes = async () => { await leadsApi.update(lead.id, { notes }); setEditingNotes(false); await mutate(); };
  const handleStatusChange = async (newStatus: string) => {
    await leadsApi.update(lead.id, { status: newStatus });
    if (newStatus !== "ct") {
      const mn = allTags?.find((t) => t.slug === "manual_no_reply")?.id;
      const mr = allTags?.find((t) => t.slug === "manual_replied")?.id;
      if (mn != null && lead.tags.some((t) => t.slug === "manual_no_reply")) await leadsApi.removeTag(lead.id, mn);
      if (mr != null && lead.tags.some((t) => t.slug === "manual_replied")) await leadsApi.removeTag(lead.id, mr);
    }
    await mutate();
  };
  const handleDelete = async () => {
    if (!confirm("Supprimer définitivement ce lead ?")) return;
    await leadsApi.delete(lead.id);
    router.push("/leads");
  };

  const leadTagIds = new Set(lead.tags.map((t) => t.id));
  const isManualFollowTag = (slug: string) => slug === "manual_no_reply" || slug === "manual_replied";
  const availableTagsManual =
    (allTags ?? []).filter((t) => isManualFollowTag(t.slug) && !leadTagIds.has(t.id));
  const availableTagsAuto =
    (allTags ?? []).filter(
      (t) => t.is_auto && !isManualFollowTag(t.slug) && !leadTagIds.has(t.id)
    );
  const availableTagsManualOther =
    (allTags ?? []).filter(
      (t) => !t.is_auto && !isManualFollowTag(t.slug) && !leadTagIds.has(t.id)
    );
  const canAddAnyTag =
    availableTagsManual.length > 0 ||
    availableTagsAuto.length > 0 ||
    availableTagsManualOther.length > 0;

  const handleCategoryChange = async (catId: string) => {
    setCatLoading(true);
    try {
      await leadsApi.update(lead.id, { category_id: catId ? Number(catId) : null });
      await mutate();
    } finally {
      setCatLoading(false);
    }
  };

  const handleRunAnalysis = async () => {
    setAnalyzing(true);
    try {
      await aiAgentApi.analyzeOne(lead.id);
      await mutateAnalysis();
    } finally {
      setAnalyzing(false);
    }
  };

  const copyDraftEmail = () => {
    if (!analysis?.email_subject && !analysis?.email_body) return;
    const body = getDisplayEmailBody(analysis.email_body ?? null);
    const text = `Objet : ${analysis.email_subject ?? ""}\n\n${body}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const copyCallHooks = () => {
    const hooks = analysis?.call_hooks ?? [];
    if (hooks.length === 0) return;
    const text = hooks.map((h, i) => `${i + 1}. ${h}`).join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopiedHooks(true);
      setTimeout(() => setCopiedHooks(false), 2000);
    });
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-4">
      <div
        className="rounded-xl border p-5"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold font-syne" style={{ color: T.t1 }}>
              {lead.company_name ?? "—"}
            </h2>
            <a
              href={lead.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm hover:opacity-90"
              style={{ color: T.acc }}
            >
              {lead.url}
            </a>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleToggleFavorite}
              disabled={favLoading}
              title={lead.is_favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
              className="w-8 h-8 flex items-center justify-center rounded-md border transition-all hover:opacity-90 disabled:opacity-50"
              style={{
                background: lead.is_favorite ? "#f59e0b22" : T.bg3,
                borderColor: lead.is_favorite ? "#f59e0b" : T.b2,
                color: lead.is_favorite ? "#f59e0b" : T.t3,
              }}
            >
              {lead.is_favorite ? Icons.starFilled : Icons.starEmpty}
            </button>
            <StatusPill status={lead.status} />
            <select
              key={lead.status}
              defaultValue={lead.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="text-xs rounded-md border px-2 py-1"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            >
              {["nc", "ct", "pm", "rdv", "kol"].map((s) => (
                <option key={s} value={s}>{statusToLabel(s)}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-4 text-sm">
          <ScorePill score={lead.quality_score} />
          <span style={{ color: T.b3 }}>|</span>
          <span style={{ color: T.t2 }}>{lead.sector ?? "Secteur inconnu"}</span>
          <span style={{ color: T.b3 }}>|</span>
          <span style={{ color: T.t2 }}>{lead.country ?? "Pays inconnu"}</span>
        </div>
      </div>

      <div
        className="rounded-xl border p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <InfoRow label="Email principal" value={lead.primary_email} />
        <InfoRow
          label="Téléphone"
          value={
            lead.primary_phone
              ? (() => {
                  const href = phoneToTelHref(lead.primary_phone!);
                  return href ? (
                    <a href={href} className="hover:underline" style={{ color: T.acc }}>
                      {lead.primary_phone}
                    </a>
                  ) : (
                    lead.primary_phone
                  );
                })()
              : null
          }
        />
        <InfoRow label="Adresse" value={lead.address} />
        <InfoRow label="Emails additionnels" value={lead.emails?.join(", ") || null} />
        <InfoRow label="Téléphones" value={lead.phones?.join(", ") || null} />
        <InfoRow label="Technologies" value={lead.detected_tech?.join(", ") || null} />
        {Object.entries(lead.social_links || {}).map(([k, v]) => (
          <InfoRow key={k} label={k} value={<a href={v} target="_blank" rel="noopener noreferrer" className="hover:opacity-90 underline underline-offset-2" style={{ color: T.t2 }}>{v}</a>} />
        ))}
      </div>

      {/* ── Catégorie ─────────────────────────────────────────────── */}
      <div
        className="rounded-xl border p-5 flex items-center gap-4"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <div className="shrink-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>
            Catégorie
          </p>
          {lead.category ? (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: lead.category.color }} />
              <span className="text-sm font-medium" style={{ color: T.t1 }}>{lead.category.name}</span>
            </div>
          ) : (
            <span className="text-sm" style={{ color: T.t3 }}>Non classifié</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <select
            value={lead.category?.id ?? ""}
            onChange={(e) => handleCategoryChange(e.target.value)}
            disabled={catLoading}
            className="w-full max-w-xs rounded-md border px-2 py-1.5 text-sm outline-none"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
          >
            <option value="">— Aucune catégorie —</option>
            {flatCats?.map((c) => (
              <option key={c.id} value={c.id}>
                {"  ".repeat(c.depth)}{c.depth > 0 ? "↳ " : ""}{c.name}
              </option>
            ))}
          </select>
        </div>
        {catLoading && <span className="text-xs" style={{ color: T.t3 }}>Enregistrement…</span>}
      </div>

      {/* ── Tags ──────────────────────────────────────────────────── */}
      <div
        className="rounded-xl border p-5"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <h3 className="font-syne font-bold text-[13px] mb-3" style={{ color: T.t1 }}>Tags</h3>
        <p className="text-[11px] mb-2 leading-snug" style={{ color: T.t3 }}>
          <strong style={{ color: T.t2 }}>Suivi contact manuel</strong> : sans réponse / a répondu (exclusifs).{" "}
          Les autres groupes servent à la qualification (secteur, pays, tech…) ou aux tags manuels (calling…).
        </p>
        <div className="flex flex-wrap gap-2 mb-3">
          {lead.tags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-medium border"
              style={{ backgroundColor: tag.color + "25", color: tag.color, borderColor: tag.color + "40" }}
            >
              {tag.name}
              <button type="button" onClick={() => handleRemoveTag(tag.id)} className="hover:opacity-70 ml-0.5">×</button>
            </span>
          ))}
          {lead.tags.length === 0 && <span className="text-sm" style={{ color: T.t3 }}>Aucun tag</span>}
        </div>
        {canAddAnyTag && (
          <select
            onChange={(e) => {
              if (e.target.value) handleAddTag(Number(e.target.value));
              e.target.value = "";
            }}
            className={`${inputCls} max-w-md`}
            style={inputStyle}
          >
            <option value="">+ Ajouter un tag</option>
            {availableTagsManual.length > 0 && (
              <optgroup label="Suivi contact manuel">
                {availableTagsManual.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
            )}
            {availableTagsAuto.length > 0 && (
              <optgroup label="Qualification auto (secteur, pays, score…)">
                {availableTagsAuto.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
            )}
            {availableTagsManualOther.length > 0 && (
              <optgroup label="Manuels (calling, …)">
                {availableTagsManualOther.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        )}
      </div>

      <div
        className="rounded-xl border p-5"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-syne font-bold text-[13px]" style={{ color: T.t1 }}>Notes</h3>
          {!editingNotes && (
            <button
              type="button"
              onClick={() => { setNotes(lead.notes ?? ""); setEditingNotes(true); }}
              className="text-xs hover:opacity-90"
              style={{ color: T.acc }}
            >
              Modifier
            </button>
          )}
        </div>
        {editingNotes ? (
          <div className="space-y-2">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className={`${inputCls} resize-none`}
              style={inputStyle}
            />
            <div className="flex gap-2 justify-end">
              <Btn onClick={() => setEditingNotes(false)}>Annuler</Btn>
              <Btn variant="primary" onClick={handleSaveNotes}>Sauvegarder</Btn>
            </div>
          </div>
        ) : (
          <p className="text-sm" style={{ color: T.t2 }}>{lead.notes ?? "Aucune note"}</p>
        )}
      </div>

      {/* ── Analyse IA & brouillon email ─────────────────────────────────────── */}
      <div
        className="rounded-xl border p-5"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <h3 className="font-syne font-bold text-[13px] mb-3 flex items-center gap-2" style={{ color: T.t1 }}>
          <span className="opacity-80">🤖</span> Analyse IA & brouillon
        </h3>
        {analysisLoading ? (
          <p className="text-sm py-4" style={{ color: T.t3 }}>Chargement…</p>
        ) : !analysis ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm" style={{ color: T.t2 }}>
              Aucune analyse IA pour ce lead. Lancez une analyse pour générer une synthèse, des accroches d’appel (création / refonte site web) et un brouillon d’email.
            </p>
            <Btn variant="primary" onClick={handleRunAnalysis} disabled={analyzing}>
              {analyzing ? "Analyse en cours…" : "Lancer l’analyse IA"}
            </Btn>
          </div>
        ) : analysis.status === "running" ? (
          <p className="text-sm py-2" style={{ color: T.orangeText }}>Analyse en cours…</p>
        ) : analysis.status === "error" ? (
          <div className="rounded-lg border px-3 py-2" style={{ background: T.redBg, borderColor: T.redText + "44" }}>
            <p className="text-[11px] font-semibold" style={{ color: T.redText }}>Erreur</p>
            <p className="text-sm mt-0.5" style={{ color: T.t2 }}>{analysis.error_message ?? "Erreur inconnue"}</p>
            <Btn variant="primary" style={{ marginTop: "0.5rem" }} onClick={handleRunAnalysis} disabled={analyzing}>Relancer l’analyse</Btn>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {analysis.synthesis && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Synthèse</p>
                <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: T.t2 }}>
                  {getDisplaySynthesis(analysis.synthesis)}
                </p>
              </div>
            )}
            {analysis.issues?.length > 0 && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Points d’attention</p>
                <ul className="list-disc list-inside text-sm space-y-0.5" style={{ color: T.t2 }}>
                  {analysis.issues.map((issue, i) => (
                    <li key={i}>{issue}</li>
                  ))}
                </ul>
              </div>
            )}
            {(analysis.call_hooks?.length ?? 0) > 0 && (
              <div
                className="rounded-lg border p-3"
                style={{ background: T.bg1, borderColor: T.acc + "55" }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: T.acc }}>
                      Accroches appel (site web)
                    </p>
                    <p className="text-[11px] mt-0.5 leading-snug" style={{ color: T.t3 }}>
                      Pour ouvrir l’échange sur la vitrine, le parcours visiteurs ou une refonte — pas d’autre produit que le web.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyCallHooks}
                    className="text-xs px-2 py-1 rounded border shrink-0 hover:opacity-90"
                    style={{ borderColor: T.acc + "88", color: T.acc }}
                  >
                    {copiedHooks ? "✓ Copié" : "Copier les accroches"}
                  </button>
                </div>
                <ol className="list-decimal list-inside space-y-2 text-sm leading-relaxed" style={{ color: T.t2 }}>
                  {(analysis.call_hooks ?? []).map((hook, i) => (
                    <li key={i} className="pl-0.5">{hook}</li>
                  ))}
                </ol>
              </div>
            )}
            {analysis.email_skipped ? (
              <div className="rounded-lg border px-3 py-2 flex items-start gap-2" style={{ background: T.orangeBg, borderColor: T.orangeText + "44" }}>
                <span style={{ color: T.orangeText }}>⚠</span>
                <div>
                  <p className="text-[11px] font-semibold" style={{ color: T.orangeText }}>Email non généré — adresse ignorée</p>
                  {analysis.email_skip_reason && (
                    <p className="text-xs mt-0.5" style={{ color: T.t2 }}>{analysis.email_skip_reason}</p>
                  )}
                </div>
              </div>
            ) : (analysis.email_subject || analysis.email_body) ? (
              <div className="rounded-lg border p-3" style={{ background: T.bg3, borderColor: T.b2 }}>
                <p className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Brouillon email</p>
                {analysis.email_subject && (
                  <p className="text-[12px] font-semibold mb-2" style={{ color: T.acc }}>Objet : {analysis.email_subject}</p>
                )}
                <pre className="text-[12px] leading-relaxed whitespace-pre-wrap font-sans mb-2" style={{ color: T.t2 }}>
                  {getDisplayEmailBody(analysis.email_body ?? null) || "—"}
                </pre>
                <button
                  type="button"
                  onClick={copyDraftEmail}
                  className="text-xs px-2 py-1 rounded border hover:opacity-90"
                  style={{ borderColor: T.b2, color: T.acc }}
                >
                  {copied ? "✓ Copié" : "Copier le brouillon"}
                </button>
              </div>
            ) : null}
            <div className="flex gap-2 pt-1">
              <Btn variant="secondary" onClick={handleRunAnalysis} disabled={analyzing}>
                {analyzing ? "En cours…" : "Relancer l’analyse"}
              </Btn>
              <a href="/ai-agent" className="text-xs self-center" style={{ color: T.acc }}>Voir tous les résultats IA</a>
            </div>
          </div>
        )}
      </div>

      <div
        className="rounded-lg border p-4 text-xs flex flex-wrap gap-4"
        style={{ background: T.bg3, borderColor: T.b1, color: T.t3 }}
      >
        <span>Créé: {formatDate(lead.created_at)}</span>
        <span>Scrapé: {formatDate(lead.scraped_at)}</span>
        <span>Source: {lead.is_manual ? "Manuel" : "Scraping"}</span>
      </div>

      <div className="flex justify-end gap-3">
        <Btn variant="danger" icon={Icons.trash} onClick={handleDelete}>
          Supprimer
        </Btn>
      </div>
    </div>
  );
}
