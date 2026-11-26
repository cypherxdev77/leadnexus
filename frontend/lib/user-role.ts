import type { AuthUser, UserRole } from "@/lib/api";
import { AUTH_USER_KEY } from "@/lib/api";
import { isAdminRole } from "./user-role-guards";

/** Réexport direct depuis `user-role-guards` (évite des exports `undefined` avec Webpack quand import + export nommé sont séparés). */
export {
  isAdminRole,
  canPostLeadPresence,
  isCloserRole,
  isPureCloserRole,
  isSetterCloserRole,
  isSetterLikeRole,
  isSetterRole,
  isWorkspaceMemberRole,
} from "./user-role-guards";

/** Préfère le champ `role` ; si absent (ancien cache), considère non-admin. */
export const isAdminUser = (u: Pick<AuthUser, "role"> | null | undefined): boolean => {
  return isAdminRole(u?.role as UserRole | undefined);
};

/** Lit l’utilisateur stocké (client uniquement). */
export function readStoredAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}
