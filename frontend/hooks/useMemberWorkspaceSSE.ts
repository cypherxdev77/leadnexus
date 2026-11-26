"use client";

import { useEffect, useRef } from "react";
import { AUTH_TOKEN_KEY } from "@/lib/api";
import {
  revalidateCrmPaidRevenueAfterCrmWebhook,
  revalidateMemberWorkspace,
} from "@/lib/member-workspace-revalidate";

const RECONNECT_DELAY_MS = 3_000;
const MAX_RECONNECT_DELAY_MS = 30_000;
/** Après 401/403 : évite une rafale de reconnexions tant que le JWT / les droits ne sont pas corrigés (useAuthMe, login). */
const AUTH_FAILURE_WAIT_MS = 60_000;

/**
 * Ouvre un flux SSE vers /api/member/events et déclenche revalidateMemberWorkspace
 * à chaque événement "member_workspace". Reconnexion automatique avec backoff.
 * Fonctionne à travers Nginx sans config WebSocket grâce au header X-Accel-Buffering.
 */
export function useMemberWorkspaceSSE(enabled: boolean): void {
  const delayRef = useRef(RECONNECT_DELAY_MS);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    delayRef.current = RECONNECT_DELAY_MS;

    async function waitReconnectDelay() {
      if (cancelled) return;
      await new Promise((r) => setTimeout(r, delayRef.current));
      delayRef.current = Math.min(delayRef.current * 2, MAX_RECONNECT_DELAY_MS);
    }

    async function connect() {
      while (!cancelled) {
        const controller = new AbortController();
        abortRef.current = controller;

        try {
          const token =
            typeof window !== "undefined"
              ? (localStorage.getItem(AUTH_TOKEN_KEY) ?? "")
              : "";

          const res = await fetch("/api/member/events", {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          });

          if (!res.ok || !res.body) {
            if (res.status === 401 || res.status === 403) {
              if (cancelled) break;
              await new Promise((r) => setTimeout(r, AUTH_FAILURE_WAIT_MS));
              continue;
            }
            throw new Error(`SSE response ${res.status}`);
          }

          // Reset backoff on successful connection
          delayRef.current = RECONNECT_DELAY_MS;

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = "";

          while (!cancelled) {
            const { done, value } = await reader.read();
            if (done) break;

            buf += decoder.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() ?? "";

            for (const line of lines) {
              if (!line.startsWith("data:")) continue;
              const raw = line.slice(5).trim();
              if (!raw) continue;
              try {
                const msg = JSON.parse(raw) as {
                  type?: string;
                  data?: {
                    reason?: string;
                    companyId?: string;
                    viewers?: {
                      user_id: number;
                      base_lead_id: number;
                      viewer_role?: string;
                      activity?: string;
                    }[];
                  };
                };
                if (msg.type === "member_workspace") {
                  if (msg.data?.reason === "crm_revenue") {
                    revalidateCrmPaidRevenueAfterCrmWebhook(msg.data?.companyId);
                  } else {
                    revalidateMemberWorkspace();
                  }
                }
                if (msg.type === "setter_lead_presence") {
                  const viewers = msg.data?.viewers ?? [];
                  window.dispatchEvent(
                    new CustomEvent("setter-lead-presence", { detail: { viewers } }),
                  );
                }
              } catch {
                // ignore malformed JSON
              }
            }
          }

          // Fin de flux côté serveur / proxy : même backoff qu’en erreur (évite boucle serrée).
          if (cancelled) break;
          await waitReconnectDelay();
        } catch (err: unknown) {
          if ((err as { name?: string })?.name === "AbortError" || cancelled) break;
          await waitReconnectDelay();
        }
      }
    }

    connect();

    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [enabled]);
}
