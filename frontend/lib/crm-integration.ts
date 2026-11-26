/**
 * Types & appels vers le proxy Next `/api/crm-integration/*` (clé serveur → CRM externe).
 * @see INTEGRATION-API.md
 * @see docs/LEADNEXUS-CRM-INTEGRATION.md — mapping `client_legal` / fiche classement
 */

import { AUTH_TOKEN_KEY } from "./api-fetch";
import type { Lead } from "./types";
import type { ClientLegalInfo } from "./member-client-legal";
import { normalizeClientLegal } from "./member-client-legal";

/** Évite le rejet Zod côté CrmNexus (email optionnel mais invalide = 400). */
const LOOSE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function optionalValidEmail(raw: string | null | undefined): string | undefined {
  const t = raw?.trim();
  if (!t) return undefined;
  return LOOSE_EMAIL_RE.test(t) ? t : undefined;
}

/** URL absolue acceptée par z.string().url() — sinon on n’envoie pas le champ. */
function optionalValidWebsiteUrl(raw: string | null | undefined): string | undefined {
  const s = raw?.trim();
  if (!s) return undefined;
  try {
    const withProto =
      /^https?:\/\//i.test(s) ? s : `https://${s.replace(/^\/+/, "")}`;
    new URL(withProto);
    return withProto;
  } catch {
    return undefined;
  }
}

/** SIREN : 9 chiffres — sinon on n’envoie pas (évite 400 si saisie partielle). */
function optionalSirenDigits(raw: string | null | undefined): string | undefined {
  const digits = (raw ?? "").replace(/\D/g, "");
  return digits.length === 9 ? digits : undefined;
}

/** SIRET : 14 chiffres — sinon on n’envoie pas si manifestement invalide. */
function optionalSiretDigits(raw: string | null | undefined): string | undefined {
  const digits = (raw ?? "").replace(/\D/g, "");
  return digits.length === 14 ? digits : undefined;
}

function integrationAuthHeaders(json = false): Record<string, string> {
  const h: Record<string, string> = {};
  if (json) h["Content-Type"] = "application/json";
  if (typeof window !== "undefined") {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) h.Authorization = `Bearer ${token}`;
  }
  return h;
}

/** Champs minimaux pour construire le corps CRM (fiche membre ou vue admin). */
export type ClassementRowForCrm = {
  id: number;
  company_name: string;
  url: string;
  primary_phone: string;
  source_lead_id: number | null;
  client_legal?: ClientLegalInfo;
  /** Email du collaborateur propriétaire de la fiche (setter) — CRM : `setterEmail`. */
  setter_email?: string | null;
  /** Email du closer assigné sur la fiche prometteur — CRM : `closerEmail`. */
  closer_email?: string | null;
  filtre?: string;
  notes?: string;
  sector?: string;
  delegation_notes?: string;
  resume_premier_appel?: string;
  info_second_appel?: string;
  resume_complement?: string;
  closing_probleme?: string;
  closing_urgence?: string;
  closing_timing_rappel?: string;
};

export type IntegrationCompany = {
  id: string;
  name: string;
  slug: string;
  vertical: string;
};

export type IntegrationLeadRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  source: string | null;
  createdAt: string;
  updatedAt: string;
};

