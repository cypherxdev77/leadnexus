import { apiFetch, API_BASE, AUTH_TOKEN_KEY, AUTH_USER_KEY } from "./api-fetch";
import type { ClientLegalInfo } from "./member-client-legal";

export { apiFetch, API_BASE, AUTH_TOKEN_KEY, AUTH_USER_KEY };
export type { ClientLegalInfo } from "./member-client-legal";

export type UserRole = "member" | "admin" | "setter" | "closer" | "setter_closer";

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  avatar_url?: string | null;
  /** Toujours renvoyé par `/auth/me` et le login ; optionnel côté TS pour anciens caches — rechargé via SWR / bootstrap. */
  role?: UserRole;
  /** True après avoir terminé l’onboarding membre (modal). */
  onboarding_completed?: boolean;
  /** Entreprise CrmNexus pour le CA / commissions (assignée par l’admin). */
  integration_crm_company_id?: string | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface DatabaseTableStats {
  name: string;
  rows: number;
}

export interface DatabaseStats {
  updated_at: string;
  /** sqlite | postgresql */
  engine?: string;
  db_size_bytes: number | null;
  /** SQLite : chemin fichier. PostgreSQL : host:port/db (sans mot de passe). */
  db_path: string | null;
  integrity: string | null;
  sqlite_version: string | null;
  tables: DatabaseTableStats[];
  total_rows: number;
}

export const authApi = {
  login: (email: string, password: string) =>
    apiFetch<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (email: string, password: string, name: string) =>
    apiFetch<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify({ email, password, name }) }),
  /** Renouvelle le JWT tant que l’ancien est encore valide (session glissante). */
  refresh: () => apiFetch<AuthResponse>("/auth/refresh", { method: "POST" }),
  me: () => apiFetch<AuthUser>("/auth/me"),
  /** Aperçu SQLite (volumétrie) — réservé aux utilisateurs connectés. */
  databaseStats: () => apiFetch<DatabaseStats>("/auth/database-stats"),
  updateMe: (data: {
    name?: string;
    email?: string;
    current_password?: string;
    new_password?: string;
    onboarding_completed?: boolean;
  }) => apiFetch<AuthUser>("/auth/me", { method: "PATCH", body: JSON.stringify(data) }),
  uploadAvatar: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const headers: Record<string, string> = {};
    if (typeof window !== "undefined") {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      if (token) headers["Authorization"] = `Bearer ${token}`;
    }
    return fetch(`${API_BASE}/auth/me/avatar`, { method: "POST", body: form, headers }).then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || "Upload failed");
      }
      return res.json() as Promise<AuthUser>;
    });
  },
};

/** Présence : consultation ou classification d’une fiche lead base (surlignage chez les autres). */
export const memberPresenceApi = {
  setViewingLead: (base_lead_id: number | null, activity: "view" | "classify" = "view") =>
    apiFetch<{ ok: boolean }>("/member/presence/viewing-lead", {
      method: "POST",
      body: JSON.stringify(
        base_lead_id == null ? { base_lead_id: null } : { base_lead_id, activity },
      ),
    }),
};

/** Classement membre (Non contacté / Contactée / Prometteur) — stocké en base par utilisateur. */
export interface MemberClassementRow {
  id: number;
  source_lead_id: number | null;
  filtre: string;
  company_name: string;
  url: string;
  primary_phone: string;
  sector: string;
  notes: string;
  resume_premier_appel: string;
  info_second_appel: string;
  resume_complement: string;
  raison_perte: string;
  resume_deuxieme_appel: string;
  closing_probleme: string;
  closing_urgence: string;
  closing_timing_rappel: string;
  /** Données client pour devis / facture / contrat (saisie typiquement par le closer). */
  client_legal?: ClientLegalInfo;
  /** Si défini, la fiche prometteur est réservée à ce closer. */
  assigned_closer_id?: number | null;
  /** Nom du closer attribué (résolu côté serveur). */
  assigned_closer_name?: string | null;
  /** Workflow envoi CrmNexus (demande closer → admin). */
  crm_export_status?: "none" | "pending" | "sent" | "realignement" | "revoked";
  crm_export_requested_at?: string | null;
  crm_export_sent_at?: string | null;
  crm_realignement_message?: string | null;
  crm_realignement_at?: string | null;
  created_at: string;
  updated_at: string;
  /** Contexte affiché après délégation vers le pool attente closing */
  delegation_notes?: string | null;
  /** Préfixe email du propriétaire de la fiche (setter) + rôle — jamais l’email complet. */
  owner_email_prefix?: string;
  owner_role?: string;
  /** Qui a déclenché la délégation vers « Attente closing » (préfixe + rôle). */
  delegated_by_email_prefix?: string | null;
  delegated_by_role?: string | null;
  /** Horodatage ISO de la délégation (distinct de updated_at). */
  delegated_at?: string | null;
  /** Script marketing sélectionné sur la fiche (analytics). */
  script_used_id?: number | null;
  script_used_label?: string | null;
}

