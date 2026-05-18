import {
  planExercises,
  estimateMinutes,
  formatLoad,
  parseRepsTarget,
  uiToDifficulty,
  type PlanExercise,
} from "../lib/workout";

const ex = (over: Partial<PlanExercise> = {}): PlanExercise => ({
  id: "pe1",
  exercise_id: "e1",
  order_index: 0,
  sets: 4,
  reps: "10",
  rest_seconds: 60,
  load_kg: 45,
  previous_load: null,
  exercise: { id: "e1", name: "Puxada frontal", muscle_group: "Costas", gif_url: null },
  ...over,
});

describe("workout lib", () => {
  it("planExercises lê days[].exercises ou plan.exercises (legado)", () => {
    const periodized = { days: [{ exercises: [ex()] }, { exercises: [ex({ id: "pe2" })] }] } as any;
    expect(planExercises(periodized).map((e) => e.id)).toEqual(["pe1", "pe2"]);
    const legacy = { exercises: [ex({ id: "L1" })] } as any;
    expect(planExercises(legacy).map((e) => e.id)).toEqual(["L1"]);
    expect(planExercises({} as any)).toEqual([]);
  });

  it("estimateMinutes ~ séries*reps + descanso", () => {
    expect(estimateMinutes([ex()])).toBe(6);
    expect(estimateMinutes([])).toBe(0);
  });

  it("formatLoad", () => {
    expect(formatLoad(45)).toBe("45 kg");
    expect(formatLoad(null)).toBe("—");
    expect(formatLoad(0)).toBe("—");
  });

  it("parseRepsTarget pega o primeiro número de '8-12' / '10'", () => {
    expect(parseRepsTarget("10")).toBe(10);
    expect(parseRepsTarget("8-12")).toBe(8);
    expect(parseRepsTarget("até falha")).toBe(0);
  });

  it("uiToDifficulty mapeia rótulos do design", () => {
    expect(uiToDifficulty("Pesado")).toBe("difícil");
    expect(uiToDifficulty("No ponto")).toBe("ideal");
    expect(uiToDifficulty("Fácil")).toBe("fácil");
  });
});
