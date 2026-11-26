"use client";

import { useEffect, useState } from "react";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isAdminRole, readStoredAuthUser } from "@/lib/user-role";
import { T } from "@/lib/theme";

const STORAGE_KEY = "leadsqg_admin_onboarding_v1_done";

const STEPS = [
  {
    title: "Vue d’ensemble administrateur",
    body:
      "Le tableau de bord résume les leads, le pipeline et l’activité. Utilisez la barre latérale pour accéder aux Membres, aux Scripts, à l’Acquisition (leads, campagnes, tags) et à l’Agent IA.",
  },
  {
    title: "Acquisition & pipeline",
    body:
      "L’onglet Acquisition regroupe le moteur de scraping et le suivi des jobs. Les leads globaux sont sous « Leads » ; les campagnes email et la qualification par tags / catégories complètent le flux.",
  },
  {
    title: "Équipe & classement",
    body:
      "« Équipe » permet de gérer les comptes, rôles et intégration CrmNexus. Le classement membres et l’espace collaborateur donnent la visibilité sur l’activité des setters et closers — utile pour le pilotage.",
  },
];

/**
 * Première visite admin : 3 écrans d’introduction (stockage local, pas de champ API).
 */
export default function AdminOnboarding() {
  const { data: me } = useAuthMe();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (localStorage.getItem(STORAGE_KEY) === "1") return;
    } catch {
      return;
    }
    const r = me?.role ?? readStoredAuthUser()?.role;
    if (r && isAdminRole(r)) {
      setOpen(true);
    }
  }, [me?.role]);

  const finish = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  if (!open) return null;

  const content = STEPS[step];
  const isLast = step >= STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.75)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-onb-title"
    >
      <div
        className="w-full max-w-md rounded-xl border p-6 flex flex-col gap-4 shadow-xl"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <div
          className="inline-flex self-start items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
          style={{ background: T.acc + "20", color: T.acc }}
        >
          Administrateur
        </div>
        <div className="flex gap-1.5">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className="h-1 flex-1 rounded-full transition-colors"
              style={{ background: i <= step ? T.acc : T.b2 }}
            />
          ))}
        </div>
        <h2 id="admin-onb-title" className="font-syne font-bold text-lg" style={{ color: T.t1 }}>
          {content.title}
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: T.t2 }}>
          {content.body}
        </p>
        <div className="flex flex-wrap gap-2 justify-end pt-2">
          {!isLast && (
            <button
              type="button"
              className="text-sm font-semibold px-3 py-2 rounded-lg"
              style={{ color: T.t3 }}
              onClick={() => setStep((s) => s + 1)}
            >
              Suivant
            </button>
          )}
          {isLast && (
            <button
              type="button"
              className="text-sm font-semibold px-4 py-2 rounded-lg"
              style={{ background: T.acc, color: "#0a0a0a" }}
              onClick={finish}
            >
              Compris
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
