"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { isWorkspaceMemberRole } from "@/lib/user-role";
import { M } from "@/lib/member-theme";
import { useAuthMe } from "@/hooks/useAuthMe";

/**
 * Zone principale : police DM Sans + padding type template pour les membres.
 */
export default function MemberMain({ children }: { children: React.ReactNode }) {
  const { data: me } = useAuthMe();

  const isMember = useMemo(
    () => (me?.role ? isWorkspaceMemberRole(me.role) : false),
    [me?.role],
  );

  return (
    <main
      className={cn("flex-1 overflow-y-auto min-w-0", !isMember && "p-4 md:p-6")}
      style={{
        padding: isMember ? "28px 24px 36px" : undefined,
        fontFamily: isMember ? "var(--font-dm-sans), system-ui, sans-serif" : undefined,
        color: isMember ? M.textPrimary : undefined,
        background: isMember ? M.canvas : undefined,
      }}
    >
      {isMember ? (
        <div className="mx-auto w-full max-w-[1280px]">{children}</div>
      ) : (
        children
      )}
    </main>
  );
}
