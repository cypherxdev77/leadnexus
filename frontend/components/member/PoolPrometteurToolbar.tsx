"use client";

import { useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { M } from "@/lib/member-theme";
import type { PoolAgeQuery } from "@/lib/member-pool-age";

const AGE_OPTIONS: { id: PoolAgeQuery; label: string; hint: string }[] = [
  { id: "all", label: "Toutes", hint: "Toutes les fiches du pool" },
  { id: "fresh", label: "Récent", hint: "Dernière activité il y a moins de 24 h" },
  { id: "warn", label: "À surveiller", hint: "Entre 24 h et 3 j sans activité" },
  { id: "stale", label: "Urgent", hint: "Plus de 3 j sans activité sur la fiche" },
];

const ORDER_OPTIONS: { id: "asc" | "desc"; label: string }[] = [
  { id: "asc", label: "Plus anciennes d’abord" },
  { id: "desc", label: "Plus récentes d’abord" },
];

/**
 * Contrôles interactifs pour la vue « À closer » (setters + closers) :
 * filtre par tranche d’attente, tri par dernière activité.
 * Paramètres d’URL : `age`, `poolOrder` (optionnels, défauts = toutes + anciennes d’abord).
 */
export default function PoolPrometteurToolbar() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const age = (searchParams.get("age") as PoolAgeQuery | null) ?? "all";
  const validAge = AGE_OPTIONS.some((o) => o.id === age) ? age : "all";
  const poolOrder = searchParams.get("poolOrder") === "desc" ? "desc" : "asc";

  const pushParams = useCallback(
    (mutate: (p: URLSearchParams) => void) => {
      const next = new URLSearchParams(searchParams.toString());
      mutate(next);
      next.delete("page");
      router.replace(`/member/leads?${next.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const setAge = (id: PoolAgeQuery) => {
    pushParams((p) => {
      if (id === "all") p.delete("age");
      else p.set("age", id);
    });
  };

  const setOrder = (id: "asc" | "desc") => {
    pushParams((p) => {
      if (id === "asc") p.delete("poolOrder");
      else p.set("poolOrder", "desc");
    });
  };

  return (
    <div
      className="rounded-xl border p-3 flex flex-col gap-3"
      style={{ borderColor: M.borderSubtle, background: M.elevated }}
      role="region"
      aria-label="Filtres et tri du pool À closer"
    >
      <p className="text-[11px] leading-snug" style={{ color: M.textMuted }}>
        <strong style={{ color: M.textSecondary }}>Priorité du pool</strong> — filtrez par ancienneté de la{" "}
        <strong>dernière activité</strong> sur la fiche, et changez l’ordre d’affichage. Les setters et les closers
        utilisent les mêmes réglages (lien partageable).
      </p>
      <div className="flex flex-col sm:flex-row flex-wrap gap-3">
        <div className="flex flex-col gap-1.5 min-w-0 flex-1">
          <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: M.textMuted }}>
            Attente (pastille)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {AGE_OPTIONS.map((o) => {
              const active = validAge === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  title={o.hint}
                  onClick={() => setAge(o.id)}
                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity"
                  style={{
                    borderColor: active ? M.accDim : M.borderSubtle,
                    background: active ? M.accBg : "transparent",
                    color: active ? M.acc : M.textSecondary,
                  }}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 min-w-0 sm:min-w-[200px]">
          <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: M.textMuted }}>
            Ordre (dernière maj)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {ORDER_OPTIONS.map((o) => {
              const active = poolOrder === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setOrder(o.id)}
                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-opacity"
                  style={{
                    borderColor: active ? M.accDim : M.borderSubtle,
                    background: active ? M.accBg : "transparent",
                    color: active ? M.acc : M.textSecondary,
                  }}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