/** Réponse paginée `GET /member/classement`. */
export interface MemberClassementPageResponse {
  items: MemberClassementRow[];
  total: number;
  page: number;
  pages: number;
}

/** Scripts de vente (hooks par secteur / rôle). */
export interface SalesScriptRow {
  id: number;
  sector: string;
  role_target: "setter" | "closer" | "both";
  hook_index: number;
  variant_label: string;
  content: string;
  is_active: boolean;
}

export interface SalesScriptRowWithUsage extends SalesScriptRow {
  usage_count: number;
}

/** Admin : ventilation par colonne classement + statut CRM (scripts). */
export interface SalesScriptAnalyticsRow {
  script_id: number;
  sector: string;
  role_target: string;
  hook_index: number;
  variant_label: string;
  is_active: boolean;
  total: number;
  non_contacte: number;
  prometteur: number;
  attente_closing: number;
  recontacter: number;
  leads_perdu: number;
  crm_none: number;
  crm_pending: number;
  crm_sent: number;
  crm_realignement: number;
  crm_revoked: number;
}

export interface MemberClassementCounts {
  non_contacte: number;
  prometteur: number;
  /** Pool partagé closers — délégation closing */
  attente_closing: number;
  recontacter: number;
  leads_perdu: number;
  /** Fiches déjà transmises au CRM (CrmNexus) */
  deal_crm_complete: number;
  /** Base centrale — même périmètre que la liste /member/leads?status=rdv */
  rdv: number;
  /** Base centrale — même périmètre que la liste /member/leads?status=kol */
  kol: number;
}

export interface MemberClassementCreatePayload {
  filtre: string;
  company_name?: string;
  url?: string;
  primary_phone?: string;
  sector?: string;
  notes: string;
  resume_premier_appel?: string;
  info_second_appel?: string;
  resume_complement?: string;
  raison_perte?: string;
  resume_deuxieme_appel?: string;
  closing_probleme?: string;
  closing_urgence?: string;
  closing_timing_rappel?: string;
  source_lead_id?: number | null;
}

/** Tableau de bord membre (tâches + marquages prometteur, synchro API). */
export interface MemberDashboardStats {
  tasks: { todo: number; doing: number; done: number };
  productivity: {
    window_minutes: number;
    marks_last_hour: number;
    marks_per_hour: number;
  };
  /** Fiches actuellement en « prometteur » (COUNT en base). */
  prometteur_active_count: number;
  performance: {
    /** +1 à chaque marquage prometteur (pas d’écriture à la suppression). */
    total_marks_prometteur: number;
  };
  /** Uniquement pour les closers : suivi envoi CRM. */
  crm_export?: { pending: number; sent: number; realignement: number; revoked: number } | null;
}

export const memberDashboardApi = {
  get: () => apiFetch<MemberDashboardStats>("/member/dashboard"),
};

export const memberAgendaApi = {
  list: (params: { date_from?: string; date_to?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.date_from) q.set("date_from", params.date_from);
    if (params.date_to) q.set("date_to", params.date_to);
    const qs = q.toString();
    return apiFetch<import("./types").LeadAppointment[]>(`/member/appointments${qs ? `?${qs}` : ""}`);
  },
  get: (appointmentId: number) =>
    apiFetch<import("./types").LeadAppointment>(`/member/appointments/${appointmentId}`),
  delete: (appointmentId: number) =>
    apiFetch<void>(`/member/appointments/${appointmentId}`, { method: "DELETE" }),
};

