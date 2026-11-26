"use client";

import AdminDashboard from "@/components/dashboard/AdminDashboard";
import MemberDashboard from "@/components/dashboard/MemberDashboard";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isAdminRole, isWorkspaceMemberRole } from "@/lib/user-role";
import { T } from "@/lib/theme";

/**
 * Vue d’accueil : les rôles setter / closer / membre voient toujours le dashboard personnel,
 * jamais les stats globales admin. Seul un vrai administrateur (hors espace membre) a la vue admin.
 */
type DashboardMode = "loading" | "admin" | "member";

function resolveDashboardMode(role: string | undefined | null): DashboardMode {
  if (isWorkspaceMemberRole(role)) {
    return "member";
  }
  if (isAdminRole(role)) {
    return "admin";
  }
  return "member";
}

export default function DashboardPage() {
  const { data: me, error, isLoading } = useAuthMe();
  const mode: DashboardMode = isLoading && !me && !error ? "loading" : resolveDashboardMode(me?.role);

  if (error && !me) {
    return (
      <div className="max-w-md rounded-xl border p-6" style={{ background: T.bg2, borderColor: T.b1 }}>
        <p className="font-syne font-bold text-base mb-2" style={{ color: T.t1 }}>
          Session invalide ou expirée
        </p>
        <p className="text-sm" style={{ color: T.t3 }}>
          Impossible de charger votre profil. Reconnectez-vous (le jeton JWT peut être expiré ou le serveur
          indisponible).
        </p>
        <a
          href="/login"
          className="inline-block mt-4 text-sm font-semibold underline"
          style={{ color: T.acc }}
        >
          Aller à la connexion
        </a>
      </div>
    );
  }

  if (mode === "loading") {
    return (
      <div className="text-sm py-8" style={{ color: T.t3 }}>
        Chargement du tableau de bord…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {mode === "admin" ? (
        <>
          <div>
            <h1 className="font-syne font-bold text-lg md:text-xl" style={{ color: T.t1 }}>
              Tableau de bord
            </h1>
            <p className="text-[11px] mt-0.5" style={{ color: T.t3 }}>
              Vue globale — pipeline & leads
            </p>
          </div>
          <AdminDashboard />
        </>
      ) : (
        <MemberDashboard />
      )}
    </div>
  );
}
