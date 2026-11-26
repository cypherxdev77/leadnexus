"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isSetterRole, readStoredAuthUser } from "@/lib/user-role";
import { M } from "@/lib/member-theme";
import SetterTutorialSandbox from "@/components/member/SetterTutorialSandbox";

/**
 * Atelier setter — simulation complète (mock) sans toucher aux données réelles.
 */
export default function TutorialLabPage() {
  const router = useRouter();
  const { data: user, isLoading } = useAuthMe();
  const role = user?.role ?? readStoredAuthUser()?.role;

  useEffect(() => {
    if (isLoading) return;
    if (user && !isSetterRole(role)) {
      router.replace("/settings");
    }
  }, [isLoading, user, role, router]);

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 animate-fade-in px-6">
        <div
          className="h-11 w-11 rounded-full border-2 border-t-transparent animate-spin-slow"
          style={{ borderColor: M.acc }}
          aria-hidden
        />
        <p className="text-[13px] m-0 font-medium" style={{ color: M.textSecondary }}>
          Préparation de l’atelier setter…
        </p>
      </div>
    );
  }

  if (user && !isSetterRole(role)) {
    return null;
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-4 animate-fade-in">
      <header className="px-1 pt-1 shrink-0 tutorial-step-crossfade">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] m-0" style={{ color: M.acc }}>
          Parcours guidé
        </p>
        <h2 className="font-syne font-bold text-lg md:text-xl m-0 mt-1" style={{ color: M.textPrimary }}>
          Atelier setter — simulation complète
        </h2>
        <p className="text-[12px] mt-1.5 m-0 max-w-2xl leading-relaxed" style={{ color: M.textSecondary }}>
          Base centrale (pool partagé), premier classement vers « Non contacté », fiche détail, scripts, remise en base — puis
          rappel du handoff closer / CRM. Données fictives ; le panneau du bas et les surbrillances guident chaque clic.
        </p>
      </header>
      <SetterTutorialSandbox />
    </div>
  );
}