export async function fetchIntegrationCompanies(): Promise<{ companies: IntegrationCompany[] }> {
  const res = await fetch("/api/crm-integration/companies", {
    cache: "no-store",
    headers: integrationAuthHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = typeof data?.error === "string" ? data.error : res.statusText;
    throw new Error(err || `HTTP ${res.status}`);
  }
  return data as { companies: IntegrationCompany[] };
}

export async function fetchIntegrationLeads(
  companyId: string,
  search?: string
): Promise<{ companyId: string; leads: IntegrationLeadRow[] }> {
  const q = new URLSearchParams({ companyId });
  if (search?.trim()) q.set("search", search.trim());
  const res = await fetch(`/api/crm-integration/leads?${q.toString()}`, {
    cache: "no-store",
    headers: integrationAuthHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = typeof data?.error === "string" ? data.error : JSON.stringify(data);
    throw new Error(err || `HTTP ${res.status}`);
  }
  return data as { companyId: string; leads: IntegrationLeadRow[] };
}

export type CreateIntegrationLeadBody = {
  companyId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  companyName?: string;
  siret?: string;
  /** SIREN (9 chiffres), distinct du SIRET — CrmNexus. */
  siren?: string;
  /** SAS, SARL, EURL… — CrmNexus. */
  legalForm?: string;
  vatNumber?: string;
  website?: string;
  addressStreet?: string;
  /** Complément d’adresse — CrmNexus. */
  addressLine2?: string;
  addressCity?: string;
  addressPostalCode?: string;
  addressCountry?: string;
  source?: string;
  assignedUserId?: string;
  notes?: string;
  /** Contact CRM segment setter (trouvé ou créé côté CrmNexus). */
  setterEmail?: string;
  /** Membre closer CRM — résout attribution lead/deal si reconnu. */
  closerEmail?: string;
  /** Créer un deal pipeline si closer + setter résolus (défaut côté classement : implicite via emails). */
  autoCreateDeal?: boolean;
  /** Qualification — envoyée dans les notes CRM (bloc LeadNexus). */
  leadTemperature?: "cold" | "warm" | "hot";
  leadImportance?: "low" | "medium" | "high";
  leadDescription?: string;
};

function formatCrmErrorResponse(data: Record<string, unknown>): string {
  const base = typeof data.error === "string" ? data.error : "";
  const d = data.details;
  let extra = "";
  if (typeof d === "string") {
    extra = d;
  } else if (Array.isArray(d)) {
    extra = d
      .map((item) => {
        if (item && typeof item === "object" && "path" in item && "message" in item) {
          const o = item as { path?: unknown; message?: unknown };
          return `${JSON.stringify(o.path)}: ${String(o.message ?? "")}`;
        }
        return JSON.stringify(item);
      })
      .join(" · ");
  } else if (d != null && typeof d === "object") {
    extra = JSON.stringify(d);
  }
  const msg = [base, extra].filter(Boolean).join(" — ");
  return msg || `HTTP erreur (CRM)`;
}

export async function createIntegrationLead(body: CreateIntegrationLeadBody): Promise<unknown> {
  const res = await fetch("/api/crm-integration/leads", {
    method: "POST",
    headers: integrationAuthHeaders(true),
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(formatCrmErrorResponse(data) || `HTTP ${res.status}`);
  }
  return data;
}

function leadTemperatureFromScore(score: number): "cold" | "warm" | "hot" {
  if (score >= 70) return "hot";
  if (score >= 40) return "warm";
  return "cold";
}

function leadImportanceFromScore(score: number): "low" | "medium" | "high" {
  if (score >= 70) return "high";
  if (score >= 40) return "medium";
  return "low";
}

/** Mappe un lead LeadNexus vers le corps attendu par le CRM (prénom/nom obligatoires côté API). */
export function leadNexusToCrmBody(lead: Lead, companyId: string): CreateIntegrationLeadBody {
  const display = lead.company_name?.trim() || `Lead #${lead.id}`;
  const phone = lead.primary_phone?.trim() || lead.phones?.map((p) => p?.trim()).find(Boolean);
  const q = typeof lead.quality_score === "number" ? lead.quality_score : 0;
  const tagLine =
    lead.tags?.length > 0 ? `Tags : ${lead.tags.map((t) => t.name).join(", ")}` : "";
  const descParts = [
    lead.meta_description?.trim(),
    lead.address?.trim() ? `Adresse : ${lead.address.trim()}` : "",
    lead.sector?.trim() ? `Secteur : ${lead.sector}` : "",
    tagLine,
  ].filter(Boolean);
  const notesParts = [
    lead.notes?.trim(),
    `Import LeadNexus · id=${lead.id}${lead.category?.name ? ` · cat. ${lead.category.name}` : ""}`,
  ].filter(Boolean);
  return {
    companyId,
    firstName: "Contact",
    lastName: display.slice(0, 200),
    email: optionalValidEmail(lead.primary_email),
    phone: phone || undefined,
    companyName: lead.company_name ?? undefined,
    website: optionalValidWebsiteUrl(lead.url),
    addressCountry: lead.country ?? undefined,
    source: "LeadNexus",
    notes: notesParts.join("\n\n") || undefined,
    leadTemperature: leadTemperatureFromScore(q),
    leadImportance: leadImportanceFromScore(q),
    ...(descParts.length ? { leadDescription: descParts.join("\n\n") } : {}),
  };
}

function classementFiltreToLeadMeta(filtre: string | undefined): {
  leadTemperature?: "cold" | "warm" | "hot";
  leadImportance?: "low" | "medium" | "high";
} {
  const f = (filtre ?? "").trim().toLowerCase();
  if (f === "prometteur" || f === "attente_closing") {
    return { leadTemperature: "hot", leadImportance: "high" };
  }
  if (f === "recontacter") {
    return { leadTemperature: "warm", leadImportance: "medium" };
  }
  if (f === "leads_perdu") {
    return { leadTemperature: "cold", leadImportance: "low" };
  }
  return { leadTemperature: "cold", leadImportance: "medium" };
}

/** Mappe une fiche classement (`client_legal` + champs fiche) vers le corps CRM — voir `docs/LEADNEXUS-CRM-INTEGRATION.md` §4. */
export function memberClassementToCrmBody(row: ClassementRowForCrm, companyId: string): CreateIntegrationLeadBody {
  const L = normalizeClientLegal(row.client_legal);
  const companyDisplay = row.company_name?.trim() || "Sans nom";
  const companyName = (L.company_legal_name.trim() || companyDisplay).slice(0, 500);
  let firstName = L.first_name.trim();
  let lastName = L.last_name.trim();
  if (!firstName && !lastName) {
    firstName = "Contact";
    lastName = companyDisplay.slice(0, 200);
  } else {
    if (!firstName) firstName = "Contact";
    if (!lastName) lastName = companyDisplay.slice(0, 200);
  }
  const emailLead = optionalValidEmail(L.email);
  const setterEm = optionalValidEmail(row.setter_email);
  const closerEm = optionalValidEmail(row.closer_email);
  const siretOk = optionalSiretDigits(L.siret);
  const sirenOk = optionalSirenDigits(L.siren);
  const notesParts = [
    L.notes.trim(),
    L.email.trim() && !emailLead ? `Email prospect (non transmis au CRM, format invalide) : ${L.email.trim()}` : "",
    L.siret.trim() && !siretOk ? `SIRET saisi (non transmis au CRM, attendu 14 chiffres) : ${L.siret.trim()}` : "",
    L.siren.trim() && !sirenOk ? `SIREN saisi (non transmis au CRM, attendu 9 chiffres) : ${L.siren.trim()}` : "",
    `Import LeadNexus-classement · fiche #${row.id}${row.source_lead_id != null ? ` · lead base #${row.source_lead_id}` : ""}`,
  ].filter(Boolean);
  const filtreMeta = classementFiltreToLeadMeta(row.filtre);
  const descParts = [
    row.notes?.trim(),
    row.sector?.trim() ? `Secteur (classement) : ${row.sector.trim()}` : "",
    row.delegation_notes?.trim() ? `Délégation / contexte :\n${row.delegation_notes.trim()}` : "",
    row.resume_premier_appel?.trim() ? `Résumé 1er appel :\n${row.resume_premier_appel.trim()}` : "",
    row.info_second_appel?.trim() ? `Infos 2e appel :\n${row.info_second_appel.trim()}` : "",
    row.resume_complement?.trim() ? `Complément :\n${row.resume_complement.trim()}` : "",
    row.closing_probleme?.trim() ? `Closing — problème :\n${row.closing_probleme.trim()}` : "",
    row.closing_urgence?.trim() ? `Closing — urgence : ${row.closing_urgence.trim()}` : "",
    row.closing_timing_rappel?.trim() ? `Closing — timing rappel : ${row.closing_timing_rappel.trim()}` : "",
  ].filter(Boolean);
  return {
    companyId,
    firstName: firstName.slice(0, 200),
    lastName: lastName.slice(0, 200),
    email: emailLead,
    phone: L.phone.trim() || row.primary_phone?.trim() || undefined,
    companyName,
    siret: siretOk,
    siren: sirenOk,
    legalForm: L.legal_form.trim() || undefined,
    vatNumber: L.vat_number.trim() || undefined,
    website: optionalValidWebsiteUrl(row.url),
    addressStreet: L.address_line1.trim() || undefined,
    addressLine2: L.address_line2.trim() || undefined,
    addressCity: L.city.trim() || undefined,
    addressPostalCode: L.postal_code.trim() || undefined,
    addressCountry: L.country.trim() || undefined,
    source: "LeadNexus-classement",
    notes: notesParts.join("\n\n") || undefined,
    leadTemperature: filtreMeta.leadTemperature,
    leadImportance: filtreMeta.leadImportance,
    ...(descParts.length ? { leadDescription: descParts.join("\n\n---\n\n") } : {}),
    ...(setterEm ? { setterEmail: setterEm } : {}),
    ...(closerEm ? { closerEmail: closerEm, autoCreateDeal: true } : {}),
  };
}
