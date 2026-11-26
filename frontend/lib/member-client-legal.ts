/**
 * Données client pour devis / facture / contrat (fiche classement, côté closer).
 * Clés alignées sur l’API `client_legal` (PATCH /member/classement/:id).
 */
export type ClientLegalInfo = {
  siret: string;
  siren: string;
  vat_number: string;
  legal_form: string;
  company_legal_name: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address_line1: string;
  address_line2: string;
  postal_code: string;
  city: string;
  country: string;
  notes: string;
};

export const CLIENT_LEGAL_KEYS: (keyof ClientLegalInfo)[] = [
  "siret",
  "siren",
  "vat_number",
  "legal_form",
  "company_legal_name",
  "first_name",
  "last_name",
  "email",
  "phone",
  "address_line1",
  "address_line2",
  "postal_code",
  "city",
  "country",
  "notes",
];

export const EMPTY_CLIENT_LEGAL: ClientLegalInfo = {
  siret: "",
  siren: "",
  vat_number: "",
  legal_form: "",
  company_legal_name: "",
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  address_line1: "",
  address_line2: "",
  postal_code: "",
  city: "",
  country: "",
  notes: "",
};

export function normalizeClientLegal(raw: unknown): ClientLegalInfo {
  if (!raw || typeof raw !== "object") return { ...EMPTY_CLIENT_LEGAL };
  const o = raw as Record<string, unknown>;
  const out = { ...EMPTY_CLIENT_LEGAL };
  for (const k of CLIENT_LEGAL_KEYS) {
    const v = o[k];
    out[k] = v == null ? "" : String(v);
  }
  return out;
}

export function hasAnyClientLegal(info: ClientLegalInfo): boolean {
  return CLIENT_LEGAL_KEYS.some((k) => info[k].trim() !== "");
}
