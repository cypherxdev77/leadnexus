import { describe, expect, it } from "vitest";
import type { Lead } from "@/lib/types";
import type { MemberClassementRow } from "@/lib/api";
import { apiLeadPhone, fmtDate, phoneDisplay } from "@/components/member/leads/modal-utils";

describe("modal-utils", () => {
  describe("fmtDate", () => {
    it("retourne — pour vide", () => {
      expect(fmtDate(null)).toBe("—");
      expect(fmtDate(undefined)).toBe("—");
    });

    it("formate une date ISO valide", () => {
      const s = fmtDate("2024-06-15T14:30:00.000Z");
      expect(s).not.toBe("—");
      expect(s.length).toBeGreaterThan(5);
    });
  });

  describe("phoneDisplay", () => {
    it("priorise primary_phone", () => {
      const row = { primary_phone: "  0612345678  " } as MemberClassementRow;
      expect(phoneDisplay(row)).toBe("0612345678");
    });

    it("retourne — si absent", () => {
      expect(phoneDisplay({} as MemberClassementRow)).toBe("—");
    });
  });

  describe("apiLeadPhone", () => {
    it("utilise primary_phone si présent", () => {
      const lead = { primary_phone: "01", phones: ["02"] } as Lead;
      expect(apiLeadPhone(lead)).toBe("01");
    });

    it("sinon premier téléphone du tableau", () => {
      const lead = { phones: ["  0999  "] } as Lead;
      expect(apiLeadPhone(lead)).toBe("0999");
    });

    it("retourne chaîne vide si rien", () => {
      expect(apiLeadPhone({} as Lead)).toBe("");
    });
  });
});
