"use client";

import { useEffect, useState } from "react";

/** Rôle générique diffusé (pas de nom personnel). */
export type LeadPresenceViewerRole = "setter" | "closer";

/** Consultation (Voir) vs flux Classer avant validation. */
export type LeadPresenceActivity = "view" | "classify";

export type LeadPresenceState = {
  role: LeadPresenceViewerRole;
  activity: LeadPresenceActivity;
};

export function leadPresenceLabel(state: LeadPresenceState): string {
  const isCloser = state.role === "closer";
  if (state.activity === "classify") {
    return isCloser ? "En cours de classification — closer" : "En cours de classification — setter";
  }
  return isCloser ? "En consultation — closer" : "En consultation — setter";
}

export type SetterLeadViewer = {
  user_id: number;
  base_lead_id: number;
  viewer_role: LeadPresenceViewerRole;
  activity?: LeadPresenceActivity;
};

/**
 * Carte lead base id → état de présence (hors utilisateur courant).
 * Alimenté par le flux SSE `setter_lead_presence`.
 */
export function useSetterLeadPresenceMap(myUserId: number | undefined): Map<number, LeadPresenceState> {
  const [map, setMap] = useState<Map<number, LeadPresenceState>>(() => new Map());

  useEffect(() => {
    const onPresence = (ev: Event) => {
      const detail = (ev as CustomEvent<{ viewers: SetterLeadViewer[] }>).detail;
      const viewers = detail?.viewers ?? [];
      const next = new Map<number, LeadPresenceState>();
      for (const v of viewers) {
        if (myUserId != null && v.user_id === myUserId) continue;
        const role: LeadPresenceViewerRole = v.viewer_role === "closer" ? "closer" : "setter";
        const activity: LeadPresenceActivity = v.activity === "classify" ? "classify" : "view";
        next.set(v.base_lead_id, { role, activity });
      }
      setMap(next);
    };
    window.addEventListener("setter-lead-presence", onPresence);
    return () => window.removeEventListener("setter-lead-presence", onPresence);
  }, [myUserId]);

  return map;
}
