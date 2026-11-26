import { type NextRequest, NextResponse } from "next/server";
import { getCrmIntegrationMemberContext } from "@/lib/crm-integration-server-member";

const BASE =
  process.env.INTEGRATION_CRM_BASE_URL ?? process.env.CRM_API_BASE ?? "http://127.0.0.1:3100";
const KEY = process.env.INTEGRATION_API_KEY ?? process.env.CRM_INTEGRATION_KEY;

/** Même tenant que l’intégration CRM (prioritaire si absent de la query). */
function defaultCompanyIdFromEnv(): string {
  return (
    process.env.INTEGRATION_CRM_COMPANY_ID?.trim() ||
    process.env.CRM_COMPANY_ID?.trim() ||
    process.env.INTEGRATION_DEFAULT_COMPANY_ID?.trim() ||
    ""
  );
}

export async function GET(req: NextRequest) {
  const authCtx = await getCrmIntegrationMemberContext(req);
  if ("denied" in authCtx) return authCtx.denied;
  if (!KEY?.trim()) {
    return NextResponse.json(
      { detail: "INTEGRATION_API_KEY / CRM_INTEGRATION_KEY manquante côté serveur" },
      { status: 503 },
    );
  }

  const incoming = new URL(req.url);
  const userCompanyId = authCtx.me.integration_crm_company_id?.trim() || "";
  let companyId =
    incoming.searchParams.get("companyId")?.trim() ||
    userCompanyId ||
    defaultCompanyIdFromEnv();

  if (!companyId) {
    try {
      const cr = await fetch(`${BASE.replace(/\/$/, "")}/api/integration/companies`, {
        headers: { "X-Integration-Key": KEY },
        cache: "no-store",
      });
      if (!cr.ok) {
        const t = await cr.text();
        return NextResponse.json(
          { detail: `Impossible de lister les entreprises CRM: ${t.slice(0, 500)}` },
          { status: cr.status },
        );
      }
      const body = (await cr.json()) as { companies?: { id: string }[] };
      companyId = body.companies?.[0]?.id ?? "";
    } catch (e) {
      console.error("[crm-integration/paid-invoice-revenue companies]", e);
      return NextResponse.json(
        { detail: `CRM injoignable: ${e instanceof Error ? e.message : String(e)}` },
        { status: 503 },
      );
    }
    if (!companyId) {
      return NextResponse.json(
        { detail: "Aucune entreprise CRM disponible pour l’intégration" },
        { status: 503 },
      );
    }
  }

  const month = incoming.searchParams.get("month")?.trim();
  const url = new URL(`${BASE.replace(/\/$/, "")}/api/integration/paid-invoice-revenue`);
  url.searchParams.set("companyId", companyId);
  if (month) url.searchParams.set("month", month);

  try {
    const res = await fetch(url.toString(), {
      headers: { "X-Integration-Key": KEY },
      cache: "no-store",
    });
    const text = await res.text();
    const ct = res.headers.get("content-type") ?? "application/json";
    return new NextResponse(text, { status: res.status, headers: { "content-type": ct } });
  } catch (e) {
    console.error("[crm-integration/paid-invoice-revenue]", e);
    return NextResponse.json(
      { detail: `CRM injoignable: ${e instanceof Error ? e.message : String(e)}` },
      { status: 503 },
    );
  }
}
