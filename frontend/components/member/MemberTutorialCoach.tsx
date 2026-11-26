"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isSetterRole, readStoredAuthUser } from "@/lib/user-role";
import { M } from "@/lib/member-theme";
import {
  isSetterTutorialId,
  SETTER_TUTORIALS,
  type SetterTutorialId,
} from "@/lib/member-tutorial-setter";

/**
 * Mode didacticiel interactif (setter) : bandeau + panneau d’étapes, piloté par `?coach=nav|base|…`.
 * Ne s’affiche que sur `/member/leads` pour les comptes setter.
 */
export default function MemberTutorialCoach() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: user } = useAuthMe();
  const role = user?.role ?? readStoredAuthUser()?.role;

  const coachRaw = searchParams.get("coach");
  const dualActive = Boolean(searchParams.get("coachDual"));
  const isSetter = isSetterRole(role);
  const active =
    pathname === "/member/leads" &&
    coachRaw &&
    isSetterTutorialId(coachRaw) &&
    isSetter &&
    !dualActive;

  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [coachRaw]);

  const def = active ? SETTER_TUTORIALS[coachRaw as SetterTutorialId] : null;
  const steps = def?.steps ?? [];
  const current = steps[step];
  const isLast = def != null && step >= steps.length - 1;

  const closeCoach = useCallback(() => {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("coach");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
    setStep(0);
  }, [pathname, router, searchParams]);

  const handleNext = useCallback(() => {
    if (!def || !current) return;
    if (isLast) {
      closeCoach();
      return;
    }
    if (current.nextUrl) {
      router.replace(current.nextUrl);
    }
    setStep((s) => s + 1);
  }, [def, current, isLast, closeCoach, router]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCoach();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, closeCoach]);

  if (!active || !def || !current) return null;

  return (
    <>
      <div
        className="shrink-0 z-[140] px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-wide border-b"
        style={{
          background: M.acc + "22",
          borderColor: M.acc + "44",
          color: M.acc,
        }}
      >
        Mode didacticiel — {def.label} ({step + 1}/{steps.length})
      </div>

      <div
        className="fixed bottom-0 left-0 right-0 z-[150] p-4 md:p-5 pointer-events-none flex justify-center md:justify-end"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        <div
          className="tutorial-coach-shell pointer-events-auto w-full max-w-lg rounded-xl border shadow-2xl flex flex-col gap-3 p-4 md:p-5 backdrop-blur-sm"
          style={{
            background: `${M.surface}f2`,
            borderColor: M.acc + "44",
            boxShadow: `0 -12px 48px rgba(0,0,0,0.45), 0 0 0 1px ${M.acc}22`,
          }}
          role="dialog"
          aria-labelledby="tutorial-coach-title"
          aria-live="polite"
        >
          <div className="flex justify-between items-start gap-2">
            <div key={step} className="tutorial-step-crossfade flex-1 min-w-0 flex flex-col gap-2 pr-1">
              <h2 id="tutorial-coach-title" className="font-syne font-bold text-base m-0" style={{ color: M.textPrimary }}>
                {current.title}
              </h2>
              <p className="text-[13px] leading-relaxed m-0" style={{ color: M.textSecondary }}>
                {current.body}
              </p>
            </div>
            <button
              type="button"
              onClick={closeCoach}
              className="shrink-0 rounded-md p-1 text-lg leading-none opacity-70 hover:opacity-100"
              style={{ color: M.textMuted }}
              aria-label="Quitter le didacticiel"
            >
              ×
            </button>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={closeCoach}
              className="rounded-lg px-3 py-2 text-[12px] font-semibold border"
              style={{ borderColor: M.borderDefault, color: M.textMuted, background: M.elevated }}
            >
              Quitter
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg px-4 py-2 text-[12px] font-semibold"
              style={{ background: M.acc, color: M.onAcc }}
            >
              {isLast ? "Terminer" : "Suivant"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
