// ============================================================================
// MITRA App — Utility Tests
// ============================================================================
import { formatCurrency, formatSmartDate } from "@/utils/date";

describe("formatCurrency", () => {
  it("formats BRL currency correctly", () => {
    const result = formatCurrency(149.9);
    expect(result).toContain("149");
    expect(result).toContain("90");
  });

  it("handles zero", () => {
    const result = formatCurrency(0);
    expect(result).toContain("0");
  });

  it("handles large values", () => {
    const result = formatCurrency(1500);
    expect(result.includes("1.500") || result.includes("1,500")).toBe(true);
  });
});

describe("formatSmartDate", () => {
  it("formats a date string", () => {
    const result = formatSmartDate("2026-01-15T10:30:00Z");
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });
});
