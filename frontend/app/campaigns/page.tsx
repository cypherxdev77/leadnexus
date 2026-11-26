"use client";

import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { campaignsApi } from "@/lib/api";
import type { EmailCampaign } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { T } from "@/lib/theme";
import { StatBlock, StatusPill, IconBtn } from "@/components/ui";
import { Icons } from "@/components/ui/icons";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";

const inputCls = "w-full rounded-md border px-3 py-2 text-sm outline-none";
const inputStyle = { background: T.bg3, borderColor: T.b2, color: T.t1 };

export default function CampaignsPage() {
  const { phase, retry } = useAdminPageAccess();
  const { data: campaigns, mutate } = useSWR<EmailCampaign[]>("campaigns", campaignsApi.list);
  const [testOpen, setTestOpen] = useState(false);
  const [testForm, setTestForm] = useState({ to: "", subject: "Test LeadNexus", body: "Bonjour,\n\nCeci est un email de test envoyé depuis LeadNexus.\n\nCordialement,\nL'équipe Code Nexus — https://codenexus.fr" });
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const handleStart = async (id: number) => { await campaignsApi.start(id); await mutate(); };
  const handlePause = async (id: number) => { await campaignsApi.pause(id); await mutate(); };
  const handleDelete = async (id: number) => {
    if (!confirm("Supprimer cette campagne ?")) return;
    await campaignsApi.delete(id);
    await mutate();
  };

  const handleTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestLoading(true);
    setTestResult(null);
    try {
      const res = await campaignsApi.testEmail(testForm.to, testForm.subject, testForm.body);
      setTestResult({ ok: true, message: res.message });
    } catch (err: unknown) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : "Erreur inconnue" });
    } finally {
      setTestLoading(false);
    }
  };

  const totalRecipients = campaigns?.reduce((a, c) => a + c.total_recipients, 0) ?? 0;

  return (
    <AdminPageGate phase={phase} onRetry={retry}>
    <div className="flex flex-col gap-4">
      {/* ── Section test email ─────────────────────────────────────────────── */}
      <div className="rounded-xl border overflow-hidden" style={{ background: T.bg2, borderColor: T.b1 }}>
        <button
          type="button"
          onClick={() => { setTestOpen((o) => !o); setTestResult(null); }}
          className="w-full flex items-center gap-3 px-4 py-3 hover:opacity-90 transition-opacity"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: T.bg3, border: `1px solid ${T.b2}`, color: T.acc }}>
            <svg width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path d="M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z" />
            </svg>
          </div>
          <div className="flex-1 text-left">
            <div className="font-syne font-bold text-[13px]" style={{ color: T.t1 }}>Test d'envoi email</div>
            <div className="text-[11px] mt-0.5" style={{ color: T.t3 }}>Envoyer un email de test via ProtonMail pour vérifier la configuration SMTP</div>
          </div>
          <svg
            width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
            className="transition-transform shrink-0"
            style={{ color: T.t3, transform: testOpen ? "rotate(180deg)" : "rotate(0deg)" }}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        {testOpen && (
          <form onSubmit={handleTestEmail} className="border-t px-4 py-4 flex flex-col gap-3" style={{ borderColor: T.b1 }}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Email de réception</label>
                <input
                  required type="email"
                  value={testForm.to}
                  onChange={(e) => setTestForm((f) => ({ ...f, to: e.target.value }))}
                  placeholder="votre@email.com"
                  className={inputCls}
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Objet</label>
                <input
                  required
                  value={testForm.subject}
                  onChange={(e) => setTestForm((f) => ({ ...f, subject: e.target.value }))}
                  className={inputCls}
                  style={inputStyle}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Contenu</label>
              <textarea
                required rows={5}
                value={testForm.body}
                onChange={(e) => setTestForm((f) => ({ ...f, body: e.target.value }))}
                className={`${inputCls} resize-none font-mono`}
                style={inputStyle}
              />
            </div>
            {testResult && (
              <div
                className="rounded-md border px-3 py-2 text-[12.5px]"
                style={{
                  background: testResult.ok ? T.greenBg : T.redBg,
                  borderColor: testResult.ok ? T.greenText + "44" : T.redText + "44",
                  color: testResult.ok ? T.greenText : T.redText,
                }}
              >
                {testResult.ok ? "✓ " : "✕ "}{testResult.message}
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={testLoading}
                className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold hover:opacity-90 disabled:opacity-50"
                style={{ background: T.acc, color: "#0a0a0a" }}
              >
                {testLoading ? "Envoi…" : "Envoyer le test"}
              </button>
            </div>
          </form>
        )}
      </div>

      <div
        className="rounded-xl border p-4 flex items-center gap-3"
        style={{ background: T.bg2, borderColor: T.acc + "33" }}
      >
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: T.accDim, border: `1px solid ${T.acc}33`, color: T.acc }}
        >
          {Icons.camp}
        </div>
        <div>
          <div className="font-syne font-bold text-[13.5px]" style={{ color: T.t1 }}>
            Campagnes d&apos;emailing
          </div>
          <div className="text-[11.5px] mt-0.5" style={{ color: T.t3 }}>
            Créez des séquences automatisées pour contacter vos leads qualifiés.
          </div>
        </div>
        <span
          className="ml-auto px-2.5 py-1 rounded text-[10.5px] font-bold uppercase"
          style={{ background: T.orangeBg, border: `1px solid ${T.orange}55`, color: T.orangeText }}
        >
          Actif
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <StatBlock label="Campagnes" value={String(campaigns?.length ?? 0)} sub="Créées" />
        <StatBlock label="Destinataires" value={String(totalRecipients)} sub="Total" />
        <StatBlock label="Taux ouverture" value="—" sub="Pas de données" />
        <StatBlock label="Réponses" value="—" sub="Pas de données" />
      </div>

      <div
        className="rounded-xl border overflow-hidden"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <div
          className="px-4 py-3 border-b font-syne font-bold text-[13px] flex justify-between items-center"
          style={{ borderColor: T.b1, color: T.t1 }}
        >
          Campagnes
          <Link
            href="/campaigns/new"
            className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-semibold hover:opacity-90"
            style={{ background: T.acc, color: "#0a0a0a" }}
          >
            {Icons.plus}
            Nouvelle campagne
          </Link>
        </div>
        {campaigns?.map((campaign, i) => (
          <div
            key={campaign.id}
            className="flex items-center gap-3 px-4 py-3 border-b"
            style={{ borderColor: i < campaigns.length - 1 ? T.b1 : "transparent" }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: T.bg3, border: `1px solid ${T.b2}`, color: T.t3 }}
            >
              {Icons.camp}
            </div>
            <div className="flex-1 min-w-0">
              <Link href={`/campaigns/${campaign.id}`} className="text-[13px] font-semibold hover:opacity-90 block truncate" style={{ color: T.t1 }}>
                {campaign.name}
              </Link>
              <div className="text-[10.5px] mt-0.5" style={{ color: T.t3 }}>
                Créée le {formatDate(campaign.created_at)} · {campaign.total_recipients} destinataires
              </div>
            </div>
            <StatusPill status={campaign.status} />
            <div className="flex gap-2 items-center">
              {campaign.status === "draft" && (
                <button type="button" onClick={() => handleStart(campaign.id)} className="text-xs hover:opacity-90" style={{ color: T.greenText }}>Lancer</button>
              )}
              {campaign.status === "running" && (
                <button type="button" onClick={() => handlePause(campaign.id)} className="text-xs hover:opacity-90" style={{ color: T.orangeText }}>Pause</button>
              )}
              {campaign.status === "paused" && (
                <button type="button" onClick={() => handleStart(campaign.id)} className="text-xs hover:opacity-90" style={{ color: T.greenText }}>Reprendre</button>
              )}
              <Link href={`/campaigns/${campaign.id}`}>
                <IconBtn icon={Icons.eye} />
              </Link>
              {campaign.status === "draft" && (
                <IconBtn icon={Icons.trash} danger onClick={() => handleDelete(campaign.id)} />
              )}
            </div>
          </div>
        ))}
        {(!campaigns?.length || campaigns.length === 0) && (
          <div className="px-4 py-8 text-center text-sm" style={{ color: T.t3 }}>
            Aucune campagne
          </div>
        )}
      </div>
    </div>
    </AdminPageGate>
  );
}
