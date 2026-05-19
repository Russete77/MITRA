// ============================================================================
// MITRA App — Domínio de Aulas: normalização + helpers puros (sem I/O)
// ============================================================================

export interface ClassTypeRaw {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  max_capacity: number;
  requires_plan_total: boolean;
  color: string | null;
  spot_count: number | null;
}

export interface ScheduleRaw {
  id: string;
  class_type_id: string;
  gym_id: string;
  instructor_id: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  class_type: ClassTypeRaw | null;
  instructor: { id: string; full_name: string } | null;
}

export interface ClassRow {
  id: string;
  name: string;
  color: string;
  description: string;
  instructor: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  duration: number;
  maxCapacity: number;
  requiresPlanTotal: boolean;
  spotCount: number | null;
}

const DEFAULT_COLOR = "#1A1A1A";

/** Achata um class_schedules cru (com class_type/instructor aninhados). */
export function normalizeSchedule(s: ScheduleRaw): ClassRow {
  const ct = s.class_type;
  return {
    id: s.id,
    name: ct?.name ?? "Aula",
    color: ct?.color ?? DEFAULT_COLOR,
    description: ct?.description ?? "",
    instructor: s.instructor?.full_name ?? "—",
    day_of_week: s.day_of_week,
    start_time: s.start_time,
    end_time: s.end_time,
    duration: ct?.duration_minutes ?? 0,
    maxCapacity: ct?.max_capacity ?? 0,
    requiresPlanTotal: ct?.requires_plan_total ?? false,
    spotCount: ct?.spot_count ?? null,
  };
}

/** Agrupa por horário "HH:MM" (de start_time "HH:MM:SS"), ordenado asc. */
export function groupByTime(rows: ClassRow[]): { time: string; items: ClassRow[] }[] {
  const map = new Map<string, ClassRow[]>();
  for (const r of rows) {
    const t = r.start_time.slice(0, 5);
    if (!map.has(t)) map.set(t, []);
    map.get(t)!.push(r);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([time, items]) => ({ time, items }));
}

/** Próxima data (>= hoje) cujo getDay() === dayOfWeek, em "YYYY-MM-DD". */
export function nextDateForDay(dayOfWeek: number, from: Date = new Date()): string {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  const diff = (dayOfWeek - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Lugares livres = 1..spotCount menos os ocupados. [] se sem spotCount. */
export function freeSpots(
  spotCount: number | null | undefined,
  taken: number[],
): number[] {
  if (!spotCount || spotCount <= 0) return [];
  const t = new Set(taken);
  const out: number[] = [];
  for (let i = 1; i <= spotCount; i++) if (!t.has(i)) out.push(i);
  return out;
}

/** Lugar válido: inteiro 1..spotCount e não ocupado. */
export function isSpotValid(
  spot: number,
  spotCount: number | null | undefined,
  taken: number[],
): boolean {
  if (!spotCount || spotCount <= 0) return false;
  if (!Number.isInteger(spot) || spot < 1 || spot > spotCount) return false;
  return !taken.includes(spot);
}

export const STAR_LABELS = ["Ruim", "Fraca", "Ok", "Boa", "Excelente"] as const;

/** 1..5 → rótulo; fora do range → "". */
export function starLabel(stars: number): string {
  return stars >= 1 && stars <= 5 ? STAR_LABELS[stars - 1] : "";
}
