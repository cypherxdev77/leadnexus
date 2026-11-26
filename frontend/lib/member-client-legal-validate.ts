/**
 * Validation et filtrage des champs « informations légales » (fiche classement).
 * Aligné avec les attentes CRM (SIREN 9, SIRET 14, TVA UE, etc.).
 */
import type { ClientLegalInfo } from "./member-client-legal";

/** Garde uniquement les chiffres, max `max` caractères. */
export function filterDigitsOnly(value: string, max: number): string {
  return value.replace(/\D/g, "").slice(0, max);
}

/** TVA intracom : lettres/chiffres, majuscules, sans espaces. */
export function filterVatIntracom(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15);
}

export function isFranceCountry(country: string): boolean {
  const t = country.trim().toLowerCase();
  return !t || t === "fr" || t === "fra" || t === "france";
}

/** Code postal FR : 5 chiffres. */
export function filterPostalCodeFr(value: string): string {
  return filterDigitsOnly(value, 5);
}

/** International : chiffres et lettres usuels, longueur raisonnable. */
export function filterPostalCodeIntl(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9\s-]/g, "").slice(0, 12);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Schéma TVA UE simplifié : 2 lettres pays + alphanum (ex. FR12345678901). */
const VAT_RE = /^[A-Z]{2}[A-Z0-9]{2,12}$/;

/**
 * Valide les champs légaux. Champs vides = non contraints.
 * @returns message d’erreur ou null si OK.
 */
export function validateClientLegal(legal: ClientLegalInfo): string | null {
  const siret = filterDigitsOnly(legal.siret, 14);
  if (legal.siret.trim() && siret.length !== 14) {
    return "Le SIRET doit contenir exactement 14 chiffres (sans lettre).";
  }

  const siren = filterDigitsOnly(legal.siren, 9);
  if (legal.siren.trim() && siren.length !== 9) {
    return "Le SIREN doit contenir exactement 9 chiffres (sans lettre).";
  }

  const vat = filterVatIntracom(legal.vat_number);
  if (legal.vat_number.trim()) {
    if (vat.length < 8 || !VAT_RE.test(vat)) {
      return "Numéro de TVA intracommunautaire invalide (ex. FR12345678901 — 2 lettres pays puis chiffres/lettres).";
    }
  }

  const em = legal.email.trim();
  if (em && !EMAIL_RE.test(em)) {
    return "L’e-mail de facturation n’est pas valide.";
  }

  const phoneDigits = filterDigitsOnly(legal.phone, 15);
  if (legal.phone.trim()) {
    if (phoneDigits.length < 8 || phoneDigits.length > 15) {
      return "Le téléphone de facturation doit contenir entre 8 et 15 chiffres (sans lettre).";
    }
  }

  const pc = legal.postal_code.trim();
  if (pc) {
    if (isFranceCountry(legal.country)) {
      const d = filterDigitsOnly(pc, 5);
      if (d.length !== 5) {
        return "Code postal France : exactement 5 chiffres.";
      }
    } else {
      const cleaned = pc.replace(/[^\sA-Za-z0-9-]/g, "");
      if (cleaned.length < 2 || cleaned.length > 12) {
        return "Code postal : 2 à 12 caractères (lettres, chiffres, espaces ou tirets).";
      }
    }
  }

  return null;
}

/** Normalise les valeurs avant enregistrement (chiffres propres, TVA majuscule). */
export function normalizeClientLegalForSave(legal: ClientLegalInfo): ClientLegalInfo {
  const siret = filterDigitsOnly(legal.siret, 14);
  const siren = filterDigitsOnly(legal.siren, 9);
  const phone = filterDigitsOnly(legal.phone, 15);
  const vat = filterVatIntracom(legal.vat_number);
  const postal = isFranceCountry(legal.country)
    ? filterPostalCodeFr(legal.postal_code)
    : filterPostalCodeIntl(legal.postal_code);
  return {
    ...legal,
    siret,
    siren,
    vat_number: vat,
    phone,
    postal_code: postal,
    email: legal.email.trim(),
  };
}

/** Téléphone principal fiche (hors bloc légal). */
export function validatePrimaryPhone(phone: string): string | null {
  const t = phone.trim();
  if (!t) return null;
  const d = filterDigitsOnly(t, 15);
  if (d.length < 8 || d.length > 15) {
    return "Le téléphone doit contenir entre 8 et 15 chiffres (sans lettre).";
  }
  return null;
}

export function filterPrimaryPhoneInput(value: string): string {
  return filterDigitsOnly(value, 15);
}
