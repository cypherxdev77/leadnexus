"use client";

import { useEffect } from "react";
import { memberPresenceApi } from "@/lib/api";
import type { UserRole } from "@/lib/api";
import { canPostLeadPresence } from "@/lib/user-role";
import { devDebug } from "@/lib/devDebug";

export function useMemberClassementPresence(meRole: UserRole | undefined, presenceBaseLeadId: number | null) {
  useEffect(() => {
    if (!canPostLeadPresence(meRole)) {
      void memberPresenceApi.setViewingLead(null).catch((e) => devDebug("presence-classement", e));
      return;
    }
    void memberPresenceApi.setViewingLead(presenceBaseLeadId).catch((e) => devDebug("presence-classement", e));
    return () => {
      void memberPresenceApi.setViewingLead(null).catch((e) => devDebug("presence-classement", e));
    };
  }, [presenceBaseLeadId, meRole]);
}
