"use client";

import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import {
  adminSalesScriptsApi,
  type SalesScriptRow,
  type SalesScriptRowWithUsage,
  type SalesScriptAnalyticsRow,
} from "@/lib/api";
import { T } from "@/lib/theme";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";

const SCRIPTS_KEY = "/admin/sales-scripts";
const SCRIPTS_ANALYTICS_KEY = "/admin/sales-scripts/analytics";

export default function AdminScriptsPage() {
  const { phase, retry } = useAdminPageAccess();
  const { data: rows = [], mutate: mutateList, error } = useSWR(
    phase === "ready" ? SCRIPTS_KEY : null,
    () => adminSalesScriptsApi.list(),
  );
  const { data: analytics = [], mutate: mutateAnalytics } = useSWR(
    phase === "ready" ? SCRIPTS_ANALYTICS_KEY : null,
    () => adminSalesScriptsApi.analytics(),
  );
  const analyticsById = useMemo(() => {
    const m = new Map<number, SalesScriptAnalyticsRow>();
    for (const a of analytics) m.set(a.script_id, a);
    return m;
  }, [analytics]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    sector: "restaurant",
    role_target: "setter" as SalesScriptRow["role_target"],
    hook_index: 1,
    variant_label: "",
    content: "",
    is_active: true,
  });

  const handleDelete = useCallback(
    async (id: number) => {
      if (!confirm("Supprimer ce script ? Les fiches qui l’utilisent perdront la référence.")) return;
      setBusyId(id);
      try {
        await adminSalesScriptsApi.delete(id);
        await Promise.all([mutateList(), mutateAnalytics()]);
      } finally {
        setBusyId(null);
      }
    },
    [mutateList, mutateAnalytics],
  );

  const handleToggleActive = useCallback(
    async (r: SalesScriptRowWithUsage) => {
      setBusyId(r.id);
      try {
        await adminSalesScriptsApi.patch(r.id, { is_active: !r.is_active });
        await Promise.all([mutateList(), mutateAnalytics()]);
      } finally {
        setBusyId(null);
      }
    },
    [mutateList, mutateAnalytics],
  );

  const handleCreate = useCallback(async () => {
    if (!form.content.trim()) return;
    setCreating(true);
    try {
      await adminSalesScriptsApi.create({
        sector: form.sector.trim(),
        role_target: form.role_target,
        hook_index: form.hook_index,
        variant_label: form.variant_label.trim(),
        content: form.content.trim(),
        is_active: form.is_active,
      });
      setForm((f) => ({ ...f, variant_label: "", content: "" }));
      await Promise.all([mutateList(), mutateAnalytics()]);
    } finally {
      setCreating(false);
    }
  }, [form, mutateList, mutateAnalytics]);

  return (
    <AdminPageGate
      phase={phase}
      onRetry={retry}
      forbiddenDescription="Seuls les administrateurs peuvent gérer les scripts de vente."
    >
    <div className="flex flex-col gap-6 max-w-[1200px] w-full min-w-0">
      <div>
        <h1 className="font-syne font-bold text-lg md:text-xl" style={{ color: T.t1 }}>
          Scripts de vente
        </h1>
        <p className="text-[11px] mt-0.5" style={{ color: T.t3 }}>
          Bibliothèque par secteur et rôle — par script : fiches liées et répartition (colonne classement, CRM).
        </p>
      </div>

      {error ? (
        <p className="text-sm" style={{ color: "#f87171" }}>
          {String(error instanceof Error ? error.message : error)}
        </p>
      ) : null}

      <section
        className="rounded-xl border p-4 flex flex-col gap-3"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <h2 className="text-sm font-bold m-0" style={{ color: T.t1 }}>
          Nouveau script
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-[12px]">
          <label className="flex flex-col gap-1">
            <span style={{ color: T.t3 }}>Secteur</span>
            <input
              className="rounded-lg border px-2 py-1.5 outline-none"
              style={{ background: T.bg3, borderColor: T.b1, color: T.t1 }}
              value={form.sector}
              onChange={(e) => setForm((f) => ({ ...f, sector: e.target.value }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span style={{ color: T.t3 }}>Rôle cible</span>
            <select
              className="rounded-lg border px-2 py-1.5 outline-none"
              style={{ background: T.bg3, borderColor: T.b1, color: T.t1 }}
              value={form.role_target}
              onChange={(e) =>
                setForm((f) => ({ ...f, role_target: e.target.value as SalesScriptRow["role_target"] }))
              }
            >
              <option value="setter">Setter</option>
              <option value="closer">Closer</option>
              <option value="both">Les deux</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span style={{ color: T.t3 }}>Hook (1–3)</span>
            <input
              type="number"
              min={1}
              max={3}
              className="rounded-lg border px-2 py-1.5 outline-none"
              style={{ background: T.bg3, borderColor: T.b1, color: T.t1 }}
              value={form.hook_index}
              onChange={(e) => setForm((f) => ({ ...f, hook_index: Number(e.target.value) || 1 }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span style={{ color: T.t3 }}>Libellé</span>
            <input
              className="rounded-lg border px-2 py-1.5 outline-none"
              style={{ background: T.bg3, borderColor: T.b1, color: T.t1 }}
              value={form.variant_label}
              onChange={(e) => setForm((f) => ({ ...f, variant_label: e.target.value }))}
              placeholder="Optionnel"
            />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-[12px]">
          <span style={{ color: T.t3 }}>Contenu</span>
          <textarea
            rows={4}
            className="rounded-lg border px-2 py-2 outline-none resize-y"
            style={{ background: T.bg3, borderColor: T.b1, color: T.t1 }}
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            placeholder="Texte du script / hook…"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[12px]" style={{ color: T.t2 }}>
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            Actif
          </label>
          <button
            type="button"
            disabled={creating || !form.content.trim()}
            onClick={() => void handleCreate()}
            className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-45"
            style={{ background: T.acc, color: "#0f0f0f" }}
          >
            {creating ? "…" : "Créer"}
          </button>
        </div>
      </section>

      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: T.b1, background: T.bg2 }}>
        <table className="w-full text-left text-[11px] border-collapse min-w-[1100px]">
          <thead>
            <tr style={{ borderBottom: `1px solid ${T.b1}`, background: T.bg3 }}>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                ID
              </th>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                Secteur
              </th>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                Rôle
              </th>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                Hook
              </th>
              <th className="py-2 px-2 font-semibold" style={{ color: T.t3 }}>
                Libellé
              </th>
              <th className="py-2 px-2 font-semibold text-center" style={{ color: T.t3 }} title="Fiches avec ce script">
                Total
              </th>
              <th className="py-2 px-2 font-semibold text-center" style={{ color: T.t3 }} title="Non contacté">
                NC
              </th>
              <th className="py-2 px-2 font-semibold text-center" style={{ color: T.t3 }} title="À closer">
                Closer
              </th>
              <th className="py-2 px-2 font-semibold text-center" style={{ color: T.t3 }} title="Attente closing">
                Pool
              </th>
              <th className="py-2 px-2 font-semibold text-center" style={{ color: T.t3 }} title="Recontacter">
                Rct
              </th>
              <th className="py-2 px-2 font-semibold text-center" style={{ color: T.t3 }} title="Perdus">
                Perd
              </th>
              <th className="py-2 px-2 font-semibold text-center" style={{ color: T.t3 }} title="CRM en attente">
                CRM ⏳
              </th>
              <th className="py-2 px-2 font-semibold text-center" style={{ color: T.t3 }} title="CRM envoyé">
                CRM ✓
              </th>
              <th className="py-2 px-2 font-semibold text-right" style={{ color: T.t3 }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const ax = analyticsById.get(r.id);
              return (
              <tr key={r.id} style={{ borderBottom: `1px solid ${T.b1}` }}>
                <td className="py-2 px-2 align-top whitespace-nowrap" style={{ color: T.t2 }}>
                  {r.id}
                </td>
                <td className="py-2 px-2 align-top" style={{ color: T.t1 }}>
                  {r.sector}
                </td>
                <td className="py-2 px-2 align-top" style={{ color: T.t2 }}>
                  {r.role_target}
                </td>
                <td className="py-2 px-2 align-top" style={{ color: T.t2 }}>
                  {r.hook_index}
                </td>
                <td className="py-2 px-2 align-top max-w-[200px]" style={{ color: T.t2 }}>
                  {r.variant_label || "—"}
                </td>
                <td className="py-2 px-2 align-top text-center font-mono tabular-nums" style={{ color: T.acc }}>
                  {ax?.total ?? r.usage_count}
                </td>
                <td className="py-2 px-2 align-top text-center tabular-nums" style={{ color: T.t2 }}>
                  {ax?.non_contacte ?? 0}
                </td>
                <td className="py-2 px-2 align-top text-center tabular-nums" style={{ color: T.t2 }}>
                  {ax?.prometteur ?? 0}
                </td>
                <td className="py-2 px-2 align-top text-center tabular-nums" style={{ color: T.t2 }}>
                  {ax?.attente_closing ?? 0}
                </td>
                <td className="py-2 px-2 align-top text-center tabular-nums" style={{ color: T.t2 }}>
                  {ax?.recontacter ?? 0}
                </td>
                <td className="py-2 px-2 align-top text-center tabular-nums" style={{ color: T.t2 }}>
                  {ax?.leads_perdu ?? 0}
                </td>
                <td className="py-2 px-2 align-top text-center tabular-nums" style={{ color: T.t2 }}>
                  {ax?.crm_pending ?? 0}
                </td>
                <td className="py-2 px-2 align-top text-center tabular-nums" style={{ color: T.t2 }}>
                  {ax?.crm_sent ?? 0}
                </td>
                <td className="py-2 px-2 align-top text-right whitespace-nowrap">
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => void handleToggleActive(r)}
                    className="text-[11px] font-semibold underline mr-2 disabled:opacity-45"
                    style={{ color: T.t2 }}
                  >
                    {r.is_active ? "Désactiver" : "Activer"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => void handleDelete(r.id)}
                    className="text-[11px] font-semibold underline disabled:opacity-45"
                    style={{ color: "#f87171" }}
                  >
                    Supprimer
                  </button>
                </td>
              </tr>
            );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? (
          <p className="text-[12px] p-4 m-0" style={{ color: T.t3 }}>
            Aucun script (seed au premier démarrage backend).
          </p>
        ) : null}
      </div>
    </div>
    </AdminPageGate>
  );
}
