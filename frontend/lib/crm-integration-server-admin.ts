import { NextResponse, type NextRequest } from "next/server";

const BACKEND =
  process.env.BACKEND_URL ??
  (process.env.NODE_ENV === "production" ? "http://127.0.0.1:8000" : "http://localhost:8000");

/**
 * Vérifie Bearer + rôle admin avant de proxifier vers CrmNexus.
 * @returns `null` si OK, sinon une `NextResponse` 401/403.
 */
export async function requireCrmIntegrationAdmin(req: NextRequest): Promise<NextResponse | null> {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
  }
  const meRes = await fetch(`${BACKEND.replace(/\/$/, "")}/auth/me`, {
    headers: { Authorization: auth },
    cache: "no-store",
  });
  if (!meRes.ok) {
    return NextResponse.json({ error: "Session invalide" }, { status: 401 });
  }
  const me = (await meRes.json()) as { role?: string };
  if (me.role !== "admin") {
    return NextResponse.json({ error: "Réservé aux administrateurs" }, { status: 403 });
  }
  return null;
}