async function fetchMemberClassementPage(
  filtre?: string,
  page = 1,
  size = 50,
): Promise<MemberClassementPageResponse> {
  const q = new URLSearchParams();
  if (filtre) q.set("filtre", filtre);
  q.set("page", String(page));
  q.set("size", String(size));
  return apiFetch<MemberClassementPageResponse>(`/member/classement?${q.toString()}`);
}

export const memberClassementApi = {
  counts: () => apiFetch<MemberClassementCounts>("/member/classement/counts"),
  list: fetchMemberClassementPage,
  /** Toutes les pages (boucle) — recherche globale, résolution fiche par lead source. */
  listAll: async (filtre?: string): Promise<MemberClassementRow[]> => {
    const size = 200;
    let page = 1;
    const acc: MemberClassementRow[] = [];
    for (;;) {
      const res = await fetchMemberClassementPage(filtre, page, size);
      acc.push(...res.items);
      if (page >= res.pages || res.items.length === 0) break;
      page += 1;
    }
    return acc;
  },
  create: (data: MemberClassementCreatePayload) =>
    apiFetch<MemberClassementRow>("/member/classement", { method: "POST", body: JSON.stringify(data) }),
  update: (
    id: number,
    data: Partial<
      Pick<
        MemberClassementCreatePayload,
        | "filtre"
        | "company_name"
        | "url"
        | "primary_phone"
        | "sector"
        | "notes"
        | "resume_premier_appel"
        | "info_second_appel"
        | "resume_complement"
        | "raison_perte"
        | "resume_deuxieme_appel"
        | "closing_probleme"
        | "closing_urgence"
        | "closing_timing_rappel"
      >
    > & { client_legal?: ClientLegalInfo; script_used_id?: number | null },
  ) =>
    apiFetch<MemberClassementRow>(`/member/classement/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => apiFetch<{ ok: boolean }>(`/member/classement/${id}`, { method: "DELETE" }),
  /** Setter : remet le lead en base centrale (nc) et retire la fiche du classement. */
  releaseToBase: (id: number) =>
    apiFetch<{ ok: boolean }>(`/member/classement/${id}/release-to-base`, { method: "POST" }),
  delegateToClosingPool: (id: number, delegation_notes: string) =>
    apiFetch<MemberClassementRow>(`/member/classement/${id}/delegate-to-closing-pool`, {
      method: "POST",
      body: JSON.stringify({ delegation_notes }),
    }),
  claimCloser: (id: number) =>
    apiFetch<MemberClassementRow>(`/member/classement/${id}/claim-closer`, { method: "POST" }),
  releaseCloser: (id: number) =>
    apiFetch<MemberClassementRow>(`/member/classement/${id}/release-closer`, { method: "POST" }),
  /** Closer : demande l’envoi de la fiche vers CrmNexus (file admin). */
  requestCrmExport: (id: number) =>
    apiFetch<MemberClassementRow>(`/member/classement/${id}/crm-export-request`, { method: "POST" }),
};

export const salesScriptsApi = {
  list: (params: { sector?: string; for_role?: "setter" | "closer" } = {}) => {
    const q = new URLSearchParams();
    if (params.sector) q.set("sector", params.sector);
    if (params.for_role) q.set("for_role", params.for_role);
    const qs = q.toString();
    return apiFetch<SalesScriptRow[]>(`/sales-scripts${qs ? `?${qs}` : ""}`);
  },
};

export const adminSalesScriptsApi = {
  list: () => apiFetch<SalesScriptRowWithUsage[]>("/admin/sales-scripts"),
  analytics: () => apiFetch<SalesScriptAnalyticsRow[]>("/admin/sales-scripts/analytics"),
  create: (body: Omit<SalesScriptRow, "id">) =>
    apiFetch<SalesScriptRow>("/admin/sales-scripts", { method: "POST", body: JSON.stringify(body) }),
  patch: (id: number, body: Partial<Omit<SalesScriptRow, "id">>) =>
    apiFetch<SalesScriptRow>(`/admin/sales-scripts/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  delete: (id: number) => apiFetch<{ ok: boolean }>(`/admin/sales-scripts/${id}`, { method: "DELETE" }),
};

export interface AdminMemberClassificationRow {
  id: number;
  user_id: number;
  user_email: string;
  user_name: string;
  /** Rôle collaborateur (member, setter, closer). */
  user_role: string;
  source_lead_id: number | null;
  filtre: string;
  company_name: string;
  url: string;
  primary_phone: string;
  sector: string;
  notes: string;
  resume_premier_appel: string;
  info_second_appel: string;
  resume_complement: string;
  raison_perte: string;
  resume_deuxieme_appel: string;
  closing_probleme: string;
  closing_urgence: string;
  closing_timing_rappel: string;
  /** Contexte délégation vers pool closing (si présent). */
  delegation_notes?: string;
  client_legal?: ClientLegalInfo;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  /** Si catégorie « À closer » : closer qui a réservé la fiche ; null = pool partagé. */
  assigned_closer_id?: number | null;
  assigned_closer_name?: string | null;
  assigned_closer_email?: string | null;
  crm_export_status?: "none" | "pending" | "sent" | "realignement" | "revoked";
  crm_export_requested_at?: string | null;
  crm_export_sent_at?: string | null;
  crm_realignement_message?: string | null;
  crm_realignement_at?: string | null;
  crm_external_contact_id?: string | null;
  crm_external_company_id?: string | null;
  /** Préfixe e-mail du propriétaire (avant @) + libellé rôle FR — aligné espace membre. */
  owner_email_prefix?: string;
  owner_role?: string;
  delegated_by_email_prefix?: string | null;
  delegated_by_role?: string | null;
  delegated_at?: string | null;
}

export interface AdminMemberClassificationListResponse {
  items: AdminMemberClassificationRow[];
  total: number;
  page: number;
  pages: number;
}

export interface AdminMemberActivityRow {
  id: number;
  user_id: number;
  user_email: string;
  user_name: string;
  user_role: string;
  classification_id: number | null;
  action: string;
  snapshot: Record<string, unknown> | null;
  created_at: string;
}

export interface AdminMemberActivityListResponse {
  items: AdminMemberActivityRow[];
  total: number;
  page: number;
  pages: number;
}

export const adminMemberClassementApi = {
  listClassifications: (params: Record<string, unknown> = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && v !== null && q.append(k, String(v)));
    return apiFetch<AdminMemberClassificationListResponse>(`/admin/member-classement/classifications?${q}`);
  },
  listActivity: (params: Record<string, unknown> = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && v !== null && q.append(k, String(v)));
    return apiFetch<AdminMemberActivityListResponse>(`/admin/member-classement/activity?${q}`);
  },
  crmMarkSent: (
    classificationId: number,
    body?: { crm_contact_id?: string | null; crm_company_id?: string | null },
  ) =>
    apiFetch<AdminMemberClassificationRow>(
      `/admin/member-classement/classifications/${classificationId}/crm-mark-sent`,
      { method: "POST", body: JSON.stringify(body ?? {}) },
    ),
  crmRevokeSent: (
    classificationId: number,
    body: { message: string; force_without_crm_delete?: boolean },
  ) =>
    apiFetch<AdminMemberClassificationRow>(
      `/admin/member-classement/classifications/${classificationId}/crm-revoke-sent`,
      { method: "POST", body: JSON.stringify(body) },
    ),
  crmRealignement: (classificationId: number, message: string) =>
    apiFetch<AdminMemberClassificationRow>(
      `/admin/member-classement/classifications/${classificationId}/crm-realignement`,
      { method: "POST", body: JSON.stringify({ message }) },
    ),
};

