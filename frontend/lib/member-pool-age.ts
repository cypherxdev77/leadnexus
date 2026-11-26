/**
 * Ancienneté des fiches « À closer » (pool prometteur) — sans nouveau champ DB.
 * La couleur / priorité s’appuie sur la dernière activité (`updated_at`) :
 * une fiche non traitée depuis longtemps reste « stale » même si la création date d’il y a longtemps.
 */

export type PoolAgeBucket = "fresh" | "warn" | "stale";

const H_WARN = 24;
const H_STALE = 72;

/** Heures depuis une date ISO (updated_at conseillé pour le pool). */
export function hoursSinceIso(iso: string): number {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, (Date.now() - t) / 36e5);
}

export function poolAgeBucketFromUpdatedAt(iso: string): PoolAgeBucket {
  const h = hoursSinceIso(iso);
  if (h < H_WARN) return "fresh";
  if (h < H_STALE) return "warn";
  return "stale";
}

export const POOL_AGE_STYLES: Record<
  PoolAgeBucket,
  { label: string; bg: string; border: string; color: string; rowTint?: string }
> = {
  fresh: {
    label: "< 24 h",
    bg: "#052e16",
    border: "#166534",
    color: "#86efac",
  },
  warn: {
    label: "24 h – 3 j",
    bg: "#422006",
    border: "#a16207",
    color: "#fcd34d",
  },
  stale: {
    label: "> 3 j",
    bg: "#450a0a",
    border: "#991b1b",
    color: "#fca5a5",
    rowTint: "rgba(127, 29, 29, 0.12)",
  },
};

/** Libellé court pour l’UI : « Maj il y a 2 j » */
export function formatAgoShortFr(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const sec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (sec < 60) return "à l’instant";
  const min = Math.floor(sec / 60);
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 14) return `il y a ${d} j`;
  const w = Math.floor(d / 7);
  return `il y a ${w} sem.`;
}

export function fmtDateTimeFr(iso: string): string {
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

/** Filtre client sur la pastille d’attente (basée sur `updated_at`). */
export type PoolAgeQuery = "all" | PoolAgeBucket;

export function parsePoolAgeParam(raw: string | null): PoolAgeQuery {
  if (raw === "fresh" || raw === "warn" || raw === "stale") return raw;
  return "all";
}

export function filterRowsByPoolAge<T extends { updated_at: string }>(
  rows: T[],
  age: PoolAgeQuery,
): T[] {
  if (age === "all") return rows;
  return rows.filter((r) => poolAgeBucketFromUpdatedAt(r.updated_at) === age);
}

/** Tri côté client sur la dernière activité (cohérent avec les pastilles). */
export function sortRowsByPoolUpdatedAt<T extends { updated_at: string }>(
  rows: T[],
  order: "asc" | "desc",
): T[] {
  return [...rows].sort((a, b) => {
    const ta = new Date(a.updated_at).getTime();
    const tb = new Date(b.updated_at).getTime();
    if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
    return order === "asc" ? ta - tb : tb - ta;
  });
}
