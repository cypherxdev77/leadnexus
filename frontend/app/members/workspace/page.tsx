"use client";

import { T } from "@/lib/theme";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";
import AdminMemberWorkspaceOverview from "@/components/dashboard/AdminMemberWorkspaceOverview";

export default function AdminMemberWorkspacePage() {
  const { phase, retry } = useAdminPageAccess();

  return (
    <AdminPageGate
      phase={phase}
      onRetry={retry}
      forbiddenDescription="Seuls les administrateurs peuvent consulter le tableau de bord équipe (setters, closers, productivité)."
    >
      <div className="flex flex-col gap-4 max-w-[1400px] w-full min-w-0">
        <div>
          <h1 className="font-syne font-bold text-lg md:text-xl" style={{ color: T.t1 }}>
            Activité équipe
          </h1>
          <p className="text-[11px] mt-0.5" style={{ color: T.t3 }}>
            Classement, tâches et productivité — vue administrateur
          </p>
        </div>
        <AdminMemberWorkspaceOverview />
      </div>
    </AdminPageGate>
  );
}
