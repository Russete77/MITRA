import { formatDuration, prDelta, buildCatalogParams } from "../lib/workout";

describe("AA1b — helpers de biblioteca/PR", () => {
  it("formatDuration → M:SS, vazio quando nulo/0", () => {
    expect(formatDuration(90)).toBe("1:30");
    expect(formatDuration(5)).toBe("0:05");
    expect(formatDuration(600)).toBe("10:00");
    expect(formatDuration(0)).toBe("");
    expect(formatDuration(null)).toBe("");
    expect(formatDuration(undefined)).toBe("");
  });

  it("prDelta = atual − anterior; null se faltar um", () => {
    expect(prDelta(60, 50)).toBe(10);
    expect(prDelta(50, 60)).toBe(-10);
    expect(prDelta(60, null)).toBeNull();
    expect(prDelta(null, 50)).toBeNull();
    expect(prDelta(undefined, undefined)).toBeNull();
  });

  it("buildCatalogParams: trim/omite vazios, 'Todos' = sem filtro, clamp limit 1..50", () => {
    expect(buildCatalogParams({ q: "  supino ", muscle: "Peito", limit: 30, offset: 0 }))
      .toEqual({ q: "supino", muscle_group: "Peito", limit: 30, offset: 0 });
    expect(buildCatalogParams({ q: "", muscle: "Todos", limit: 30, offset: 0 }))
      .toEqual({ limit: 30, offset: 0 });
    expect(buildCatalogParams({ q: "", muscle: "", limit: 999, offset: 60 }))
      .toEqual({ limit: 50, offset: 60 });
    expect(buildCatalogParams({ q: "x", muscle: "", limit: 0, offset: -5 }))
      .toEqual({ q: "x", limit: 1, offset: 0 });
  });
});
