import {
  normalizeSchedule,
  groupByTime,
  nextDateForDay,
  freeSpots,
  isSpotValid,
  starLabel,
  type ScheduleRaw,
} from "../lib/classes";

const raw = (over: Partial<ScheduleRaw> = {}): ScheduleRaw => ({
  id: "s1",
  class_type_id: "ct1",
  gym_id: "g1",
  instructor_id: "i1",
  day_of_week: 2,
  start_time: "07:00:00",
  end_time: "08:00:00",
  class_type: {
    id: "ct1",
    name: "Spinning Pop",
    description: "Aula de bike",
    duration_minutes: 50,
    max_capacity: 20,
    requires_plan_total: true,
    color: "#F5A623",
    spot_count: 12,
  },
  instructor: { id: "i1", full_name: "Aline Souza" },
  ...over,
});

describe("classes lib", () => {
  it("normalizeSchedule achata o row cru", () => {
    expect(normalizeSchedule(raw())).toEqual({
      id: "s1",
      name: "Spinning Pop",
      color: "#F5A623",
      description: "Aula de bike",
      instructor: "Aline Souza",
      day_of_week: 2,
      start_time: "07:00:00",
      end_time: "08:00:00",
      duration: 50,
      maxCapacity: 20,
      requiresPlanTotal: true,
      spotCount: 12,
    });
    const noType = normalizeSchedule(raw({ class_type: null, instructor: null }));
    expect(noType.name).toBe("Aula");
    expect(noType.instructor).toBe("—");
    expect(noType.color).toBe("#1A1A1A");
    expect(noType.spotCount).toBeNull();
  });

  it("groupByTime agrupa por HH:MM e ordena", () => {
    const a = normalizeSchedule(raw({ id: "a", start_time: "09:00:00" }));
    const b = normalizeSchedule(raw({ id: "b", start_time: "07:00:00" }));
    const c = normalizeSchedule(raw({ id: "c", start_time: "07:00:00" }));
    const g = groupByTime([a, b, c]);
    expect(g.map((x) => x.time)).toEqual(["07:00", "09:00"]);
    expect(g[0].items.map((i) => i.id)).toEqual(["b", "c"]);
  });

  it("nextDateForDay → próxima ocorrência YYYY-MM-DD (inclui hoje)", () => {
    const from = new Date("2026-05-22T12:00:00");
    expect(nextDateForDay(5, from)).toBe("2026-05-22");
    expect(nextDateForDay(1, from)).toBe("2026-05-25");
  });

  it("freeSpots = 1..spotCount menos ocupados; [] sem spotCount", () => {
    expect(freeSpots(5, [2, 4])).toEqual([1, 3, 5]);
    expect(freeSpots(null, [1])).toEqual([]);
    expect(freeSpots(0, [])).toEqual([]);
  });

  it("isSpotValid: range 1..spotCount e não ocupado", () => {
    expect(isSpotValid(3, 5, [2])).toBe(true);
    expect(isSpotValid(2, 5, [2])).toBe(false);
    expect(isSpotValid(6, 5, [])).toBe(false);
    expect(isSpotValid(0, 5, [])).toBe(false);
    expect(isSpotValid(1, null, [])).toBe(false);
  });

  it("starLabel 1→Ruim..5→Excelente, fora=''", () => {
    expect(starLabel(1)).toBe("Ruim");
    expect(starLabel(3)).toBe("Ok");
    expect(starLabel(5)).toBe("Excelente");
    expect(starLabel(0)).toBe("");
    expect(starLabel(6)).toBe("");
  });
});
