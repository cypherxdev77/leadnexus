import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

/**
 * Même .env qu’au dépôt (pas de duplication) : les clés INTEGRATION_* lues depuis `../.env`
 * pour les route handlers (proxy CRM). Le backend FastAPI charge déjà ce fichier via app/config.py.
 */
function applyRepoRootIntegrationEnv(): void {
  const rootEnv = path.resolve(process.cwd(), "..", ".env");
  if (!fs.existsSync(rootEnv)) return;
  const raw = fs.readFileSync(rootEnv, "utf8");
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    if (!key.startsWith("INTEGRATION_")) continue;
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
  /** Alias doc `LEADNEXUS-API-BRANCHEMENT.md` : CRM_API_BASE / CRM_INTEGRATION_KEY */
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    if (!key.startsWith("CRM_")) continue;
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

applyRepoRootIntegrationEnv();

const nextConfig: NextConfig = {
  /** Masque la bulle « N » (outils de dev) en bas à gauche en mode développement. */
  devIndicators: false,
  // Évite des erreurs intermittentes du type « Cannot find module './611.js' »
  // pendant le prerender (webpack-runtime / chunks) en désactivant le worker webpack parallèle.
  experimental: {
    webpackBuildWorker: false,
  },
  env: {
    BACKEND_URL:
      process.env.BACKEND_URL ??
      (process.env.NODE_ENV === "production" ? "http://127.0.0.1:8000" : "http://localhost:8000"),
  },
  // Chunk introuvable (build périmé en cache navigateur) → force rechargement complet
  onDemandEntries: {
    maxInactiveAge: 60 * 1000,
  },
  async headers() {
    return [
      {
        // Pages HTML : jamais mises en cache, rechargées à chaque visite
        source: "/((?!_next/static|_next/image|favicon.ico).*)",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Pragma", value: "no-cache" },
          { key: "Expires", value: "0" },
        ],
      },
    ];
  },
};

export default nextConfig;
