/**
 * Réponse CRM `GET /api/integration/paid-invoice-revenue` (voir docs/LEADNEXUS-API-BRANCHEMENT.md §3.4).
 */

export type PaidInvoiceRevenueCloserRow = {
  userId: string;
  userName: string;
  userEmail: string;
  /** Si le CRM l’expose — matching prioritaire avec l’email connecté (insensible à la casse). */
  userEmailNormalized?: string | null;
  paidInvoicesTotalCents: number;
  invoiceCount: number;
  /** Commission estimée (centimes) — « ce qu’il touche » selon les % CRM. */
  estimatedCommissionCents?: number;
  /** 1000 = 10,00 % — affichage : valeur / 100 pour le % lisible. */
  commissionBasisPoints?: number | null;
};

export type PaidInvoiceRevenueSetterRow = {
  contactId?: string | null;
  userId?: string | null;
  contactLabel: string;
  email: string;
  emailNormalized?: string | null;
  paidInvoicesTotalCents: number;
  invoiceCount: number;
  estimatedCommissionCents?: number;
  commissionBasisPoints?: number | null;
};

export type PaidInvoiceRevenueResponse = {
  /** Renvoyé par le CRM pour audit (quel tenant a servi les agrégats). */
  companyId?: string;
  period: string;
  closers: PaidInvoiceRevenueCloserRow[];
  setters: PaidInvoiceRevenueSetterRow[];
  grandTotalPaidClientInvoicesCents: number;
  /** Factures payées non rattachées à un closer/setter attendu (si le CRM renvoie le champ). */
  unattributedPaidInvoiceCount?: number;
};

export function formatEurFromCents(cents: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

function normEmail(s: string | undefined | null): string {
  return (s ?? "").trim().toLowerCase();
}

export type PickedMonetaryLine = {
  /** CA facturé client payé attribué (centimes). */
  paidInvoicesTotalCents: number;
  /** Commission estimée (centimes) — affichage principal « dans sa poche ». */
  estimatedCommissionCents: number;
  commissionBasisPoints: number | null | undefined;
  count: number;
  subtitle: string;
  /** closer | setter — utile pour le libellé UI. */
  matchedAs: "closer" | "setter";
};

function _pickCloserRow(data: PaidInvoiceRevenueResponse, want: string): PaidInvoiceRevenueCloserRow | null {
  return (
    data.closers.find((c) => {
      const n = normEmail(c.userEmailNormalized);
      const u = normEmail(c.userEmail);
      return (n && n === want) || u === want;
    }) ?? null
  );
}

function _pickSetterRow(data: PaidInvoiceRevenueResponse, want: string): PaidInvoiceRevenueSetterRow | null {
  return (
    data.setters.find((s) => {
      const n = normEmail(s.emailNormalized);
      const u = normEmail(s.email);
      return (n && n === want) || u === want;
    }) ?? null
  );
}

function _rowToPicked(
  row: PaidInvoiceRevenueCloserRow | PaidInvoiceRevenueSetterRow,
  matchedAs: "closer" | "setter",
): PickedMonetaryLine {
  const comm = row.estimatedCommissionCents ?? 0;
  const paid = row.paidInvoicesTotalCents ?? 0;
  const subtitle =
    matchedAs === "closer"
      ? (row as PaidInvoiceRevenueCloserRow).userName?.trim() ||
        (row as PaidInvoiceRevenueCloserRow).userEmail
      : (row as PaidInvoiceRevenueSetterRow).contactLabel?.trim() ||
        (row as PaidInvoiceRevenueSetterRow).email;
  return {
    paidInvoicesTotalCents: paid,
    estimatedCommissionCents: comm,
    commissionBasisPoints: row.commissionBasisPoints,
    count: row.invoiceCount,
    subtitle: subtitle || "",
    matchedAs,
  };
}

/**
 * Associe l’email LeadNexus à une ligne CRM (closer puis setter si `tryBoth`).
 * Affichage métier : commission = `estimatedCommissionCents`, CA attribué = `paidInvoicesTotalCents`.
 */
export function pickRevenueForMember(
  data: PaidInvoiceRevenueResponse | undefined,
  meEmail: string | undefined,
  role: "setter" | "closer",
  options?: { tryBoth?: boolean },
): PickedMonetaryLine | null {
  if (!data || !meEmail?.trim()) return null;
  const want = normEmail(meEmail);
  const tryBoth = Boolean(options?.tryBoth);

  if (role === "closer" || tryBoth) {
    const c = _pickCloserRow(data, want);
    if (c) return _rowToPicked(c, "closer");
  }
  if (role === "setter" || tryBoth) {
    const s = _pickSetterRow(data, want);
    if (s) return _rowToPicked(s, "setter");
  }
  return null;
}

/** Mois calendaire **UTC** (`YYYY-MM`), aligné sur le filtre `paidAt` côté CRM (souvent UTC — écarts possibles en fin de mois fuseau local). */
export function currentMonthYmUtc(): string {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}
