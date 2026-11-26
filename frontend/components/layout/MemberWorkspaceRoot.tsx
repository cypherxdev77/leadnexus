"use client";

import { useMemo } from "react";
import { isWorkspaceMemberRole } from "@/lib/user-role";
import { T } from "@/lib/theme";
import { M } from "@/lib/member-theme";
import { useMemberWorkspaceSSE } from "@/hooks/useMemberWorkspaceSSE";
import { useAuthMe } from "@/hooks/useAuthMe";

export default function MemberWorkspaceRoot({ children }: { children: React.ReactNode }) {
  const { data: me } = useAuthMe();

  const bg = useMemo(() => {
    if (!me?.role) return T.bg0;
    return isWorkspaceMemberRole(me.role) ? M.canvas : T.bg0;
  }, [me?.role]);

  useMemberWorkspaceSSE(isWorkspaceMemberRole(me?.role));

  return (
    <div className="flex h-screen overflow-hidden transition-colors duration-150" style={{ background: bg }}>
      {children}
    </div>
  );
}
