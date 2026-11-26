import { type NextRequest, NextResponse } from "next/server";
import { requireCrmIntegrationAdmin } from "@/lib/crm-integration-server-admin";

const BASE = process.env.INTEGRATION_CRM_BASE_URL ?? "http://127.0.0.1:3100";
const KEY = process.env.INTEGRATION_API_KEY;

export async function GET(req: NextRequest) {
  const denied = await requireCrmIntegrationAdmin(req);
  if (denied) return denied;
  if (!KEY?.trim()) {
    return NextResponse.json(
      { error: "INTEGRATION_API_KEY manquante côté serveur (voir .env.local)" },
      { status: 503 }
    );
  }
  try {
    const res = await fetch(`${BASE.replace(/\/$/, "")}/api/integration/companies`, {
      headers: { "X-Integration-Key": KEY },
      cache: "no-store",
    });
    const text = await res.text();
    const ct = res.headers.get("content-type") ?? "application/json";
    return new NextResponse(text, { status: res.status, headers: { "content-type": ct } });
  } catch (e) {
    console.error("[crm-integration/companies]", e);
    return NextResponse.json(
      { error: `CRM injoignable: ${e instanceof Error ? e.message : String(e)}` },
      { status: 503 }
    );
  }
}
