import { mutate as globalMutate } from "swr";
import { AUTH_USER_KEY } from "./api-fetch";

/** Déclenché par un autre onglet (même origine) pour resynchroniser les caches sans boucle. */
export const MEMBER_WORKSPACE_BUMP_KEY = "leadsqg_workspace_bump";

/** Compatible avec `mutate` global SWR et le mutator du cache (évite incompatibilités de typage SWR v2). */
type MutateFn = typeof globalMutate;

function storedUserCrmCompanyId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw) as { integration_crm_company_id?: string | null };
    const id = u.integration_crm_company_id?.trim();
    return id || null;
  } catch {
    return null;
  }
}

/**
 * Après webhook CrmNexus (`crm_revenue`) : re-fetch du CA si le `companyId` du payload correspond
 * à l’entreprise rattachée au compte (ou si le webhook ne précise pas d’entreprise).
 */
export function revalidateCrmPaidRevenueAfterCrmWebhook(webhookCompanyId?: string | null): void {
  const w = webhookCompanyId?.trim() || null;
  const mine = storedUserCrmCompanyId();
  if (w && mine && w !== mine) return;
  void globalMutate((key) => Array.isArray(key) && key[0] === "crm-paid-revenue");
}

/**
 * Même logique côté WebSocket distant (pas de bump localStorage).
 */
export function applyRemoteCrmRevenueSync(
  webhookCompanyId?: string | null,
  m: MutateFn = globalMutate as MutateFn,
): void {
  const w = webhookCompanyId?.trim() || null;
  const mine = storedUserCrmCompanyId();
  if (w && mine && w !== mine) return;
  void m((key) => Array.isArray(key) && key[0] === "crm-paid-revenue");
}

/**
 * Revalide les clés SWR de l’espace membre (à garder aligné avec `revalidateMemberWorkspace`).
 */
export function runMemberWorkspaceMutations(m: MutateFn = globalMutate as MutateFn): void {
  void m("member-classement-counts");
  void m("member-dashboard");
  void m("member-dash-prom-priority");
  void m("member-agenda-list");
  /** Re-fetch CA factures CRM (proxy `/crm-integration/paid-invoice-revenue`) après mutation classement / admin CRM. */
  void m((key) => Array.isArray(key) && key[0] === "crm-paid-revenue");
  void m((key) => Array.isArray(key) && key[0] === "member-classement");
  void m((key) => Array.isArray(key) && key[0] === "member-leads-api");
  void m((key) => Array.isArray(key) && key[0] === "member-lead");
}

/**
 * Après une mutation (classement, base, statut, RDV) : revalide les caches + signale les autres onglets.
 *
 * Entre machines : WebSocket `/ws/member` déclenche `applyRemoteMemberWorkspaceSync` ; en complément :
 * revalidation après action locale + polling léger + bump `localStorage` pour les autres onglets.
 */
export function revalidateMemberWorkspace(): void {
  runMemberWorkspaceMutations();
  try {
    localStorage.setItem(MEMBER_WORKSPACE_BUMP_KEY, String(Date.now()));
  } catch {
    /* private mode */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("member-workspace-updated"));
  }
}

/**
 * Sync déclenchée par le serveur (WebSocket) ou un autre mécanisme distant :
 * revalide SWR + événement custom, sans bump `localStorage` (évite boucles avec les autres onglets).
 */
export function applyRemoteMemberWorkspaceSync(m: MutateFn = globalMutate as MutateFn): void {
  runMemberWorkspaceMutations(m);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("member-workspace-updated"));
  }
}

/** À brancher sur `window` `storage` (autre onglet uniquement) — ne réécrit pas `localStorage`. */
export function onMemberWorkspaceStorageEvent(e: StorageEvent, m: MutateFn): void {
  if (e.key !== MEMBER_WORKSPACE_BUMP_KEY || e.newValue == null) return;
  runMemberWorkspaceMutations(m);
}
