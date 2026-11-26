"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { leadsApi, pipelineApi, adminApi } from "@/lib/api";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isAdminUser, readStoredAuthUser } from "@/lib/user-role";
import type { LeadStats, PipelineStatus } from "@/lib/types";
import { formatScore } from "@/lib/utils";
import { T } from "@/lib/theme";
import { StatBlock, ScorePill, StatusPill } from "@/components/ui";
import { Icons } from "@/components/ui/icons";
import AdminMemberWorkspaceOverview from "@/components/dashboard/AdminMemberWorkspaceOverview";

export default function AdminDashboard() {
  const [resetting, setResetting] = useState(false);
  const { data: me } = useAuthMe();
  const isAdmin = isAdminUser(me ?? readStoredAuthUser());
  const { data: stats, mutate: mutateStats } = useSWR<LeadStats>("lead-stats", leadsApi.stats, { refreshInterval: 45_000, dedupingInterval: 3000 });
  const { data: pipeline, mutate: mutatePipeline } = useSWR<PipelineStatus>("pipeline-status", pipelineApi.status, { refreshInterval: 10_000, dedupingInterval: 2000 });
  const { data: recentLeads, mutate: mutateRecent } = useSWR("recent-leads", () => leadsApi.list({ size: 10, page: 1, order_by: "created_at" }), { refreshInterval: 30_000, dedupingInterval: 3000 });

  const handleResetDb = async () => {
    if (!confirm("Réinitialiser toute la base (leads, tags, catégories, campagnes, jobs) ? Cette action est irréversible.")) return;
    setResetting(true);
    try {
      await adminApi.reset();
      await Promise.all([mutateStats(), mutatePipeline(), mutateRecent()]);
      window.location.reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur lors du reset");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
        <StatBlock
          label="Leads total"
          value={stats?.total?.toLocaleString() ?? "—"}
          sub={stats ? "Données en temps réel" : undefined}
        />
        <StatBlock
          label="Score moyen"
          value={stats != null ? formatScore(stats.avg_score) : "—"}
          accent={T.greenText}
          sub="Qualité"
        />
        <StatBlock
          label="Avec email"
          value={stats?.with_email?.toLocaleString() ?? "—"}
          sub={stats ? `${stats.contact_rate}% taux contact` : undefined}
          accent={T.blueText}
        />
        <StatBlock
          label="File d'attente"
          value={String(pipeline?.queue_size ?? 0)}
          sub="Pipeline"
          accent={T.orangeText}
          mono
        />
        <StatBlock
          label="Traités aujourd'hui"
          value={String(pipeline?.jobs_done_today ?? 0)}
          sub="Jobs"
          accent={T.acc}
          mono
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div
          className="rounded-xl border p-5"
          style={{ background: T.bg2, borderColor: T.b1 }}
        >
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-syne font-bold text-[13px]" style={{ color: T.t1 }}>
              Derniers leads
            </h3>
            <Link
              href="/leads"
              className="text-[11px] flex items-center gap-1 hover:opacity-90"
              style={{ color: T.acc }}
            >
              Voir tout {Icons.arrow}
            </Link>
          </div>
          <div className="space-y-0 divide-y divide-[#1f1f1f]">
            {recentLeads?.items.map((lead) => (
              <div
                key={lead.id}
                className="flex items-center gap-2.5 py-2.5"
                style={{ borderColor: T.b1 }}
              >
                <div
                  className="w-7 h-7 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 font-mono"
                  style={{ background: T.bg3, color: T.t2 }}
                >
                  {(lead.company_name ?? lead.url).slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: T.t1 }}>
                    {lead.company_name ?? lead.url}
                  </p>
                  <p className="text-[10px] truncate" style={{ color: T.t3 }}>
                    {lead.sector ?? "—"} · {lead.primary_email ?? "Sans email"}
                  </p>
                </div>
                <ScorePill score={lead.quality_score} />
                <StatusPill status={lead.status} />
              </div>
            ))}
            {(!recentLeads?.items?.length || recentLeads.items.length === 0) && (
              <p className="text-sm py-4 text-center" style={{ color: T.t3 }}>
                Aucun lead pour l&apos;instant.
              </p>
            )}
          </div>
        </div>

        <div
          className="rounded-xl border p-5 lg:col-span-2"
          style={{ background: T.bg2, borderColor: T.b1 }}
        >
          <h3 className="font-syne font-bold text-[13px] mb-4" style={{ color: T.t1 }}>
            Statut Pipeline
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-sm text-center">
            <div
              className="rounded-lg p-3 border"
              style={{ background: T.bg3, borderColor: T.b1 }}
            >
              <p className="font-bold" style={{ color: pipeline?.is_running ? T.greenText : T.t2 }}>
                {pipeline?.is_running ? "Actif" : "Arrêté"}
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: T.t3 }}>Statut</p>
            </div>
            <div className="rounded-lg p-3 border" style={{ background: T.bg3, borderColor: T.b1 }}>
              <p className="font-bold font-mono" style={{ color: T.t1 }}>{pipeline?.queue_size ?? 0}</p>
              <p className="text-[10px] mt-0.5" style={{ color: T.t3 }}>File</p>
            </div>
            <div className="rounded-lg p-3 border" style={{ background: T.bg3, borderColor: T.b1 }}>
              <p className="font-bold font-mono" style={{ color: T.t1 }}>{pipeline?.workers_active ?? 0}</p>
              <p className="text-[10px] mt-0.5" style={{ color: T.t3 }}>Workers</p>
            </div>
            <div className="rounded-lg p-3 border" style={{ background: T.bg3, borderColor: T.b1 }}>
              <p className="font-bold font-mono" style={{ color: T.greenText }}>{pipeline?.jobs_done_today ?? 0}</p>
              <p className="text-[10px] mt-0.5" style={{ color: T.t3 }}>Traités</p>
            </div>
            <div className="rounded-lg p-3 border" style={{ background: T.bg3, borderColor: T.b1 }}>
              <p className="font-bold font-mono" style={{ color: T.redText }}>{pipeline?.jobs_failed_today ?? 0}</p>
              <p className="text-[10px] mt-0.5" style={{ color: T.t3 }}>Erreurs</p>
            </div>
          </div>
          <Link
            href="/pipeline"
            className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold"
            style={{ color: T.acc }}
          >
            Voir l&apos;acquisition {Icons.arrow}
          </Link>
          {isAdmin && (
            <div className="mt-4 pt-4 border-t" style={{ borderColor: T.b1 }}>
              <button
                type="button"
                onClick={handleResetDb}
                disabled={resetting}
                className="text-[11px] transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ color: T.t3 }}
              >
                {resetting ? "Réinitialisation…" : "Réinitialiser la base (leads, tags, campagnes…)"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Espace membre (setters / closers) — cette vue n’est montée que pour les admins (page d’accueil). */}
      <div className="rounded-xl border p-5" style={{ background: T.bg2, borderColor: T.b1 }}>
        <AdminMemberWorkspaceOverview />
      </div>
    </div>
  );
}
