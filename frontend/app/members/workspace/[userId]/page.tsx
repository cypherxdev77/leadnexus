"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { adminMemberWorkspaceApi } from "@/lib/api";
import { T } from "@/lib/theme";
import { FILTRE_LABELS } from "@/lib/member-leads-local";
import { roleLabelFr } from "@/lib/admin-activity-snapshot";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";

export default function AdminMemberWorkspaceDetailPage() {
  const { phase, retry } = useAdminPageAccess();
  const params = useParams();
  const raw = params?.userId;
  const userId =
    typeof raw === "string" ? parseInt(raw, 10) : Array.isArray(raw) ? parseInt(raw[0] ?? "", 10) : NaN;

  const { data, error, isLoading } = useSWR(
    phase === "ready" && Number.isFinite(userId) && userId > 0 ? ["admin-mw-member", userId] : null,
    () => adminMemberWorkspaceApi.memberDetail(userId),
    { revalidateOnFocus: true },
  );

  const c = data?.classement;
  const win = data?.window_minutes ?? 60;

  return (
    <AdminPageGate
      phase={phase}
      onRetry={retry}
      forbiddenDescription="Réservé aux administrateurs."
    >
      {!Number.isFinite(userId) || userId < 1 ? (
        <p className="text-sm py-6" style={{ color: T.redText }}>
          Identifiant collaborateur invalide.
        </p>
      ) : error ? (
        <p className="text-sm rounded-lg border px-3 py-2" style={{ borderColor: "#400a0a", color: T.redText }}>
          {error instanceof Error ? error.message : String(error)}
        </p>
      ) : (
    <div className="flex flex-col gap-5 max-w-[900px] w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/members/workspace"
              className="text-[11px] font-semibold"
              style={{ color: T.t3 }}
            >
              ← Équipe
            </Link>
            <span style={{ color: T.t3 }}>·</span>
            <Link href="/" className="text-[11px] font-semibold" style={{ color: T.t3 }}>
              Dashboard
            </Link>
          </div>
          <h1 className="font-syne font-bold text-lg md:text-xl mt-2" style={{ color: T.t1 }}>
            {isLoading ? "…" : data?.name}
          </h1>
          <p className="text-[11px] mt-0.5" style={{ color: T.t3 }}>
            {isLoading ? "…" : data?.email} · {isLoading ? "…" : roleLabelFr(data?.role ?? "")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            href={`/members/classement?userId=${userId}`}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
            style={{ borderColor: T.b1, color: T.acc }}
          >
            Journal & fiches
          </Link>
          <Link
            href="/members"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
            style={{ borderColor: T.b1, color: T.t2 }}
          >
            Compte membre
          </Link>
        </div>
      </div>

      <p className="text-[11px] -mt-2" style={{ color: T.t3 }}>
        Vue équivalente au tableau de bord personnel : tâches, marquages « À closer » (fenêtre {win} min), effectif
        prometteur, et suivi CRM pour les closers.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {[
          { label: "Non contacté", v: c?.non_contacte, color: "#5f5e5a" },
          { label: "À recontacter", v: c?.recontacter, color: "#C9A227" },
          { label: "À closer (pool)", v: c?.prometteur, color: "#1D9E75" },
          { label: "Attente closing", v: c?.attente_closing, color: "#a855f7" },
          { label: "Leads perdu", v: c?.leads_perdu, color: "#7a7368" },
          { label: "Prom. actifs", v: data?.prometteur_active_count, color: T.acc },
        ].map((x) => (
          <div key={x.label} className="rounded-lg border px-2.5 py-2" style={{ background: T.bg3, borderColor: T.b1 }}>
            <p className="text-[9px] font-semibold uppercase tracking-wide truncate" style={{ color: T.t3 }}>
              {x.label}
            </p>
            <p className="text-lg font-bold font-mono tabular-nums mt-0.5" style={{ color: x.color }}>
              {isLoading ? "…" : String(x.v ?? 0)}
            </p>
          </div>
        ))}
      </div>

      {data?.crm_export ? (
        <div className="rounded-xl border p-4" style={{ background: T.bg2, borderColor: T.b1 }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide mb-2" style={{ color: T.t3 }}>
            Envoi CRM (CrmNexus)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[12px]">
            <div className="rounded-lg border p-2" style={{ background: T.bg3, borderColor: T.b1 }}>
              <p className="font-mono font-bold" style={{ color: "#fbbf24" }}>
                {data.crm_export.pending}
              </p>
              <p style={{ color: T.t3 }}>En attente</p>
            </div>
            <div className="rounded-lg border p-2" style={{ background: T.bg3, borderColor: T.b1 }}>
              <p className="font-mono font-bold" style={{ color: T.greenText }}>
                {data.crm_export.sent}
              </p>
              <p style={{ color: T.t3 }}>Envoyé</p>
            </div>
            <div className="rounded-lg border p-2" style={{ background: T.bg3, borderColor: T.b1 }}>
              <p className="font-mono font-bold" style={{ color: T.orangeText }}>
                {data.crm_export.realignement}
              </p>
              <p style={{ color: T.t3 }}>Révision</p>
            </div>
            <div className="rounded-lg border p-2" style={{ background: T.bg3, borderColor: T.b1 }}>
              <p className="font-mono font-bold" style={{ color: T.redText }}>
                {data.crm_export.revoked}
              </p>
              <p style={{ color: T.t3 }}>Révoqué</p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border p-4" style={{ background: T.bg2, borderColor: T.b1 }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide mb-2" style={{ color: T.t3 }}>
            Tâches Kanban
          </p>
          <p className="text-xl font-bold font-mono" style={{ color: T.t1 }}>
            {isLoading
              ? "…"
              : `${data?.tasks.todo ?? 0} / ${data?.tasks.doing ?? 0} / ${data?.tasks.done ?? 0}`}
          </p>
          <p className="text-[11px] mt-1" style={{ color: T.t3 }}>
            À faire · En cours · Terminé
          </p>
        </div>
        <div className="rounded-xl border p-4" style={{ background: T.bg2, borderColor: T.b1 }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide mb-2" style={{ color: T.t3 }}>
            Productivité (marquages À closer)
          </p>
          <div className="flex gap-6 flex-wrap">
            <div>
              <p className="text-[10px]" style={{ color: T.t3 }}>
                Fenêtre ({win} min)
              </p>
              <p className="text-xl font-bold font-mono" style={{ color: T.greenText }}>
                {isLoading ? "…" : String(data?.productivity.marks_last_hour ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-[10px]" style={{ color: T.t3 }}>
                Débit / h
              </p>
              <p className="text-xl font-bold font-mono" style={{ color: T.t1 }}>
                {isLoading ? "…" : (data?.productivity.marks_per_hour ?? 0).toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-[10px]" style={{ color: T.t3 }}>
                Cumul vie
              </p>
              <p className="text-xl font-bold font-mono" style={{ color: T.t1 }}>
                {isLoading ? "…" : String(data?.lifetime_marks_prometteur ?? 0)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border px-3 py-2 text-[11px]" style={{ background: T.bg3, borderColor: T.b1, color: T.t3 }}>
        Libellés classement : {FILTRE_LABELS.non_contacte}, {FILTRE_LABELS.recontacter}, {FILTRE_LABELS.prometteur},{" "}
        {FILTRE_LABELS.attente_closing}, {FILTRE_LABELS.leads_perdu}.
      </div>
    </div>
      )}
    </AdminPageGate>
  );
}
