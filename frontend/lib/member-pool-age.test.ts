import { describe, expect, it } from "vitest";
import { parsePoolAgeParam, sortRowsByPoolUpdatedAt } from "@/lib/member-pool-age";

describe("member-pool-age", () => {
  describe("parsePoolAgeParam", () => {
    it("accepte fresh / warn / stale", () => {
      expect(parsePoolAgeParam("fresh")).toBe("fresh");
      expect(parsePoolAgeParam("warn")).toBe("warn");
      expect(parsePoolAgeParam("stale")).toBe("stale");
    });

    it("retourne all pour null ou valeur inconnue", () => {
      expect(parsePoolAgeParam(null)).toBe("all");
      expect(parsePoolAgeParam("xyz")).toBe("all");
    });
  });

  describe("sortRowsByPoolUpdatedAt", () => {
    const rows = [
      { updated_at: "2024-01-01T00:00:00.000Z" },
      { updated_at: "2024-06-01T00:00:00.000Z" },
    ];

    it("tri ascendant", () => {
      const s = sortRowsByPoolUpdatedAt(rows, "asc");
      expect(s[0].updated_at.startsWith("2024-01")).toBe(true);
    });

    it("tri descendant", () => {
      const s = sortRowsByPoolUpdatedAt(rows, "desc");
      expect(s[0].updated_at.startsWith("2024-06")).toBe(true);
    });
  });
});
