/**
 * Point d’entrée unique pour lancer le didacticiel adapté au rôle (topbar « ? »).
 */
import { isCloserRole, isSetterCloserRole, isSetterRole } from "@/lib/user-role";

export function getMemberCoachStartUrl(role: string | undefined | null): string {
  if (!role) return "/member/leads?coach=nav";
  if (isSetterCloserRole(role)) return "/member/leads?coachDual=roles";
  if (isCloserRole(role) && !isSetterRole(role)) return "/member/leads?coachCloser=nav";
  return "/member/leads?coach=nav";
}
