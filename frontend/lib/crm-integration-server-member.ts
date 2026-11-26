import { NextResponse, type NextRequest } from "next/server";

const BACKEND =
  process.env.BACKEND_URL ??
  (process.env.NODE_ENV === "production" ? "http://127.0.0.1:8000" : "http://localhost:8000");

export type CrmIntegrationMe = {
  role?: string;
  integration_crm_company_id?: string | null;
};

/**
 * Bearer + rôle setter / closer / setter_closer, avec le profil nécessaire au proxy CA CRM.
 */
export async function getCrmIntegrationMemberContext(
  req: NextRequest,
): Promise<{ denied: NextResponse } | { ok: true; me: CrmIntegrationMe }> {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) {
    return { denied: NextResponse.json({ detail: "Authentification requise" }, { status: 401 }) };
  }
  const meRes = await fetch(`${BACKEND.replace(/\/$/, "")}/auth/me`, {
    headers: { Authorization: auth },
    cache: "no-store",
  });
  if (!meRes.ok) {
    return { denied: NextResponse.json({ detail: "Session invalide" }, { status: 401 }) };
  }
  const me = (await meRes.json()) as CrmIntegrationMe;
  const r = String(me.role ?? "")
    .trim()
    .toLowerCase();
  if (r !== "setter" && r !== "closer" && r !== "setter_closer") {
    return { denied: NextResponse.json({ detail: "Réservé aux setters et closers" }, { status: 403 }) };
  }
  return { ok: true, me };
}

/**
 * Bearer + rôle setter ou closer — pour proxifier vers CrmNexus (CA factures payées, etc.).
 * @returns `null` si OK, sinon une `NextResponse` 401/403.
 */
export async function requireCrmIntegrationMember(req: NextRequest): Promise<NextResponse | null> {
  const ctx = await getCrmIntegrationMemberContext(req);
  if ("denied" in ctx) return ctx.denied;
  return null;
}
