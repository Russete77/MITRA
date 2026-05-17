// ============================================================================
// MITRA Admin — Utility Tests
// ============================================================================
import { formatCurrency, formatDate, formatDateTime, formatRelative, formatPercent, formatCompact } from "@/lib/utils";

describe("formatCurrency", () => {
  it("formats BRL values", () => {
    expect(formatCurrency(100)).toContain("100");
  });

  it("formats decimal values", () => {
    const result = formatCurrency(149.9);
    expect(result).toContain("149");
  });
});

describe("formatDate", () => {
  it("formats ISO date", () => {
    const result = formatDate("2026-03-15");
    expect(result).toContain("15");
    expect(result).toContain("03");
    expect(result).toContain("2026");
  });

  it("handles null", () => {
    expect(formatDate(null)).toBe("—");
  });

  it("handles undefined", () => {
    expect(formatDate(undefined)).toBe("—");
  });
});

describe("formatDateTime", () => {
  it("includes time", () => {
    const result = formatDateTime("2026-03-15T14:30:00Z");
    expect(result).toContain("15");
    expect(result.length).toBeGreaterThan(10);
  });
});

describe("formatPercent", () => {
  it("formats percentage", () => {
    expect(formatPercent(75.3)).toBe("75%");
  });
});

describe("formatCompact", () => {
  it("formats millions", () => {
    expect(formatCompact(1500000)).toBe("1.5M");
  });

  it("formats thousands", () => {
    expect(formatCompact(3200)).toBe("3.2K");
  });

  it("formats small numbers", () => {
    expect(formatCompact(42)).toBe("42");
  });
});