export type AdminMemberWorkspaceTeamFilter = "all" | "setter" | "closer";

/** Vue admin : agrégat espace membre (classement, tâches, productivité par collaborateur). */
export interface AdminMemberWorkspaceOverview {
  window_minutes: number;
  team_filter: AdminMemberWorkspaceTeamFilter;
  totals: {
    non_contacte: number;
    prometteur: number;
    attente_closing: number;
    recontacter: number;
    leads_perdu: number;
    rdv: number;
    kol: number;
  };
  marks_last_hour_global: number;
  marks_per_hour_global: number;
  sectors: { sector: string; count: number }[];
  members: {
    user_id: number;
    name: string;
    email: string;
    role: string;
    classement: {
      non_contacte: number;
      prometteur: number;
      attente_closing: number;
      recontacter: number;
      leads_perdu: number;
    };
    tasks: { todo: number; doing: number; done: number };
    productivity: {
      window_minutes: number;
      marks_last_hour: number;
      marks_per_hour: number;
    };
    lifetime_marks_prometteur: number;
  }[];
}

/** Détail admin : même périmètre que le dashboard membre + CRM closer. */
export interface AdminMemberWorkspaceMemberDetail {
  window_minutes: number;
  user_id: number;
  name: string;
  email: string;
  role: string;
  classement: AdminMemberWorkspaceOverview["members"][0]["classement"];
  tasks: { todo: number; doing: number; done: number };
  productivity: {
    window_minutes: number;
    marks_last_hour: number;
    marks_per_hour: number;
  };
  lifetime_marks_prometteur: number;
  prometteur_active_count: number;
  crm_export: { pending: number; sent: number; realignement: number; revoked: number } | null;
}

