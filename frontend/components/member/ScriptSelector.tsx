"use client";

import { useEffect, useMemo, useState } from "react";
import { M } from "@/lib/member-theme";
import { memberClassementApi, salesScriptsApi, type MemberClassementRow, type SalesScriptRow, type UserRole } from "@/lib/api";
import { isCloserRole, isPureCloserRole } from "@/lib/user-role";
import type { MemberLeadFiltre } from "@/lib/member-leads-local";

const SECTORS: { value: string; label: string }[] = [
  { value: "restaurant", label: "Restauration" },
  { value: "hotel", label: "Hôtellerie" },
  { value: "immobilier", label: "Immobilier" },
];

function resolveForRole(role: UserRole | undefined, listFiltre: string): "setter" | "closer" {
  if (isPureCloserRole(role)) return "closer";
  const pool = listFiltre === "prometteur" || listFiltre === "attente_closing";
  if (pool && isCloserRole(role)) return "closer";
  return "setter";
}

export default function ScriptSelector({
  classement,
  baseLeadSector,
  listFiltre,
  userRole,
  onPatched,
}: {
  /** Fiche classement si elle existe — sinon scripts en lecture seule (secteur via baseLeadSector). */
  classement: MemberClassementRow | null;
  /** Secteur du lead base (API) quand pas de fiche classement. */
  baseLeadSector?: string | null;
  listFiltre: MemberLeadFiltre | string;
  userRole?: UserRole;
  onPatched?: (row: MemberClassementRow) => void;
}) {
  const canAttach = Boolean(classement && onPatched);
  const forRole = useMemo(() => resolveForRole(userRole, listFiltre), [userRole, listFiltre]);

  const initialSector = useMemo(() => {
    const raw = String(classement?.sector ?? baseLeadSector ?? "").trim().toLowerCase();
    return SECTORS.some((s) => s.value === raw) ? raw : "restaurant";
  }, [classement?.sector, baseLeadSector]);

  const [sector, setSector] = useState(initialSector);
  useEffect(() => {
    setSector(initialSector);
  }, [initialSector]);

  const [scripts, setScripts] = useState<SalesScriptRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    salesScriptsApi
      .list({ sector, for_role: forRole })
      .then((rows) => {
        if (!cancelled) setScripts(rows);
      })
      .catch(() => {
        if (!cancelled) setScripts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sector, forRole]);

  const sorted = useMemo(() => {
    const rows = scripts ?? [];
    return [...rows].sort((a, b) => a.hook_index - b.hook_index || a.id - b.id);
  }, [scripts]);

  const handleUse = async (scriptId: number) => {
    if (!classement || !onPatched) return;
    setBusyId(scriptId);
    try {
      const updated = await memberClassementApi.update(classement.id, { script_used_id: scriptId });
      onPatched(updated);
    } finally {
      setBusyId(null);
    }
  };

  const handleClear = async () => {
    if (!classement || !onPatched) return;
    setBusyId(-1);
    try {
      const updated = await memberClassementApi.update(classement.id, { script_used_id: null });
      onPatched(updated);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="rounded-lg border p-3 space-y-3"
      style={{ borderColor: M.borderSubtle, background: M.elevated }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase m-0" style={{ color: M.textMuted }}>
          Scripts — création site web
        </p>
        {classement?.script_used_label ? (
          <span
            className="text-[10px] font-bold uppercase rounded-full px-2 py-0.5 border"
            style={{ borderColor: M.acc + "66", color: M.acc, background: M.acc + "14" }}
          >
            Script utilisé
          </span>
        ) : null}
      </div>

      {!classement ? (
        <p className="text-[11px] m-0 leading-relaxed" style={{ color: M.textMuted }}>
          Accroches pour parler vitrine / site (hooks 1 à 4) selon le secteur — pas d’autre offre que le web. Ajoutez ce lead à votre classement pour enregistrer le script utilisé sur la fiche.
        </p>
      ) : null}

      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold" style={{ color: M.textMuted }}>
          Secteur
        </span>
        <select
          value={sector}
          onChange={(e) => setSector(e.target.value)}
          className="rounded-lg border px-2 py-1.5 text-sm outline-none"
          style={{ background: M.surface, borderColor: M.borderDefault, color: M.textPrimary }}
        >
          {SECTORS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      {loading ? (
        <p className="text-[12px] m-0" style={{ color: M.textMuted }}>
          Chargement…
        </p>
      ) : sorted.length === 0 ? (
        <p className="text-[12px] m-0" style={{ color: M.textMuted }}>
          Aucun script pour ce secteur et ce rôle.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5 m-0 p-0 list-none">
          {sorted.map((s) => (
            <li key={s.id} className="m-0">
              <details
                className="group/script rounded-md border overflow-hidden"
                style={{ borderColor: M.borderSubtle, background: M.surface }}
              >
                <summary
                  className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-2 pr-2 text-left [&::-webkit-details-marker]:hidden"
                  style={{ color: M.textPrimary }}
                >
                  <span className="min-w-0 flex-1 text-[11px] font-semibold leading-snug">
                    <span className="text-[10px] font-bold uppercase opacity-60" style={{ color: M.textMuted }}>
                      Hook {s.hook_index}
                    </span>
                    {s.variant_label ? (
                      <span className="font-normal opacity-90"> — {s.variant_label}</span>
                    ) : null}
                  </span>
                  <span
                    className="shrink-0 text-[10px] opacity-50 transition-transform duration-200 group-open/script:rotate-180"
                    aria-hidden
                  >
                    ▼
                  </span>
                </summary>
                <div className="space-y-2 border-t px-2.5 py-2" style={{ borderColor: M.borderSubtle }}>
                  <p
                    className="text-[12px] whitespace-pre-wrap m-0 leading-relaxed"
                    style={{ color: M.textSecondary }}
                  >
                    {s.content}
                  </p>
                  {canAttach ? (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleUse(s.id)}
                      className="rounded-md px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-45"
                      style={{ background: M.acc, color: M.onAcc }}
                    >
                      {busyId === s.id ? "…" : "Utiliser ce script"}
                    </button>
                  ) : null}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}

      {canAttach && classement != null && classement.script_used_id != null ? (
        <button
          type="button"
          disabled={busyId !== null}
          onClick={() => void handleClear()}
          className="text-[11px] font-semibold underline disabled:opacity-45"
          style={{ color: M.textMuted }}
        >
          {busyId === -1 ? "…" : "Retirer le script de la fiche"}
        </button>
      ) : null}
    </div>
  );
}
