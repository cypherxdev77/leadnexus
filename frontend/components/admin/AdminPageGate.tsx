"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { T } from "@/lib/theme";
import type { AdminPagePhase } from "@/hooks/useAdminPageAccess";

type AdminPageGateProps = {
  phase: AdminPagePhase;
  onRetry: () => void;
  /** Titre sous « Accès réservé » (phase forbidden) */
  forbiddenTitle?: string;
  forbiddenDescription?: string;
  children: ReactNode;
};

/**
 * Enveloppe pages admin : chargement, erreur réseau (réessayer), refus métier, contenu.
 */
export function AdminPageGate({
  phase,
  onRetry,
  forbiddenTitle = "Accès réservé",
  forbiddenDescription = "Seuls les administrateurs peuvent accéder à cette page.",
  children,
}: AdminPageGateProps) {
  if (phase === "loading") {
    return (
      <div className="text-sm py-8" style={{ color: T.t3 }}>
        Chargement…
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="max-w-md rounded-xl border p-6" style={{ background: T.bg2, borderColor: T.b1 }}>
        <p className="font-syne font-bold text-base mb-2" style={{ color: T.t1 }}>
          Impossible de vérifier vos droits
        </p>
        <p className="text-sm" style={{ color: T.t3 }}>
          Le serveur est peut-être temporairement indisponible ou le réseau a été interrompu. Réessayez.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            className="text-sm font-semibold px-3 py-1.5 rounded-md border"
            style={{ color: T.t1, borderColor: T.b1 }}
            onClick={onRetry}
          >
            Réessayer
          </button>
          <Link href="/" className="text-sm font-semibold underline self-center" style={{ color: T.acc }}>
            Retour au tableau de bord
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "forbidden") {
    return (
      <div className="max-w-md rounded-xl border p-6" style={{ background: T.bg2, borderColor: T.b1 }}>
        <p className="font-syne font-bold text-base mb-2" style={{ color: T.t1 }}>
          {forbiddenTitle}
        </p>
        <p className="text-sm" style={{ color: T.t3 }}>
          {forbiddenDescription}
        </p>
        <Link href="/" className="inline-block mt-4 text-sm font-semibold underline" style={{ color: T.acc }}>
          Retour au tableau de bord
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
