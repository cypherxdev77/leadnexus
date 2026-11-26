"use client";

import { useEffect, useMemo } from "react";
import { memberPresenceApi } from "@/lib/api";
import type { Lead } from "@/lib/types";
import type { UserRole } from "@/lib/api";
import { canPostLeadPresence } from "@/lib/user-role";
import { devDebug } from "@/lib/devDebug";

export function useMemberApiListPresence(
  meRole: UserRole | undefined,
  classifyLead: Lead | null,
  infoLead: Lead | null,
) {
  const apiListPresence = useMemo(() => {
    if (classifyLead) return { base_lead_id: classifyLead.id, activity: "classify" as const };
    if (infoLead) return { base_lead_id: infoLead.id, activity: "view" as const };
    return null;
  }, [classifyLead, infoLead]);

  useEffect(() => {
    if (!canPostLeadPresence(meRole)) {
      void memberPresenceApi.setViewingLead(null).catch((e) => devDebug("presence-api-list", e));
      return;
    }
    if (!apiListPresence) {
      void memberPresenceApi.setViewingLead(null).catch((e) => devDebug("presence-api-list", e));
      return;
    }
    void memberPresenceApi
      .setViewingLead(apiListPresence.base_lead_id, apiListPresence.activity)
      .catch((e) => devDebug("presence-api-list", e));
    return () => {
      void memberPresenceApi.setViewingLead(null).catch((e) => devDebug("presence-api-list", e));
    };
  }, [apiListPresence, meRole]);
}