export const adminMemberWorkspaceApi = {
  overview: (params?: { team?: AdminMemberWorkspaceTeamFilter }) => {
    const q = new URLSearchParams();
    if (params?.team && params.team !== "all") q.set("team", params.team);
    const qs = q.toString();
    return apiFetch<AdminMemberWorkspaceOverview>(`/admin/member-workspace/overview${qs ? `?${qs}` : ""}`);
  },
  memberDetail: (userId: number) =>
    apiFetch<AdminMemberWorkspaceMemberDetail>(`/admin/member-workspace/members/${userId}`),
};

export const leadsApi = {
  list: (params: Record<string, unknown> = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && v !== null && q.append(k, String(v)));
    return apiFetch<import("./types").PaginatedResponse<import("./types").Lead>>(`/leads?${q}`);
  },
  get: (id: number) => apiFetch<import("./types").Lead>(`/leads/${id}`),
  statusEvents: (id: number) =>
    apiFetch<import("./types").LeadStatusEvent[]>(`/leads/${id}/status-events`),
  appointments: (id: number) =>
    apiFetch<import("./types").LeadAppointment[]>(`/leads/${id}/appointments`),
  createAppointment: (
    leadId: number,
    body: {
      scheduled_at: string;
      duration_minutes?: number;
      notes?: string | null;
      meeting_link?: string | null;
      status?: string;
      set_lead_status_rdv?: boolean;
    },
  ) =>
    apiFetch<import("./types").LeadAppointment>(`/leads/${leadId}/appointments`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  patchAppointment: (
    leadId: number,
    appointmentId: number,
    body: Partial<{
      scheduled_at: string;
      duration_minutes: number;
      notes: string | null;
      meeting_link: string | null;
      status: string;
    }>,
  ) =>
    apiFetch<import("./types").LeadAppointment>(`/leads/${leadId}/appointments/${appointmentId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteAppointment: (leadId: number, appointmentId: number) =>
    apiFetch<void>(`/leads/${leadId}/appointments/${appointmentId}`, { method: "DELETE" }),
  create: (data: unknown) => apiFetch<import("./types").Lead>(`/leads`, { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: unknown) => apiFetch<import("./types").Lead>(`/leads/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => apiFetch<void>(`/leads/${id}`, { method: "DELETE" }),
  addTag: (id: number, tagId: number) => apiFetch<void>(`/leads/${id}/tags/${tagId}`, { method: "POST" }),
  removeTag: (id: number, tagId: number) => apiFetch<void>(`/leads/${id}/tags/${tagId}`, { method: "DELETE" }),
  toggleFavorite: (id: number, value: boolean) =>
    apiFetch<import("./types").Lead>(`/leads/${id}`, { method: "PATCH", body: JSON.stringify({ is_favorite: value }) }),
  stats: () => apiFetch<import("./types").LeadStats>("/leads/stats"),
  /** Export CSV (mêmes filtres que `list`) — déclenche le téléchargement dans le navigateur. */
  exportCsv: async (params: Record<string, unknown> = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v === undefined || v === null || v === "") return;
      q.append(k, String(v));
    });
    const headers: Record<string, string> = {};
    if (typeof window !== "undefined") {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      if (token) headers["Authorization"] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE}/leads/export?${q}`, { headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "leads_export.csv";
    a.click();
    URL.revokeObjectURL(url);
  },
};

export const tagsApi = {
  list: () => apiFetch<import("./types").Tag[]>("/tags"),
  create: (data: unknown) => apiFetch<import("./types").Tag>("/tags", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: unknown) => apiFetch<import("./types").Tag>(`/tags/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => apiFetch<void>(`/tags/${id}`, { method: "DELETE" }),
};

