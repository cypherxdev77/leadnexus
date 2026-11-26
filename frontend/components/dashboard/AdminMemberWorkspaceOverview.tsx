"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { adminMemberWorkspaceApi, type AdminMemberWorkspaceTeamFilter } from "@/lib/api";
import { FILTRE_LABELS, type MemberLeadFiltre } from "@/lib/member-leads-local";
import { T } from "@/lib/theme";
import { Icons } from "@/components/ui/icons";
import { roleLabelFr } from "@/lib/admin-activity-snapshot";

const FILTRE_KEYS: MemberLeadFiltre[] = ["non_contacte", "recontacter", "prometteur", "attente_closing", "leads_perdu"];

const TEAM_OPTIONS: { id: AdminMemberWorkspaceTeamFilter; label: string; hint: string }[] = [
  { id: "all", label: "Tous", hint: "Setters, closers, membres" },
  { id: "setter", label: "Setters", hint: "Accès base + classement perso" },
  { id: "closer", label: "Closers", hint: "Pool À closer + attente closing" },
];

export default function AdminMemberWorkspaceOverview() {
  const [team, setTeam] = useState<AdminMemberWorkspaceTeamFilter>("all");
  const { data, error, isLoading } = useSWR(
    ["admin-member-workspace-overview", team],
    () => adminMemberWorkspaceApi.overview({ team }),
    { refreshInterval: 45_000, revalidateOnFocus: true },
  );

  if (error) {
    return (
      <p className="text-sm rounded-lg border px-3 py-2" style={{ borderColor: "#400a0a", color: T.redText }}>
        {error instanceof Error ? error.message : String(error)}
      </p>
    );
  }

  const totals = data?.totals;
  const win = data?.window_minutes ?? 60;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-syne font-bold text-[15px]" style={{ color: T.t1 }}>
            Équipe — espace membre
          </h2>
          <p className="text-[11px] mt-0.5 max-w-2xl" style={{ color: T.t3 }}>
            Vue administrateur : classement par collaborateur, tâches Kanban, marquages « À closer » (fenêtre {win}{" "}
            min), volumes par secteur et base centrale (RDV / disqualifiés). Filtrez la liste par profil setter ou
            closer ; ouvrez le détail d&apos;un collaborateur pour la vue équivalente à son dashboard personnel.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/members/workspace"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
            style={{ borderColor: T.b1, color: T.acc }}
          >
            Page pleine écran {Icons.arrow}
          </Link>
          <Link
            href="/members/classement"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
            style={{ borderColor: T.b1, color: T.acc }}
          >
            Journal & fiches {Icons.arrow}
          </Link>
          <Link
            href="/members"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
            style={{ borderColor: T.b1, color: T.t2 }}
          >
            Comptes {Icons.arrow}
          </Link>
        </div>
      </div>

      {/* Filtre setter / closer */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide shrink-0" style={{ color: T.t3 }}>
          Afficher
        </span>
        {TEAM_OPTIONS.map((opt) => {
          const active = team === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTeam(opt.id)}
              title={opt.hint}
              className="rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-opacity"
              style={{
                borderColor: active ? T.acc : T.b1,
                background: active ? `${T.acc}18` : T.bg3,
                color: active ? T.acc : T.t2,
              }}
            >
              {opt.label}
            </button>
          );
        })}
        <span className="text-[10px] ml-1" style={{ color: T.t3 }}>
          {isLoading ? "…" : `${data?.members?.length ?? 0} collaborateur(s)`}
        </span>
      </div>

      {/* Totaux globaux (toute l’équipe, indépendamment du filtre d’affichage) */}
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: T.t3 }}>
          Totaux globaux (toute l&apos;app)
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {[
            { label: "Non contacté", v: totals?.non_contacte, color: "#5f5e5a" },
            { label: "À recontacter", v: totals?.recontacter, color: "#C9A227" },
            { label: "À closer", v: totals?.prometteur, color: "#1D9E75" },
            { label: "Attente closing", v: totals?.attente_closing, color: "#a855f7" },
            { label: "Leads perdu", v: totals?.leads_perdu, color: "#7a7368" },
            { label: "RDV (base)", v: totals?.rdv, color: T.acc },
            { label: "Disqualifiés", v: totals?.kol, color: "#E24B4A" },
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
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border p-4" style={{ background: T.bg2, borderColor: T.b1 }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide mb-2" style={{ color: T.t3 }}>
            Productivité globale (marquages À closer)
          </p>
          <div className="flex gap-6 flex-wrap">
            <div>
              <p className="text-[10px]" style={{ color: T.t3 }}>
                Dernière fenêtre ({win} min)
              </p>
              <p className="text-xl font-bold font-mono" style={{ color: T.greenText }}>
                {isLoading ? "…" : String(data?.marks_last_hour_global ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-[10px]" style={{ color: T.t3 }}>
                Débit / h (équipe)
              </p>
              <p className="text-xl font-bold font-mono" style={{ color: T.t1 }}>
                {isLoading ? "…" : (data?.marks_per_hour_global ?? 0).toFixed(2)}
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border p-4" style={{ background: T.bg2, borderColor: T.b1 }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide mb-2" style={{ color: T.t3 }}>
            Fiches par secteur (classement actif)
          </p>
          {isLoading ? (
            <p className="text-sm" style={{ color: T.t3 }}>
              …
            </p>
          ) : !data?.sectors?.length ? (
            <p className="text-sm" style={{ color: T.t3 }}>
              Aucune donnée
            </p>
          ) : (
            <ul className="space-y-1 max-h-[120px] overflow-y-auto text-[12px]">
              {data.sectors.slice(0, 12).map((s) => (
                <li key={s.sector} className="flex justify-between gap-2">
                  <span className="truncate" style={{ color: T.t2 }}>
                    {s.sector}
                  </span>
                  <span className="font-mono tabular-nums shrink-0" style={{ color: T.t1 }}>
                    {s.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Tableau par membre */}
      <div className="rounded-xl border overflow-hidden" style={{ background: T.bg2, borderColor: T.b1 }}>
        <div className="px-3 py-2 border-b flex items-center justify-between" style={{ borderColor: T.b1, background: T.bg3 }}>
          <p className="text-[11px] font-semibold" style={{ color: T.t1 }}>
            Détail par collaborateur
          </p>
          <span className="text-[10px]" style={{ color: T.t3 }}>
            Clic sur le nom → dashboard individuel
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] min-w-[1100px]">
            <thead>
              <tr style={{ color: T.t3, background: T.bg3 }}>
                <th className="px-2 py-2 font-semibold sticky left-0 z-10 min-w-[150px]" style={{ background: T.bg3 }}>
                  Collaborateur
                </th>
                <th className="px-2 py-2 font-semibold">Rôle</th>
                {FILTRE_KEYS.map((fk) => (
                  <th key={fk} className="px-1 py-2 font-semibold text-center whitespace-nowrap">
                    {FILTRE_LABELS[fk]}
                  </th>
                ))}
                <th className="px-1 py-2 font-semibold text-center">Tâches Σ</th>
                <th className="px-1 py-2 font-semibold text-center">Marqu. / h</th>
                <th className="px-2 py-2 font-semibold text-center">Cumul À closer</th>
              </tr>
            </thead>
            <tbody>
              {(data?.members ?? []).map((m) => {
                const c = m.classement;
                const taskSum = m.tasks.todo + m.tasks.doing + m.tasks.done;
                return (
                  <tr key={m.user_id} className="border-t" style={{ borderColor: T.b1 }}>
                    <td className="px-2 py-2 align-top sticky left-0 z-[1]" style={{ background: T.bg2 }}>
                      <Link
                        href={`/members/workspace/${m.user_id}`}
                        className="font-semibold truncate max-w-[180px] block hover:underline"
                        style={{ color: T.acc }}
                      >
                        {m.name}
                      </Link>
                      <p className="text-[10px] truncate max-w-[200px]" style={{ color: T.t3 }}>
                        {m.email}
                      </p>
                    </td>
                    <td className="px-2 py-2 align-top whitespace-nowrap" style={{ color: T.t2 }}>
                      {roleLabelFr(m.role)}
                    </td>
                    <td className="px-1 py-2 text-center font-mono tabular-nums" style={{ color: T.t1 }}>
                      {c.non_contacte}
                    </td>
                    <td className="px-1 py-2 text-center font-mono tabular-nums" style={{ color: T.t1 }}>
                      {c.recontacter}
                    </td>
                    <td className="px-1 py-2 text-center font-mono tabular-nums" style={{ color: "#1D9E75" }}>
                      {c.prometteur}
                    </td>
                    <td className="px-1 py-2 text-center font-mono tabular-nums" style={{ color: "#a855f7" }}>
                      {c.attente_closing}
                    </td>
                    <td className="px-1 py-2 text-center font-mono tabular-nums" style={{ color: T.t1 }}>
                      {c.leads_perdu}
                    </td>
                    <td className="px-1 py-2 text-center font-mono tabular-nums" style={{ color: T.t1 }} title="todo / doing / done">
                      {taskSum}
                      <span className="block text-[9px] font-normal opacity-80">
                        {m.tasks.todo}/{m.tasks.doing}/{m.tasks.done}
                      </span>
                    </td>
                    <td className="px-1 py-2 text-center font-mono tabular-nums" style={{ color: T.greenText }}>
                      {m.productivity.marks_per_hour.toFixed(2)}
                    </td>
                    <td className="px-2 py-2 text-center font-mono tabular-nums" style={{ color: T.t1 }}>
                      {m.lifetime_marks_prometteur}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!isLoading && (data?.members?.length ?? 0) === 0 ? (
            <p className="text-sm px-3 py-6 text-center" style={{ color: T.t3 }}>
              Aucun collaborateur pour ce filtre.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
