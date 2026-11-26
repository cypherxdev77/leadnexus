export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(date));
}

export function formatScore(score: number): string {
  return `${score.toFixed(1)}/10`;
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    nc: "bg-neutral-900/40 text-neutral-400 border border-neutral-700/40",
    ct: "bg-sky-950/50 text-sky-400 border border-sky-800/40",
    pm: "bg-emerald-950/50 text-emerald-400 border border-emerald-800/40",
    rdv: "bg-amber-950/50 text-amber-400 border border-amber-800/40",
    kol: "bg-red-950/50 text-red-400 border border-red-900/40",
    draft: "bg-slate-800 text-slate-400 border border-slate-700",
    running: "bg-indigo-900/40 text-indigo-300 border border-indigo-700/40",
    done: "bg-emerald-900/40 text-emerald-300 border border-emerald-700/40",
    error: "bg-red-900/40 text-red-300 border border-red-700/40",
    paused: "bg-amber-900/40 text-amber-300 border border-amber-700/40",
    pending: "bg-slate-800 text-slate-400 border border-slate-700",
    failed: "bg-red-900/40 text-red-300 border border-red-700/40",
    sent: "bg-emerald-900/40 text-emerald-300 border border-emerald-700/40",
    bounced: "bg-orange-900/40 text-orange-300 border border-orange-700/40",
  };
  return map[status] ?? "bg-slate-800 text-slate-400 border border-slate-700";
}

export function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen) + "…";
}

/** Lien `tel:` pour déclencher l’appel (mobile / softphone). */
/**
 * Si le backend ou une ancienne analyse a stocké l'objet JSON entier dans `synthesis`,
 * n'affiche que le texte du champ `synthesis`.
 */
export function getDisplaySynthesis(text: string | null | undefined): string {
  if (!text?.trim()) return "";
  const t = text.trim();
  if (!t.startsWith("{") || !t.includes('"synthesis"')) return t;
  try {
    const parsed = JSON.parse(t) as { synthesis?: unknown };
    if (typeof parsed.synthesis === "string" && parsed.synthesis.trim()) {
      return parsed.synthesis.trim();
    }
  } catch {
    /* JSON tronqué */
  }
  const m = t.match(/"synthesis"\s*:\s*"((?:[^"\\]|\\.)*)"/s);
  if (m?.[1]) {
    return m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return t;
}

export function phoneToTelHref(display: string): string | null {
  const raw = display.trim();
  if (!raw) return null;
  const digits = raw.replace(/[\s.\u00a0\-()]/g, "");
  if (!/^\+?\d{6,}$/.test(digits)) return null;
  if (digits.startsWith("+")) return `tel:${digits}`;
  if (digits.startsWith("00") && digits.length > 4) return `tel:+${digits.slice(2)}`;
  if (digits.startsWith("0") && digits.length === 10) return `tel:+33${digits.slice(1)}`;
  return `tel:${digits}`;
}

export function getScoreColorClass(score: number): string {
  if (score >= 7) return "text-emerald-400";
  if (score >= 4) return "text-amber-400";
  return "text-red-400";
}