export const categoriesApi = {
  tree: () => apiFetch<import("./types").Category[]>("/categories"),
  flat: () => apiFetch<import("./types").CategoryFlat[]>("/categories/flat"),
  create: (data: unknown) => apiFetch<import("./types").Category>("/categories", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: unknown) => apiFetch<import("./types").Category>(`/categories/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => apiFetch<void>(`/categories/${id}`, { method: "DELETE" }),
};

export const campaignsApi = {
  list: () => apiFetch<import("./types").EmailCampaign[]>("/campaigns"),
  get: (id: number) => apiFetch<import("./types").EmailCampaign>(`/campaigns/${id}`),
  create: (data: unknown) => apiFetch<import("./types").EmailCampaign>("/campaigns", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: unknown) => apiFetch<import("./types").EmailCampaign>(`/campaigns/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => apiFetch<void>(`/campaigns/${id}`, { method: "DELETE" }),
  start: (id: number) => apiFetch<import("./types").EmailCampaign>(`/campaigns/${id}/start`, { method: "POST" }),
  pause: (id: number) => apiFetch<import("./types").EmailCampaign>(`/campaigns/${id}/pause`, { method: "POST" }),
  sends: (id: number) => apiFetch<import("./types").EmailSend[]>(`/campaigns/${id}/sends`),
  testEmail: (to: string, subject: string, body: string) =>
    apiFetch<{ ok: boolean; message: string }>("/campaigns/test-email", {
      method: "POST",
      body: JSON.stringify({ to, subject, body }),
    }),
  aiStats: () => apiFetch<import("./types").CampaignAiStats>("/campaigns/ai-stats"),
};

export interface AppUserRow {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  created_at: string;
  integration_crm_company_id?: string | null;
}

export const adminApi = {
  reset: () => apiFetch<{ ok: boolean; message: string }>("/admin/reset", { method: "POST" }),
  initCategories: () => apiFetch<{ ok: boolean; message: string }>("/admin/init-categories", { method: "POST" }),
  autoCategorize: () => apiFetch<{ ok: boolean; assigned: number; total_checked: number }>("/admin/auto-categorize", { method: "POST" }),
  initTags: () => apiFetch<{ ok: boolean; created: number; message: string }>("/admin/init-tags", { method: "POST" }),
  autoTag: () => apiFetch<{ ok: boolean; leads_processed: number }>("/admin/auto-tag", { method: "POST" }),
  /** Comptes applicatifs (admin uniquement). */
  listUsers: () => apiFetch<AppUserRow[]>("/admin/users"),
  createUser: (data: {
    email: string;
    name: string;
    password: string;
    role?: UserRole;
    integration_crm_company_id?: string | null;
  }) => apiFetch<AppUserRow>("/admin/users", { method: "POST", body: JSON.stringify(data) }),
  setUserRole: (userId: number, role: UserRole) =>
    apiFetch<{ ok: boolean; id: number; role: string }>(`/admin/users/${userId}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),
  setUserIntegrationCrmCompany: (userId: number, integration_crm_company_id: string | null) =>
    apiFetch<{ ok: boolean; id: number; integration_crm_company_id: string | null }>(
      `/admin/users/${userId}/integration-crm-company`,
      { method: "PATCH", body: JSON.stringify({ integration_crm_company_id }) },
    ),
};

export const aiAgentApi = {
  status: () => apiFetch<import("./types").AiBatchStatus>("/ai-agent/status"),
  run: (lead_ids?: number[]) =>
    apiFetch<{ ok: boolean; message: string }>("/ai-agent/run", { method: "POST", body: JSON.stringify({ lead_ids: lead_ids ?? null }) }),
  cancel: () => apiFetch<{ ok: boolean }>("/ai-agent/cancel", { method: "POST" }),
  analyzeOne: (lead_id: number) => apiFetch<import("./types").AiAnalysis>(`/ai-agent/analyze/${lead_id}`, { method: "POST" }),
  results: (page = 1, status?: string) => {
    const q = new URLSearchParams({ page: String(page), size: "30" });
    if (status) q.append("status", status);
    return apiFetch<import("./types").PaginatedResponse<import("./types").AiAnalysis>>(`/ai-agent/results?${q}`);
  },
  getResult: (lead_id: number) => apiFetch<import("./types").AiAnalysis>(`/ai-agent/results/${lead_id}`),
  /** Retourne l'analyse IA du lead ou null si aucune analyse (404). */
  getResultOptional: async (lead_id: number): Promise<import("./types").AiAnalysis | null> => {
    const res = await fetch(`${API_BASE}/ai-agent/results/${lead_id}`, {
      headers: typeof window !== "undefined" && localStorage.getItem(AUTH_TOKEN_KEY)
        ? { Authorization: `Bearer ${localStorage.getItem(AUTH_TOKEN_KEY)}` }
        : {},
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    return res.json() as Promise<import("./types").AiAnalysis>;
  },
  deleteResult: (lead_id: number) => apiFetch<void>(`/ai-agent/results/${lead_id}`, { method: "DELETE" }),
};

export type TaskColumn = "todo" | "doing" | "done";
export type TaskPriority = "normal" | "high" | "low";

export interface KanbanTask {
  id: number;
  title: string;
  description: string | null;
  column: TaskColumn;
  priority: TaskPriority;
  due_date: string | null;
  /** Libellés courts affichés sur la carte (plusieurs tags possibles) */
  tags?: string[];
  /** Ancienne API (un seul champ) — ignoré si `tags` est présent */
  tag?: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export const tasksApi = {
  list: () => apiFetch<KanbanTask[]>("/tasks"),
  create: (data: {
    title: string;
    description?: string | null;
    column?: TaskColumn;
    priority?: TaskPriority;
    due_date?: string | null;
    tags?: string[];
  }) => apiFetch<KanbanTask>("/tasks", { method: "POST", body: JSON.stringify(data) }),
  patch: (
    id: number,
    data: Partial<{
      title: string;
      description: string | null;
      column: TaskColumn;
      priority: TaskPriority;
      due_date: string | null;
      tags: string[];
      position: number;
    }>,
  ) => apiFetch<KanbanTask>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => apiFetch<{ ok: boolean }>(`/tasks/${id}`, { method: "DELETE" }),
};

export const pipelineApi = {
  status: () => apiFetch<import("./types").PipelineStatus>("/pipeline/status"),
  start: () => apiFetch<unknown>("/pipeline/start", { method: "POST" }),
  stop: () => apiFetch<unknown>("/pipeline/stop", { method: "POST" }),
  enqueue: (urls: string[], source = "api") =>
    apiFetch<{ enqueued: number }>("/pipeline/enqueue", { method: "POST", body: JSON.stringify({ urls, source }) }),
  jobs: (params: Record<string, unknown> = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && q.append(k, String(v)));
    return apiFetch<import("./types").PaginatedResponse<import("./types").ScrapeJob>>(`/pipeline/jobs?${q}`);
  },
};
