"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import {
  adminMemberClassementApi,
  adminMemberWorkspaceApi,
  adminApi,
} from "@/lib/api";
import type { AdminMemberActivityRow, AdminMemberClassificationRow } from "@/lib/api";
import { T } from "@/lib/theme";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";
import { FILTRE_LABELS, type MemberLeadFiltre } from "@/lib/member-leads-local";
import {
  formatActivityActionLabel,
  formatActivitySnapshot,
  roleLabelFr,
} from "@/lib/admin-activity-snapshot";
import AdminMemberClassificationCards from "@/components/admin/AdminMemberClassificationCards";

type Tab = "activity" | "fiches";

type WorkspaceRole = "member" | "setter" | "closer" | "setter_closer";

type FicheLifecycle = "active" | "deleted" | "all";

type TriState = "" | "yes" | "no";

export default function AdminMemberClassementPage() {
  const { phase, retry } = useAdminPageAccess();
  const [tab, setTab] = useState<Tab>("activity");
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<"" | WorkspaceRole>("");
  const [pageAct, setPageAct] = useState(1);
  const [pageFiches, setPageFiches] = useState(1);
  /** Actives / supprimées / toutes — envoyé à l’API comme `fiche_status`. */
  const [ficheLifecycle, setFicheLifecycle] = useState<FicheLifecycle>("active");
  /** Catégorie de classement (non_contacte, prometteur, …). */
  const [catFiltre, setCatFiltre] = useState<string>("");
  /** Pool prometteur libre vs fiche déjà assignée à un closer. */
  const [pmAssignation, setPmAssignation] = useState<"any" | "pool" | "assigned">("any");
  /** Infos légales : au moins un champ / aucun / indifférent. */
  const [legalTri, setLegalTri] = useState<TriState>("");
  const [premierAppel, setPremierAppel] = useState<"any" | "yes" | "no">("any");
  const [secondAppel, setSecondAppel] = useState<"any" | "yes" | "no">("any");
  /** Vue détaillée par lead (cartes) vs tableau compact. */
  const [fichesCompactTable, setFichesCompactTable] = useState(false);
  /** Filtre workflow envoi CrmNexus (demande closer / envoyé / réalignement). */
  const [crmExportFilter, setCrmExportFilter] = useState<
    "" | "any" | "none" | "pending" | "sent" | "realignement" | "revoked"
  >("");

  /** Lien depuis le dashboard équipe : /members/classement?userId=… */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get("userId") ?? sp.get("user");
    if (id && /^\d+$/.test(id.trim())) setSelectedUserId(id.trim());
  }, []);

  const { data: allUsers } = useSWR(phase === "ready" ? "admin-users-classement" : null, adminApi.listUsers);

  const workspaceUsers = useMemo(() => {
    return (allUsers ?? []).filter(
      (u) =>
        u.role === "member" ||
        u.role === "setter" ||
        u.role === "closer" ||
        u.role === "setter_closer",
    );
  }, [allUsers]);

  const userIdNum = useMemo(() => {
    if (!selectedUserId.trim()) return undefined;
    const n = parseInt(selectedUserId, 10);
    return Number.isFinite(n) ? n : undefined;
  }, [selectedUserId]);

  const { data: overview, isLoading: overviewLoading } = useSWR(
    phase === "ready" ? "admin-member-workspace-overview-classement" : null,
    () => adminMemberWorkspaceApi.overview(),
    { refreshInterval: 60_000 },
  );

  const filteredMembers = useMemo(() => {
    let rows = overview?.members ?? [];
    if (roleFilter) rows = rows.filter((m) => m.role === roleFilter);
    if (userIdNum != null) rows = rows.filter((m) => m.user_id === userIdNum);
    return rows;
  }, [overview?.members, roleFilter, userIdNum]);

  const actKey =
    phase === "ready" && tab === "activity"
      ? ["admin-mca-activity", pageAct, userIdNum ?? "", roleFilter]
      : null;
  const { data: actData, error: actErr, isLoading: actLoading } = useSWR(
    actKey,
    () =>
      adminMemberClassementApi.listActivity({
        page: pageAct,
        size: 40,
        ...(userIdNum != null ? { user_id: userIdNum } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
      }),
  );

  const fichKey =
    phase === "ready" && tab === "fiches"
      ? [
          "admin-mca-fiches",
          pageFiches,
          userIdNum ?? "",
          roleFilter,
          ficheLifecycle,
          catFiltre,
          pmAssignation,
          legalTri,
          premierAppel,
          secondAppel,
          fichesCompactTable,
          crmExportFilter,
        ]
      : null;
  const { data: fichData, error: fichErr, isLoading: fichLoading, mutate: mutateFiches } = useSWR(
    fichKey,
    () =>
      adminMemberClassementApi.listClassifications({
        page: pageFiches,
        size: fichesCompactTable ? 40 : 20,
        fiche_status: ficheLifecycle,
        ...(catFiltre ? { filtre: catFiltre } : {}),
        ...(pmAssignation !== "any" ? { pm_assignation: pmAssignation } : {}),
        ...(legalTri === "yes" ? { legal_complete: true } : legalTri === "no" ? { legal_complete: false } : {}),
        ...(premierAppel !== "any" ? { premier_appel: premierAppel } : {}),
        ...(secondAppel !== "any" ? { second_appel: secondAppel } : {}),
        ...(userIdNum != null ? { user_id: userIdNum } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(crmExportFilter !== "" ? { crm_export_status: crmExportFilter } : {}),
      }),
  );

  const resetPagination = () => {
    setPageAct(1);
    setPageFiches(1);
  };

  const resetFichesPagination = () => {
    setPageFiches(1);
  };

  return (
    <AdminPageGate
      phase={phase}
      onRetry={retry}
      forbiddenDescription="Seuls les administrateurs peuvent consulter l’activité de classement des membres."
    >
    <div className="flex flex-col gap-5 max-w-6xl w-full min-w-0">
      <div>
        <h1 className="font-syne font-bold text-lg md:text-xl" style={{ color: T.t1 }}>
          Activité & fiches — espace membre
        </h1>
        <p className="text-[13px] mt-1 leading-relaxed" style={{ color: T.t3 }}>
          Journal des actions et <strong style={{ color: T.t2 }}>fiches détaillées par lead</strong> : catégorie, setter ou
          closer propriétaire, closer assigné sur le pool prometteur, comptes rendus d’appels, notes et champs closing — tout
          en texte lisible (pas de JSON). Filtrez par collaborateur, rôle, état de la fiche, catégorie, pool À closer, infos
          légales et comptes rendus d’appels.
        </p>
      </div>

      {/* Fiches productivité par membre */}
      <section className="rounded-xl border p-4" style={{ background: T.bg2, borderColor: T.b1 }}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-[12px] font-bold uppercase tracking-wide" style={{ color: T.t3 }}>
            Productivité par collaborateur
          </h2>
          <Link href="/members/workspace" className="text-[11px] font-semibold underline" style={{ color: T.acc }}>
            Vue équipe complète →
          </Link>
        </div>
        {overviewLoading ? (
          <p className="text-sm" style={{ color: T.t3 }}>
            Chargement des indicateurs…
          </p>
        ) : filteredMembers.length === 0 ? (
          <p className="text-sm" style={{ color: T.t3 }}>
            Aucun collaborateur ne correspond aux filtres (membre / setter / closer uniquement).
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredMembers.map((m) => (
              <div
                key={m.user_id}
                className="rounded-lg border p-3 flex flex-col gap-2"
                style={{ borderColor: T.b1, background: T.bg3 }}
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate" style={{ color: T.t1 }}>
                      {m.name}
                    </p>
                    <p className="text-[10px] truncate" style={{ color: T.t3 }}>
                      {m.email}
                    </p>
                  </div>
                  <span
                    className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0"
                    style={{ background: T.bg1, color: T.acc }}
                  >
                    {roleLabelFr(m.role)}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                  <dt style={{ color: T.t3 }}>Marquages / h</dt>
                  <dd className="font-mono text-right" style={{ color: T.greenText }}>
                    {m.productivity.marks_per_hour.toFixed(2)}
                  </dd>
                  <dt style={{ color: T.t3 }}>Cumul À closer</dt>
                  <dd className="font-mono text-right" style={{ color: T.t1 }}>
                    {m.lifetime_marks_prometteur}
                  </dd>
                  <dt style={{ color: T.t3 }}>Tâches (Σ)</dt>
                  <dd className="font-mono text-right" style={{ color: T.t2 }}>
                    {m.tasks.todo + m.tasks.doing + m.tasks.done}{" "}
                    <span className="text-[9px] opacity-80">
                      ({m.tasks.todo}/{m.tasks.doing}/{m.tasks.done})
                    </span>
                  </dd>
                  <dt style={{ color: T.t3 }}>Classement (NC/R/PM/LP)</dt>
                  <dd className="text-right font-mono text-[10px]" style={{ color: T.t2 }}>
                    {m.classement.non_contacte}/{m.classement.recontacter}/{m.classement.prometteur}/{m.classement.leads_perdu}
                  </dd>
                </dl>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 min-w-[220px]">
          <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
            Collaborateur
          </span>
          <select
            value={selectedUserId}
            onChange={(e) => {
              setSelectedUserId(e.target.value);
              resetPagination();
            }}
            className="rounded-lg border px-3 py-2 text-sm outline-none"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
          >
            <option value="">Tous les collaborateurs</option>
            {workspaceUsers.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.name} ({u.email}) — {roleLabelFr(u.role)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 min-w-[180px]">
          <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
            Type de rôle
          </span>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as "" | WorkspaceRole);
              resetPagination();
            }}
            className="rounded-lg border px-3 py-2 text-sm outline-none"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
          >
            <option value="">Tous les rôles</option>
            <option value="member">Membre (historique)</option>
            <option value="setter">Setter</option>
            <option value="closer">Closer</option>
            <option value="setter_closer">Setter &amp; Closer</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-3 self-end pb-1">
          <Link href="/members" className="text-sm font-semibold underline" style={{ color: T.acc }}>
            Comptes membres
          </Link>
          <Link href="/members/workspace" className="text-sm font-semibold underline" style={{ color: T.t3 }}>
            Dashboard équipe
          </Link>
        </div>
      </div>

      {tab === "fiches" ? (
        <section
          className="rounded-xl border p-4 flex flex-col gap-3"
          style={{ background: T.bg1, borderColor: T.b1 }}
        >
          <h3 className="text-[11px] font-bold uppercase tracking-wide m-0" style={{ color: T.t3 }}>
            Filtres des fiches (manuel)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                État fiche
              </span>
              <select
                value={ficheLifecycle}
                onChange={(e) => {
                  setFicheLifecycle(e.target.value as FicheLifecycle);
                  resetFichesPagination();
                }}
                className="rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="active">Actives uniquement</option>
                <option value="deleted">Supprimées uniquement</option>
                <option value="all">Toutes (actives + supprimées)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                Catégorie classement
              </span>
              <select
                value={catFiltre}
                onChange={(e) => {
                  const v = e.target.value;
                  setCatFiltre(v);
                  if (v && v !== "prometteur") setPmAssignation("any");
                  resetFichesPagination();
                }}
                className="rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="">Toutes les catégories</option>
                {(Object.keys(FILTRE_LABELS) as MemberLeadFiltre[]).map((k) => (
                  <option key={k} value={k}>
                    {FILTRE_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                À closer (prometteur) — pool
              </span>
              <select
                value={pmAssignation}
                disabled={Boolean(catFiltre && catFiltre !== "prometteur")}
                onChange={(e) => {
                  setPmAssignation(e.target.value as "any" | "pool" | "assigned");
                  resetFichesPagination();
                }}
                className="rounded-lg border px-3 py-2 text-sm outline-none disabled:opacity-45"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
                title="Filtre les fiches « À closer » encore en pool partagé ou déjà prises par un closer."
              >
                <option value="any">Indifférent</option>
                <option value="pool">Prometteur — pool libre uniquement</option>
                <option value="assigned">Prometteur — assigné à un closer</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                Infos légales (SIRET, adresse…)
              </span>
              <select
                value={legalTri}
                onChange={(e) => {
                  setLegalTri(e.target.value as TriState);
                  resetFichesPagination();
                }}
                className="rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="">Indifférent</option>
                <option value="yes">Au moins un champ renseigné</option>
                <option value="no">Aucun champ renseigné</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                1er appel (compte rendu)
              </span>
              <select
                value={premierAppel}
                onChange={(e) => {
                  setPremierAppel(e.target.value as "any" | "yes" | "no");
                  resetFichesPagination();
                }}
                className="rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="any">Indifférent</option>
                <option value="yes">Renseigné</option>
                <option value="no">Vide</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                Second appel / 2e CR
              </span>
              <select
                value={secondAppel}
                onChange={(e) => {
                  setSecondAppel(e.target.value as "any" | "yes" | "no");
                  resetFichesPagination();
                }}
                className="rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="any">Indifférent</option>
                <option value="yes">Renseigné (2e appel ou CR)</option>
                <option value="no">Vide</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                Envoi CrmNexus
              </span>
              <select
                value={crmExportFilter}
                onChange={(e) => {
                  setCrmExportFilter(e.target.value as typeof crmExportFilter);
                  resetFichesPagination();
                }}
                className="rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="">Indifférent</option>
                <option value="none">Pas de demande</option>
                <option value="pending">Demande en attente</option>
                <option value="sent">Envoyé au CRM</option>
                <option value="realignement">Réalignement (à corriger)</option>
                <option value="revoked">Envoi révoqué (closer)</option>
              </select>
            </label>
          </div>
          <p className="text-[10px] m-0 leading-snug" style={{ color: T.t3 }}>
            Le filtre « pool » / « assigné » s’applique aux fiches <strong style={{ color: T.t2 }}>À closer</strong> : choisissez
            « Toutes les catégories » ou « À closer » puis affinez. Les comptes rendus utilisent les champs 1er appel et second
            appel / 2e compte rendu de la fiche.
          </p>
        </section>
      ) : null}

      <div className="flex gap-1 p-1 rounded-lg border w-fit" style={{ borderColor: T.b1, background: T.bg1 }}>
        {(
          [
            ["activity", "Journal d’activité"],
            ["fiches", "Fiches (état)"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="rounded-md px-3 py-1.5 text-xs font-semibold transition-colors"
            style={{
              background: tab === id ? T.bg3 : "transparent",
              color: tab === id ? T.t1 : T.t3,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "activity" ? (
        <ActivityTable
          rows={actData?.items ?? []}
          total={actData?.total ?? 0}
          page={pageAct}
          pages={actData?.pages ?? 1}
          loading={actLoading}
          error={actErr}
          onPage={setPageAct}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px]" style={{ color: T.t3 }}>
              {fichesCompactTable
                ? "Tableau compact — passez à la vue détaillée pour lire tous les champs saisis par les setters et closers."
                : "Vue détaillée — une carte par fiche de classement (lead suivi), avec lien vers la base centrale."}
            </p>
            <button
              type="button"
              onClick={() => {
                setFichesCompactTable((v) => !v);
                resetFichesPagination();
              }}
              className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border shrink-0"
              style={{ borderColor: T.b1, color: T.acc }}
            >
              {fichesCompactTable ? "Vue détaillée (cartes)" : "Vue tableau compact"}
            </button>
          </div>
          {fichesCompactTable ? (
            <FichesTable
              rows={fichData?.items ?? []}
              total={fichData?.total ?? 0}
              page={pageFiches}
              pages={fichData?.pages ?? 1}
              loading={fichLoading}
              error={fichErr}
              onPage={setPageFiches}
            />
          ) : (
            <div className="rounded-xl border overflow-hidden flex flex-col" style={{ borderColor: T.b1, background: T.bg2 }}>
              <div className="px-3 py-2 text-[12px] border-b flex flex-wrap justify-between gap-2" style={{ borderColor: T.b1, color: T.t3 }}>
                <span className="font-semibold" style={{ color: T.t2 }}>
                  {fichLoading ? "Chargement…" : `${fichData?.total ?? 0} fiche${(fichData?.total ?? 0) > 1 ? "s" : ""}`}
                  {ficheLifecycle === "active"
                    ? " (actives)"
                    : ficheLifecycle === "deleted"
                      ? " (supprimées)"
                      : " (tous états)"}
                </span>
              </div>
              {fichErr ? (
                <p className="p-4 text-sm" style={{ color: "#f87171" }}>
                  {String(fichErr.message)}
                </p>
              ) : (
                <div className="p-4 max-w-[1100px] w-full min-w-0">
                  <AdminMemberClassificationCards
                    rows={fichData?.items ?? []}
                    onRefresh={() => void mutateFiches()}
                  />
                </div>
              )}
              <PaginationBar page={pageFiches} pages={fichData?.pages ?? 1} total={fichData?.total ?? 0} onPage={setPageFiches} />
            </div>
          )}
        </div>
      )}
    </div>
    </AdminPageGate>
  );
}

function ActivityTable({
  rows,
  total,
  page,
  pages,
  loading,
  error,
  onPage,
}: {
  rows: AdminMemberActivityRow[];
  total: number;
  page: number;
  pages: number;
  loading: boolean;
  error: Error | undefined;
  onPage: (p: number) => void;
}) {
  return (
    <div className="rounded-xl border overflow-hidden flex flex-col" style={{ borderColor: T.b1, background: T.bg2 }}>
      <div className="px-3 py-2 text-[12px] border-b" style={{ borderColor: T.b1, color: T.t3 }}>
        {loading ? "Chargement…" : `${total} événement${total > 1 ? "s" : ""}`}
      </div>
      {error ? (
        <p className="p-4 text-sm" style={{ color: "#f87171" }}>
          {String(error.message)}
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px] border-collapse min-w-[900px]">
          <thead>
            <tr style={{ borderBottom: `1px solid ${T.b1}`, background: T.bg3 }}>
              <th className="py-2 px-2 font-semibold whitespace-nowrap" style={{ color: T.t3 }}>
                Date
              </th>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                Collaborateur
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap" style={{ color: T.t3 }}>
                Rôle
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap" style={{ color: T.t3 }}>
                Action
              </th>
              <th className="py-2 px-2 font-semibold min-w-[280px]" style={{ color: T.t3 }}>
                Détail
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={{ borderBottom: `1px solid ${T.b1}` }}>
                <td className="py-2 px-2 align-top whitespace-nowrap" style={{ color: T.t3 }}>
                  {fmtShort(r.created_at)}
                </td>
                <td className="py-2 px-2 align-top">
                  <div style={{ color: T.t1 }}>{r.user_name}</div>
                  <div className="text-[10px]" style={{ color: T.t3 }}>
                    #{r.user_id} · {r.user_email}
                  </div>
                </td>
                <td className="py-2 px-2 align-top whitespace-nowrap">
                  <span className="text-[10px] font-semibold" style={{ color: T.t2 }}>
                    {roleLabelFr(r.user_role)}
                  </span>
                </td>
                <td className="py-2 px-2 align-top">
                  <span className="rounded px-1.5 py-0.5 font-semibold text-[10px]" style={{ background: T.bg1, color: T.acc }}>
                    {formatActivityActionLabel(r.action)}
                  </span>
                  {r.classification_id != null ? (
                    <span className="ml-1 text-[10px]" style={{ color: T.t3 }}>
                      · fiche #{r.classification_id}
                    </span>
                  ) : null}
                </td>
                <td className="py-2 px-2 align-top text-[11px] whitespace-pre-wrap leading-snug max-w-[480px]" style={{ color: T.t2 }}>
                  {formatActivitySnapshot(r.snapshot as Record<string, unknown> | null)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginationBar page={page} pages={pages} total={total} onPage={onPage} />
    </div>
  );
}

function FichesTable({
  rows,
  total,
  page,
  pages,
  loading,
  error,
  onPage,
}: {
  rows: AdminMemberClassificationRow[];
  total: number;
  page: number;
  pages: number;
  loading: boolean;
  error: Error | undefined;
  onPage: (p: number) => void;
}) {
  return (
    <div className="rounded-xl border overflow-hidden flex flex-col" style={{ borderColor: T.b1, background: T.bg2 }}>
      <div className="px-3 py-2 text-[12px] border-b" style={{ borderColor: T.b1, color: T.t3 }}>
        {loading ? "Chargement…" : `${total} fiche${total > 1 ? "s" : ""} (selon filtres ci-dessus)`}
      </div>
      {error ? (
        <p className="p-4 text-sm" style={{ color: "#f87171" }}>
          {String(error.message)}
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px] border-collapse min-w-[880px]">
          <thead>
            <tr style={{ borderBottom: `1px solid ${T.b1}`, background: T.bg3 }}>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                Collaborateur
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap" style={{ color: T.t3 }}>
                Rôle
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap" style={{ color: T.t3 }}>
                Catégorie
              </th>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                Entreprise
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap" style={{ color: T.t3 }}>
                Réf. lead
              </th>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                Closer assigné (PM)
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap" style={{ color: T.t3 }}>
                Statut
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap" style={{ color: T.t3 }}>
                Maj
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={{ borderBottom: `1px solid ${T.b1}` }}>
                <td className="py-2 px-2 align-top">
                  <div style={{ color: T.t1 }}>{r.user_name}</div>
                  <div className="text-[10px]" style={{ color: T.t3 }}>
                    #{r.user_id}
                  </div>
                </td>
                <td className="py-2 px-2 align-top whitespace-nowrap" style={{ color: T.t2 }}>
                  {roleLabelFr(r.user_role)}
                </td>
                <td className="py-2 px-2 align-top">
                  {FILTRE_LABELS[r.filtre as MemberLeadFiltre] ?? r.filtre}
                </td>
                <td className="py-2 px-2 align-top max-w-[220px]">
                  <div className="break-words font-semibold" style={{ color: T.t1 }}>
                    {r.company_name || "—"}
                  </div>
                  {r.url ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all hover:underline text-[10px]"
                      style={{ color: T.acc }}
                    >
                      {r.url}
                    </a>
                  ) : null}
                </td>
                <td className="py-2 px-2 align-top font-mono" style={{ color: T.t3 }}>
                  {r.source_lead_id != null ? `#${r.source_lead_id}` : "—"}
                </td>
                <td className="py-2 px-2 align-top max-w-[140px]">
                  {r.filtre === "prometteur" ? (
                    r.assigned_closer_id ? (
                      <span className="text-[10px] break-words" style={{ color: T.t2 }}>
                        {r.assigned_closer_name ?? `#${r.assigned_closer_id}`}
                      </span>
                    ) : (
                      <span className="text-[10px]" style={{ color: T.t3 }}>
                        Pool
                      </span>
                    )
                  ) : (
                    <span className="text-[10px]" style={{ color: T.t3 }}>
                      —
                    </span>
                  )}
                </td>
                <td className="py-2 px-2 align-top whitespace-nowrap">
                  {r.deleted_at ? (
                    <span style={{ color: "#f87171" }}>Supprimée</span>
                  ) : (
                    <span style={{ color: "#6dc48a" }}>Active</span>
                  )}
                </td>
                <td className="py-2 px-2 align-top whitespace-nowrap text-[10px]" style={{ color: T.t3 }}>
                  {fmtShort(r.updated_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginationBar page={page} pages={pages} total={total} onPage={onPage} />
    </div>
  );
}

function PaginationBar({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (p: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t text-[12px]" style={{ borderColor: T.b1, background: T.bg1 }}>
      <span style={{ color: T.t3 }}>
        Page {page} / {pages} ({total} au total)
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded-md px-2 py-1 font-semibold disabled:opacity-40 border text-[11px]"
          style={{ borderColor: T.b2, color: T.t2 }}
        >
          Précédent
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          className="rounded-md px-2 py-1 font-semibold disabled:opacity-40 border text-[11px]"
          style={{ borderColor: T.b2, color: T.t2 }}
        >
          Suivant
        </button>
      </div>
    </div>
  );
}

function fmtShort(iso: string): string {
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
