"use client";

import { useEffect, useState } from "react";
import { authApi, type UserRole } from "@/lib/api";
import { readStoredAuthUser } from "@/lib/user-role";
import { devDebug } from "@/lib/devDebug";

/** Auth minimal pour la page membre leads (id + rôle) — aligné sur le cache local + `/auth/me`. */
export function useMemberLeadsAuthMe() {
  const [me, setMe] = useState<{ id: number; role?: UserRole } | null>(() => {
    const stored = readStoredAuthUser();
    return stored ? { id: stored.id, role: stored.role } : null;
  });
  useEffect(() => {
    const load = () => {
      authApi
        .me()
        .then((u) => setMe({ id: u.id, role: u.role }))
        .catch((e) => devDebug("member-leads-authMe", e));
    };
    load();
    window.addEventListener("user-updated", load);
    return () => window.removeEventListener("user-updated", load);
  }, []);
  return me;
}
