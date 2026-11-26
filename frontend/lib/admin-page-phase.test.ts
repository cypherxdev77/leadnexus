import { describe, expect, it } from "vitest";
import type { AuthUser } from "@/lib/api";
import { computeAdminPagePhase } from "@/lib/admin-page-phase";

const adminUser = (overrides: Partial<AuthUser> = {}): AuthUser => ({
  id: 1,
  email: "a@x.fr",
  name: "Admin",
  role: "admin",
  ...overrides,
});

const memberUser = (): AuthUser => ({
  id: 2,
  email: "m@x.fr",
  name: "Membre",
  role: "setter",
});

describe("computeAdminPagePhase", () => {
  it("admin → ready", () => {
    expect(computeAdminPagePhase(adminUser(), undefined, false)).toBe("ready");
  });

  it("non-admin avec me → forbidden", () => {
    expect(computeAdminPagePhase(memberUser(), undefined, false)).toBe("forbidden");
  });

  it("échec réseau sans cache (error, pas de me) → error — pas forbidden", () => {
    expect(computeAdminPagePhase(undefined, new Error("502"), false)).toBe("error");
  });

  it("chargement initial sans me → loading", () => {
    expect(computeAdminPagePhase(undefined, undefined, true)).toBe("loading");
  });

  it("après succès : me admin même si error de revalidation (edge rare) → ready via me", () => {
    expect(computeAdminPagePhase(adminUser(), new Error("stale"), false)).toBe("ready");
  });

  it("pas de me, pas d’erreur, pas loading → loading (file d’attente SWR)", () => {
    expect(computeAdminPagePhase(undefined, undefined, false)).toBe("loading");
  });
});
