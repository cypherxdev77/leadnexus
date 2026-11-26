import type { AuthUser } from "@/lib/api";
import { isAdminRole } from "@/lib/user-role";

export type AdminPagePhase = "loading" | "error" | "forbidden" | "ready";

/**
 * Logique pure des gates admin (alignée sur `useAdminPageAccess`).
 * Erreur réseau sans `me` → `error`, pas `forbidden`.
 */
export function computeAdminPagePhase(
  me: AuthUser | undefined,
  error: unknown,
  isLoading: boolean,
): AdminPagePhase {
  if (me && isAdminRole(me.role)) return "ready";
  if (me && !isAdminRole(me.role)) return "forbidden";
  if (isLoading && !me) return "loading";
  if (error && !me) return "error";
  if (!me) return "loading";
  return "forbidden";
}
