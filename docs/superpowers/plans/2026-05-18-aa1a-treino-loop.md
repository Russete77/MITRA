# AA1a — Loop de Treino (Catálogo + Detail + Live + Complete) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar o loop completo de treino do aluno fiel ao design (catálogo de fichas → detalhe → execução série a série → finalização), separando o `(tabs)/workout.tsx` monolítico (1159 linhas) em telas focadas.

**Architecture:** Frontend puro sobre endpoints `app-api` que **já existem** (`workouts/plans`, `/sessions` POST, `/log-set`, `/complete`, `/exercise-feedback`) via o hook `useWorkout` existente. Nenhuma migration, nenhum deploy de backend. Telas novas em `app/workout/*` registradas no `_layout`; `(tabs)/workout.tsx` vira o catálogo fino (#10) e a lógica de execução migra para `app/workout/live.tsx`.

**Tech Stack:** Expo RN + expo-router, `@mitra/ui` (Typography/Button/Icon/colors/spacing/Skeleton), `expo-image` (gif animado — já dep), `expo-haptics`, Jest. Sem i18n (PT hardcoded).

**Spec:** `docs/superpowers/specs/2026-05-18-aa1-treino-design.md`. **Fonte visual:** `design-ref/` telas 10 (`1.png`), 26 (`7.png`), 11 (`2.png`), 12 (`2.png`). **Branch:** `feat/aa1-treino` (base `feat/f2-mensageria`).

---

## Contratos existentes (ler antes de começar)

**`useWorkout()`** (`mitra-app/src/hooks/useWorkout.ts`) retorna:
`{ plans: WorkoutPlan[], recentWorkouts: WorkoutDay[], loading, isOffline, error, refresh, startWorkout(planId, planDayId?)→Promise<string|null>, logSet(sessionId,exerciseId,setNumber,reps,weightKg,difficulty), logExerciseDifficulty(sessionId,exerciseId,difficulty), finishWorkout(sessionId,totalDone,difficulty?), completeExercise (no-op), saveExerciseLoad (no-op) }`.
`difficulty` é o union `"fácil" | "ideal" | "difícil"`.

**Forma REAL do `workouts/plans`** (o backend mapeia `workout_plan_days`→`days`): cada `plan` tem `id`, `name`, `status`, `total_exercises`, `completed_exercises`, `is_periodized?`, `goal?`, `periodization?`, e:
- `plan.days: [{ id, day_label, focus, order_index, exercises: [{ id (plan_exercise_id), exercise_id, order_index, sets, reps (string), rest_seconds, load_kg?, technique?, notes?, previous_load: {load_kg,reps,date}|null, exercise: { id, name, muscle_group, equipment, gif_url } }] }]`
- planos legados: `plan.exercises` (sem `days`). Tratar ambos: helper `planExercises(plan)` (Task 1).

**`workouts/sessions` POST** → `{ session: { id, exercises_total, ... } }`. **`workouts/complete`** → `{ ok, session: { duration_minutes, exercises_completed, ... } }`.

**Convenções (F1/F2):** `SafeAreaView` de `react-native-safe-area-context`; todo `Pressable` com `accessibilityRole="button"` + `accessibilityLabel` casando o texto visível + `hitSlop`; sem hex hardcoded (tokens `colors.*`); `Icon` names válidos: `arrow, arrowLeft, close, play, pause, check, plus, flame, timer, dumbbell` (ver `mitra-ui/src/components/Icon/Icon.tsx` — confirmar antes de usar nome fora desta lista). `_layout.tsx` registra telas empilhadas com `<Stack.Screen name="..." options={{ headerShown: false }} />`.

**Design tokens de cor** (paleta MITRA, do `design-ref`): fundo claro `colors.paper`; telas escuras (Live) `colors.ink`; destaque `colors.yellow`; texto `colors.ink`/`colors.white`/`colors.ink70`/`colors.ink50`/`colors.ink30`/`colors.ink10`; erro `colors.error`; sucesso `colors.success`.

---

## Task 1: helper de domínio de treino + teste

**Files:**
- Create: `mitra-app/src/lib/workout.ts`
- Test: `mitra-app/src/__tests__/workout.test.ts`

- [ ] **Step 1: Escrever o teste (falha primeiro)**

Create `mitra-app/src/__tests__/workout.test.ts`:

```ts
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
    // 1 exercício: 4 séries, descanso 60s → (4*45s execução + 3*60s descanso)/60 ≈ 6 min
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
```

- [ ] **Step 2: Rodar — deve falhar**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx jest src/__tests__/workout.test.ts`
Expected: FAIL `Cannot find module '../lib/workout'`.

- [ ] **Step 3: Implementar a lib**

Create `mitra-app/src/lib/workout.ts`:

```ts
// ============================================================================
// MITRA App — Domínio de treino: normalização do plano + helpers de UI
// ============================================================================

export interface PlanExercise {
  id: string; // plan_exercise_id
  exercise_id: string;
  order_index: number;
  sets: number;
  reps: string; // "10" | "8-12" | "até falha"
  rest_seconds: number;
  load_kg?: number | null;
  technique?: string | null;
  notes?: string | null;
  previous_load?: { load_kg: number; reps: number; date: string } | null;
  exercise: {
    id: string;
    name: string;
    muscle_group: string;
    gif_url: string | null;
    equipment?: string | null;
  };
}

export interface WorkoutPlanShape {
  id: string;
  name: string;
  status?: string;
  goal?: string | null;
  periodization?: string | null;
  total_exercises?: number;
  days?: { id: string; day_label?: string; focus?: string; order_index?: number; exercises: PlanExercise[] }[];
  exercises?: PlanExercise[]; // legado
}

/** Lista achatada dos exercícios do plano (periodizado: 1º dia; legado: plan.exercises). */
export function planExercises(plan: WorkoutPlanShape | null | undefined): PlanExercise[] {
  if (!plan) return [];
  if (plan.days && plan.days.length > 0) {
    const ordered = [...plan.days].sort(
      (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0),
    );
    return ordered.flatMap((d) =>
      [...(d.exercises || [])].sort((a, b) => a.order_index - b.order_index),
    );
  }
  return [...(plan.exercises || [])].sort((a, b) => a.order_index - b.order_index);
}

/** Estimativa grosseira: ~45s por série + descanso entre séries. */
export function estimateMinutes(exs: PlanExercise[]): number {
  let seconds = 0;
  for (const e of exs) {
    const sets = Math.max(1, e.sets || 1);
    seconds += sets * 45 + Math.max(0, sets - 1) * (e.rest_seconds || 60);
  }
  return Math.round(seconds / 60);
}

export function formatLoad(kg: number | null | undefined): string {
  return kg && kg > 0 ? `${kg} kg` : "—";
}

/** Primeiro inteiro de "8-12"/"10"; "até falha" → 0. */
export function parseRepsTarget(reps: string): number {
  const m = String(reps).match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

export type Difficulty = "fácil" | "ideal" | "difícil";

/** Rótulos do design (#12) → enum do hook. */
export function uiToDifficulty(label: "Pesado" | "No ponto" | "Fácil"): Difficulty {
  if (label === "Pesado") return "difícil";
  if (label === "Fácil") return "fácil";
  return "ideal";
}
```

- [ ] **Step 4: Rodar — deve passar**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx jest src/__tests__/workout.test.ts`
Expected: PASS (5 testes). Se o jest não resolver o módulo por mock de supabase, note que esta lib NÃO importa supabase/api (pura) — não deve precisar de mock.

- [ ] **Step 5: Typecheck + Commit**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit` → 0.
```bash
cd C:/Users/erick/MITRA && git add mitra-app/src/lib/workout.ts mitra-app/src/__tests__/workout.test.ts && git commit -m "feat(app): lib de domínio de treino (planExercises, estimateMinutes, etc.)"
```

---

## Task 2: WorkoutDetail (design #26) — `app/workout/[planId].tsx`

**Files:**
- Create: `mitra-app/app/workout/[planId].tsx`
- Modify: `mitra-app/app/_layout.tsx` (registrar rota)

Design (`design-ref/7.png`, tela 26): topo escuro com badge "FICHA A · CÓPIA", título grande "8 exercícios. ~55 min.", subtítulo "Montada por {coach} · {data}", 3 chips de stat (VOLUME / INTENSIDADE / FOCO), lista numerada de exercícios (01.. nome, `sets × reps · carga`, ícone play), link "Pedir ajuste", botão fixo inferior "INICIAR TREINO →".

- [ ] **Step 1: Implementar a tela**

Create `mitra-app/app/workout/[planId].tsx`:

```tsx
// ============================================================================
// MITRA App — Tela: Detalhe da Ficha (design-ref #26)
// ============================================================================
import { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, Button, colors, spacing } from "@mitra/ui";
import { useWorkout } from "@/hooks/useWorkout";
import { planExercises, estimateMinutes, formatLoad, type WorkoutPlanShape } from "@/lib/workout";

export default function WorkoutDetailScreen() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  const { plans, loading, startWorkout } = useWorkout();

  const plan = useMemo(
    () => (plans as unknown as WorkoutPlanShape[]).find((p) => p.id === planId) || null,
    [plans, planId],
  );
  const exercises = useMemo(() => planExercises(plan), [plan]);
  const minutes = useMemo(() => estimateMinutes(exercises), [exercises]);

  const onStart = async () => {
    if (!plan) return;
    const dayId = plan.days && plan.days.length > 0 ? plan.days[0].id : undefined;
    const sessionId = await startWorkout(plan.id, dayId);
    if (sessionId) {
      router.push({
        pathname: "/workout/live",
        params: { sessionId, planId: plan.id },
      });
    }
  };

  if (loading && !plan) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
      </SafeAreaView>
    );
  }
  if (!plan) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
            <Icon name="arrowLeft" size={24} color={colors.ink} />
          </Pressable>
        </View>
        <View style={styles.center}>
          <Typography variant="body" color={colors.ink50} align="center">
            Ficha não encontrada.
          </Typography>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero escuro */}
        <View style={styles.hero}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar" style={styles.heroBack}>
            <Icon name="close" size={22} color={colors.white} />
          </Pressable>
          <View style={styles.tag}>
            <Typography variant="label" color={colors.ink}>{plan.name?.toUpperCase()}</Typography>
          </View>
          <Typography variant="h1" color={colors.white} style={styles.heroTitle}>
            {exercises.length} exercícios.{"\n"}~{minutes} min.
          </Typography>
          <View style={styles.statRow}>
            <View style={styles.statCell}>
              <Typography variant="label" color={colors.ink30}>FOCO</Typography>
              <Typography variant="body" color={colors.white}>{plan.goal || plan.periodization || "Geral"}</Typography>
            </View>
            <View style={styles.statCell}>
              <Typography variant="label" color={colors.ink30}>EXERCÍCIOS</Typography>
              <Typography variant="body" color={colors.white}>{exercises.length}</Typography>
            </View>
            <View style={styles.statCell}>
              <Typography variant="label" color={colors.ink30}>DESCANSO</Typography>
              <Typography variant="body" color={colors.white}>
                {exercises[0]?.rest_seconds ? `${exercises[0].rest_seconds}s` : "—"}
              </Typography>
            </View>
          </View>
        </View>

        {/* Lista */}
        <View style={styles.listHeaderRow}>
          <Typography variant="label" color={colors.ink50}>EXERCÍCIOS</Typography>
          <Pressable
            onPress={() => router.push("/chat/coach")}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Pedir ajuste ao coach"
          >
            <Typography variant="bodySmall" color={colors.ink} style={styles.underline}>Pedir ajuste</Typography>
          </Pressable>
        </View>

        {exercises.map((e, i) => (
          <View key={e.id} style={styles.exRow}>
            <Typography variant="label" color={colors.ink30} style={styles.exNum}>
              {String(i + 1).padStart(2, "0")}
            </Typography>
            <View style={styles.exInfo}>
              <Typography variant="body" color={colors.ink}>{e.exercise.name}</Typography>
              <Typography variant="bodySmall" color={colors.ink50}>
                {e.sets} × {e.reps} · {formatLoad(e.load_kg ?? e.previous_load?.load_kg ?? null)}
              </Typography>
            </View>
            <Icon name="play" size={18} color={colors.ink30} />
          </View>
        ))}
        <View style={{ height: spacing["2xl"] }} />
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="INICIAR TREINO"
          onPress={onStart}
          variant="secondary"
          fullWidth
          rightIcon={<Icon name="arrow" size={18} color={colors.white} />}
          accessibilityLabel="Iniciar treino"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  scroll: { paddingBottom: spacing.xl },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  hero: { backgroundColor: colors.ink, padding: spacing.lg, paddingTop: spacing.xl },
  heroBack: { alignSelf: "flex-start", marginBottom: spacing.md },
  tag: { alignSelf: "flex-start", backgroundColor: colors.yellow, paddingHorizontal: spacing.sm, paddingVertical: 2, marginBottom: spacing.md },
  heroTitle: { fontSize: 34, lineHeight: 38 },
  statRow: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.xl },
  statCell: { gap: 2 },
  listHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: spacing.lg },
  underline: { textDecorationLine: "underline", fontWeight: "700" },
  exRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.ink10 },
  exNum: { width: 24 },
  exInfo: { flex: 1, gap: 2 },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.ink10 },
});
```

- [ ] **Step 2: Registrar a rota**

Modify `mitra-app/app/_layout.tsx` — dentro do `<Stack>`, junto às telas empilhadas (ex.: ao lado de `chat/[kind]`), adicionar:
```tsx
        <Stack.Screen name="workout/[planId]" options={{ headerShown: false }} />
```

- [ ] **Step 3: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit` → 0.
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1`
Expected: "Exported", sem erro de módulo.

- [ ] **Step 4: Commit**

```bash
cd C:/Users/erick/MITRA && git add "mitra-app/app/workout/[planId].tsx" mitra-app/app/_layout.tsx && git commit -m "feat(app): tela WorkoutDetail (design #26)"
```

---

## Task 3: WorkoutLive (design #11) — `app/workout/live.tsx`

**Files:**
- Create: `mitra-app/app/workout/live.tsx`
- Modify: `mitra-app/app/_layout.tsx` (registrar rota)

Design (`design-ref/2.png`, tela 11): tela escura. Topo: `×` fechar, "3 / 8 · COSTAS" centro, ícone música (decorativo). Barra de progresso por exercício. "EXERCÍCIO 03" + nome grande "Puxada frontal". Linha "Séries 4×10 · Carga 45 kg · Descanso 60s". Área de vídeo (gif `exercise.gif_url` ou placeholder). Grid de séries (01..N: reps × kg, série atual destacada amarelo). Botão "« " (voltar série) + "CONCLUIR SÉRIE ✓".

- [ ] **Step 1: Implementar a tela**

Create `mitra-app/app/workout/live.tsx`:

```tsx
// ============================================================================
// MITRA App — Tela: Treino em Execução (design-ref #11)
// ============================================================================
import { useMemo, useState, useEffect, useRef } from "react";
import { View, StyleSheet, Pressable, ScrollView, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Typography, Icon, Button, colors, spacing } from "@mitra/ui";
import { useWorkout } from "@/hooks/useWorkout";
import { planExercises, parseRepsTarget, type WorkoutPlanShape, type PlanExercise } from "@/lib/workout";

interface SetEntry { reps: number; kg: number; done: boolean }

export default function WorkoutLiveScreen() {
  const { sessionId, planId } = useLocalSearchParams<{ sessionId: string; planId: string }>();
  const { plans, logSet, finishWorkout } = useWorkout();

  const plan = useMemo(
    () => (plans as unknown as WorkoutPlanShape[]).find((p) => p.id === planId) || null,
    [plans, planId],
  );
  const exercises = useMemo<PlanExercise[]>(() => planExercises(plan), [plan]);

  const [exIdx, setExIdx] = useState(0);
  // sets[exerciseIndex] = SetEntry[]
  const [sets, setSets] = useState<Record<number, SetEntry[]>>({});
  const [restLeft, setRestLeft] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const current = exercises[exIdx];

  // Inicializa as séries do exercício atual ao entrar nele
  useEffect(() => {
    if (!current) return;
    setSets((prev) => {
      if (prev[exIdx]) return prev;
      const target = parseRepsTarget(current.reps) || 0;
      const baseKg = current.load_kg ?? current.previous_load?.load_kg ?? 0;
      const arr: SetEntry[] = Array.from({ length: Math.max(1, current.sets || 1) }, () => ({
        reps: target,
        kg: baseKg,
        done: false,
      }));
      return { ...prev, [exIdx]: arr };
    });
  }, [exIdx, current]);

  // Timer de descanso
  useEffect(() => {
    if (restLeft <= 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => setRestLeft((s) => Math.max(0, s - 1)), 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [restLeft]);

  if (!current) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.center}>
          <Typography variant="body" color={colors.ink30} align="center">
            Sem exercícios nesta ficha.
          </Typography>
          <View style={{ height: spacing.lg }} />
          <Button title="VOLTAR" onPress={() => router.back()} variant="ghost" />
        </View>
      </SafeAreaView>
    );
  }

  const exSets = sets[exIdx] || [];
  const nextUndone = exSets.findIndex((s) => !s.done);
  const activeSet = nextUndone === -1 ? exSets.length - 1 : nextUndone;

  const patchSet = (i: number, patch: Partial<SetEntry>) =>
    setSets((prev) => ({
      ...prev,
      [exIdx]: (prev[exIdx] || []).map((s, idx) => (idx === i ? { ...s, ...patch } : s)),
    }));

  const concludeSet = async () => {
    const i = activeSet;
    const s = exSets[i];
    if (!s || s.done) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    patchSet(i, { done: true });
    await logSet(
      String(sessionId),
      current.exercise_id,
      i + 1,
      s.reps,
      s.kg,
      "ideal",
    );
    const allDone = exSets.every((x, idx) => (idx === i ? true : x.done));
    if (allDone) {
      if (exIdx < exercises.length - 1) {
        setExIdx((n) => n + 1);
        setRestLeft(0);
      } else {
        const total = exercises.length;
        await finishWorkout(String(sessionId), total);
        router.replace({
          pathname: "/workout/complete",
          params: { sessionId: String(sessionId), planName: plan?.name ?? "", total: String(total) },
        });
      }
    } else {
      setRestLeft(current.rest_seconds || 60);
    }
  };

  const goPrevExercise = () => {
    if (exIdx > 0) {
      setExIdx((n) => n - 1);
      setRestLeft(0);
    }
  };

  const focusLabel = (plan?.days?.[0]?.focus || current.exercise.muscle_group || "").toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      {/* Topo */}
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Sair do treino">
          <Icon name="close" size={22} color={colors.white} />
        </Pressable>
        <Typography variant="label" color={colors.ink30}>
          {exIdx + 1} / {exercises.length} · {focusLabel}
        </Typography>
        <View style={{ width: 22 }} />
      </View>

      {/* Progresso */}
      <View style={styles.progressRow}>
        {exercises.map((_, i) => (
          <View
            key={i}
            style={[styles.progressSeg, { backgroundColor: i <= exIdx ? colors.yellow : colors.ink70 }]}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Typography variant="label" color={colors.ink30}>
          EXERCÍCIO {String(exIdx + 1).padStart(2, "0")}
        </Typography>
        <Typography variant="h1" color={colors.white} style={styles.exTitle}>
          {current.exercise.name}
        </Typography>
        <Typography variant="bodySmall" color={colors.ink30} style={styles.meta}>
          Séries {current.sets}×{parseRepsTarget(current.reps) || current.reps} · Carga{" "}
          {current.load_kg ?? current.previous_load?.load_kg ?? "—"} kg · Descanso {current.rest_seconds || 60}s
        </Typography>

        {/* Vídeo/gif ou placeholder */}
        <View style={styles.media}>
          {current.exercise.gif_url ? (
            <Image source={{ uri: current.exercise.gif_url }} style={styles.mediaImg} contentFit="cover" />
          ) : (
            <View style={styles.mediaPlaceholder}>
              <Icon name="dumbbell" size={40} color={colors.ink30} />
              <Typography variant="label" color={colors.ink30}>SEM VÍDEO</Typography>
            </View>
          )}
          {restLeft > 0 && (
            <View style={styles.restOverlay}>
              <Typography variant="label" color={colors.ink}>DESCANSO</Typography>
              <Typography variant="h1" color={colors.ink}>{restLeft}s</Typography>
              <Pressable onPress={() => setRestLeft(0)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Pular descanso">
                <Typography variant="bodySmall" color={colors.ink} style={styles.underline}>Pular</Typography>
              </Pressable>
            </View>
          )}
        </View>

        {/* Grid de séries */}
        <Typography variant="label" color={colors.ink30} style={styles.seriesLabel}>SÉRIES</Typography>
        <View style={styles.grid}>
          {exSets.map((s, i) => {
            const active = i === activeSet && !s.done;
            return (
              <View
                key={i}
                style={[
                  styles.cell,
                  s.done && styles.cellDone,
                  active && styles.cellActive,
                ]}
              >
                <Typography variant="label" color={active ? colors.ink : colors.ink30}>
                  {String(i + 1).padStart(2, "0")}
                </Typography>
                <TextInput
                  value={String(s.reps)}
                  onChangeText={(t) => patchSet(i, { reps: parseInt(t || "0", 10) || 0 })}
                  keyboardType="number-pad"
                  editable={!s.done}
                  style={[styles.cellInput, { color: active ? colors.ink : colors.white }]}
                  accessibilityLabel={`Repetições série ${i + 1}`}
                />
                <View style={styles.kgRow}>
                  <TextInput
                    value={String(s.kg)}
                    onChangeText={(t) => patchSet(i, { kg: parseInt(t || "0", 10) || 0 })}
                    keyboardType="number-pad"
                    editable={!s.done}
                    style={[styles.cellKg, { color: active ? colors.ink : colors.ink30 }]}
                    accessibilityLabel={`Carga série ${i + 1}`}
                  />
                  <Typography variant="label" color={active ? colors.ink : colors.ink30}>kg</Typography>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Ações */}
      <View style={styles.actions}>
        <Pressable
          onPress={goPrevExercise}
          disabled={exIdx === 0}
          style={[styles.prevBtn, exIdx === 0 && { opacity: 0.4 }]}
          accessibilityRole="button"
          accessibilityLabel="Exercício anterior"
          hitSlop={8}
        >
          <Icon name="arrowLeft" size={20} color={colors.white} />
        </Pressable>
        <Button
          title="CONCLUIR SÉRIE"
          onPress={concludeSet}
          variant="primary"
          fullWidth
          rightIcon={<Icon name="check" size={18} color={colors.ink} />}
          accessibilityLabel="Concluir série"
          style={styles.concludeBtn}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  progressRow: { flexDirection: "row", gap: 4, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  progressSeg: { flex: 1, height: 4 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  exTitle: { fontSize: 38, lineHeight: 40, marginTop: spacing.xs },
  meta: { marginTop: spacing.sm },
  media: { height: 200, backgroundColor: colors.ink70, marginTop: spacing.lg, overflow: "hidden", justifyContent: "center" },
  mediaImg: { width: "100%", height: "100%" },
  mediaPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  restOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.yellow, alignItems: "center", justifyContent: "center", gap: spacing.xs },
  seriesLabel: { marginTop: spacing.xl, marginBottom: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  cell: { width: 72, padding: spacing.sm, backgroundColor: colors.ink70, alignItems: "center", gap: 4 },
  cellDone: { backgroundColor: colors.ink70, opacity: 0.5 },
  cellActive: { backgroundColor: colors.yellow },
  cellInput: { fontSize: 18, fontWeight: "700", padding: 0, textAlign: "center", minWidth: 36 },
  kgRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  cellKg: { fontSize: 13, padding: 0, textAlign: "center", minWidth: 24 },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.lg },
  prevBtn: { width: 52, height: 52, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink70 },
  concludeBtn: { flex: 1 },
  underline: { textDecorationLine: "underline" },
});
```

- [ ] **Step 2: Registrar a rota**

Modify `mitra-app/app/_layout.tsx` — adicionar dentro do `<Stack>`:
```tsx
        <Stack.Screen name="workout/live" options={{ headerShown: false, gestureEnabled: false }} />
```

- [ ] **Step 3: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit` → 0.
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1`
Expected: "Exported".

- [ ] **Step 4: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-app/app/workout/live.tsx mitra-app/app/_layout.tsx && git commit -m "feat(app): tela WorkoutLive — execução série a série (design #11)"
```

---

## Task 4: WorkoutComplete (design #12) — `app/workout/complete.tsx`

**Files:**
- Create: `mitra-app/app/workout/complete.tsx`
- Modify: `mitra-app/app/_layout.tsx` (registrar como modal)

Design (`design-ref/2.png`, tela 12): tela clara. Topo `×` + share (decorativo). Badge "TREINO FINALIZADO". Título grande "Foi.\nSuado.". Subtítulo "{ficha} · {min} min". 4 cards de stat (Duração / Exercícios / Volume / Kcal). Card escuro "{coach} pergunta: Como foi o treino hoje?" com 3 botões Pesado / No ponto / Fácil. Botão amarelo inferior "VER PROGRESSO →".

- [ ] **Step 1: Implementar a tela**

Create `mitra-app/app/workout/complete.tsx`:

```tsx
// ============================================================================
// MITRA App — Tela: Treino Finalizado (design-ref #12)
// ============================================================================
import { useEffect, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, Button, colors, spacing } from "@mitra/ui";
import { api } from "@/lib/api";
import { uiToDifficulty } from "@/lib/workout";

interface SessionStat { duration_minutes?: number; exercises_completed?: number; exercises_total?: number }

const DIFF_LABELS = ["Pesado", "No ponto", "Fácil"] as const;

export default function WorkoutCompleteScreen() {
  const { sessionId, planName, total } = useLocalSearchParams<{
    sessionId: string; planName: string; total: string;
  }>();
  const [stat, setStat] = useState<SessionStat | null>(null);
  const [picked, setPicked] = useState<(typeof DIFF_LABELS)[number] | null>(null);

  // Busca o detalhe da sessão recém-finalizada (já existe no histórico /sessions)
  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await api<{ sessions: any[] }>("workouts/sessions");
      if (!active) return;
      const s = (data?.sessions || []).find((x) => x.id === sessionId);
      if (s) setStat({
        duration_minutes: s.duration_minutes,
        exercises_completed: s.exercises_completed,
        exercises_total: s.exercises_total,
      });
    })();
    return () => { active = false; };
  }, [sessionId]);

  const onDifficulty = async (label: (typeof DIFF_LABELS)[number]) => {
    setPicked(label);
    // feedback geral da sessão via /workouts/complete (overall_difficulty)
    await api("workouts/complete", {
      method: "POST",
      body: { session_id: sessionId, overall_difficulty: uiToDifficulty(label) },
    });
  };

  const mins = stat?.duration_minutes ?? null;
  const done = stat?.exercises_completed ?? null;
  const tot = stat?.exercises_total ?? (total ? parseInt(total, 10) : null);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.top}>
        <Pressable onPress={() => router.replace("/(tabs)")} hitSlop={8} accessibilityRole="button" accessibilityLabel="Fechar">
          <Icon name="close" size={22} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.badge}>
          <Typography variant="label" color={colors.ink}>TREINO FINALIZADO</Typography>
        </View>
        <Typography variant="h1" color={colors.ink} style={styles.title}>Foi.{"\n"}Suado.</Typography>
        <Typography variant="body" color={colors.ink50} style={styles.sub}>
          {planName || "Treino"}{mins != null ? ` · ${mins} min` : ""}
        </Typography>

        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Typography variant="h2" color={colors.ink}>{mins != null ? `${mins}min` : "—"}</Typography>
            <Typography variant="label" color={colors.ink50}>DURAÇÃO</Typography>
          </View>
          <View style={styles.statCard}>
            <Typography variant="h2" color={colors.ink}>
              {done != null && tot != null ? `${done}/${tot}` : tot != null ? `${tot}` : "—"}
            </Typography>
            <Typography variant="label" color={colors.ink50}>EXERCÍCIOS</Typography>
          </View>
        </View>

        {/* Card de dificuldade */}
        <View style={styles.coachCard}>
          <Typography variant="body" color={colors.white} style={styles.coachQ}>
            Como foi o treino hoje?
          </Typography>
          <View style={styles.diffRow}>
            {DIFF_LABELS.map((d) => (
              <Pressable
                key={d}
                onPress={() => onDifficulty(d)}
                style={[styles.diffBtn, picked === d && styles.diffBtnActive]}
                accessibilityRole="button"
                accessibilityLabel={d}
                accessibilityState={{ selected: picked === d }}
                hitSlop={6}
              >
                <Typography variant="bodySmall" color={picked === d ? colors.ink : colors.white}>{d}</Typography>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="VER PROGRESSO"
          onPress={() => router.replace("/evolution")}
          variant="primary"
          fullWidth
          rightIcon={<Icon name="arrow" size={18} color={colors.ink} />}
          accessibilityLabel="Ver progresso"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  top: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  badge: { alignSelf: "flex-start", backgroundColor: colors.yellow, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  title: { fontSize: 44, lineHeight: 46, marginTop: spacing.md },
  sub: { marginTop: spacing.sm },
  statGrid: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xl },
  statCard: { flex: 1, backgroundColor: colors.ink10, padding: spacing.lg, gap: spacing.xs },
  coachCard: { backgroundColor: colors.ink, padding: spacing.lg, marginTop: spacing.xl, gap: spacing.md },
  coachQ: { fontWeight: "700" },
  diffRow: { flexDirection: "row", gap: spacing.sm },
  diffBtn: { flex: 1, borderWidth: 1, borderColor: colors.ink70, paddingVertical: spacing.sm, alignItems: "center" },
  diffBtnActive: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.ink10 },
});
```

- [ ] **Step 2: Registrar como modal**

Modify `mitra-app/app/_layout.tsx` — adicionar dentro do `<Stack>` (padrão dos modais existentes, ex.: `checkin-success`):
```tsx
        <Stack.Screen name="workout/complete" options={{ headerShown: false, presentation: "modal", animation: "slide_from_bottom", gestureEnabled: false }} />
```

- [ ] **Step 3: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit` → 0.
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1`
Expected: "Exported".

- [ ] **Step 4: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-app/app/workout/complete.tsx mitra-app/app/_layout.tsx && git commit -m "feat(app): tela WorkoutComplete (design #12)"
```

---

## Task 5: Catálogo de fichas (design #10) — re-skin + slim de `(tabs)/workout.tsx`

**Files:**
- Modify (rewrite): `mitra-app/app/(tabs)/workout.tsx` (atual 1159 linhas → catálogo fino)

Design (`design-ref/1.png`, tela 10): fundo claro. Eyebrow "SUA FICHA · PLANO A". Título "Treinos". Abas "Minha ficha / Explorar / Salvos". Chips de filtro "Todos / Força / Cardio / Mobilidade". Lista de fichas: a do dia em card escuro destacado (badge "HOJE", ícone dumbbell amarelo, nome, "8 exercícios · 55 min", `→`); demais em cards claros. Tab bar inferior já existe (layout de tabs). A lógica de execução de treino que existia aqui foi para `app/workout/live.tsx` (Task 3) — esta tela só lista e navega.

- [ ] **Step 1: Reescrever a tela como catálogo fino**

Substituir TODO o conteúdo de `mitra-app/app/(tabs)/workout.tsx` por:

```tsx
// ============================================================================
// MITRA App — Tela: Treinos (catálogo de fichas) — design-ref #10
// ============================================================================
// Lista as fichas do aluno e navega ao detalhe. Execução de treino vive em
// app/workout/live.tsx (não mais embutida aqui).
import { useMemo, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useWorkout } from "@/hooks/useWorkout";
import { planExercises, estimateMinutes, type WorkoutPlanShape } from "@/lib/workout";

type Tab = "ficha" | "explorar" | "salvos";

export default function WorkoutsScreen() {
  const { plans, loading, refresh } = useWorkout();
  const [tab, setTab] = useState<Tab>("ficha");
  const [refreshing, setRefreshing] = useState(false);

  const list = plans as unknown as WorkoutPlanShape[];

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const cards = useMemo(
    () =>
      list.map((p, i) => {
        const exs = planExercises(p);
        return {
          id: p.id,
          name: p.name,
          count: exs.length,
          minutes: estimateMinutes(exs),
          isToday: i === 0, // 1ª ficha = treino do dia (sem campo de agenda no backend)
        };
      }),
    [list],
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.headerWrap}>
        <Typography variant="label" color={colors.ink50} style={styles.eyebrow}>
          SUA FICHA · {list[0]?.name?.toUpperCase() || "—"}
        </Typography>
        <Typography variant="h1" color={colors.ink} style={styles.title}>Treinos</Typography>

        <View style={styles.tabs}>
          {(["ficha", "explorar", "salvos"] as Tab[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => (t === "explorar" ? router.push("/exercises") : setTab(t))}
              accessibilityRole="button"
              accessibilityLabel={t === "ficha" ? "Minha ficha" : t === "explorar" ? "Explorar" : "Salvos"}
              hitSlop={6}
              style={styles.tabBtn}
            >
              <Typography
                variant="body"
                color={tab === t ? colors.ink : colors.ink50}
                style={tab === t ? styles.tabActive : undefined}
              >
                {t === "ficha" ? "Minha ficha" : t === "explorar" ? "Explorar" : "Salvos"}
              </Typography>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
        showsVerticalScrollIndicator={false}
      >
        {loading && cards.length === 0 ? (
          <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
        ) : tab === "salvos" ? (
          <View style={styles.center}>
            <Typography variant="body" color={colors.ink50} align="center">
              Você ainda não salvou fichas.
            </Typography>
          </View>
        ) : cards.length === 0 ? (
          <View style={styles.center}>
            <Icon name="dumbbell" size={40} color={colors.ink30} />
            <Typography variant="body" color={colors.ink50} align="center" style={{ marginTop: spacing.md }}>
              Sua coach está montando sua ficha. Deve chegar em breve.
            </Typography>
          </View>
        ) : (
          cards.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => router.push({ pathname: "/workout/[planId]", params: { planId: c.id } })}
              style={[styles.card, c.isToday && styles.cardToday]}
              accessibilityRole="button"
              accessibilityLabel={`Abrir ficha ${c.name}`}
            >
              <View style={[styles.cardIcon, c.isToday && styles.cardIconToday]}>
                <Icon name="dumbbell" size={20} color={c.isToday ? colors.ink : colors.ink50} />
              </View>
              <View style={styles.cardInfo}>
                {c.isToday && (
                  <View style={styles.todayBadge}>
                    <Typography variant="label" color={colors.ink}>HOJE</Typography>
                  </View>
                )}
                <Typography variant="body" color={c.isToday ? colors.white : colors.ink} style={styles.cardName}>
                  {c.name}
                </Typography>
                <Typography variant="bodySmall" color={c.isToday ? colors.ink30 : colors.ink50}>
                  {c.count} exercícios · {c.minutes} min
                </Typography>
              </View>
              <Icon name="arrow" size={18} color={c.isToday ? colors.white : colors.ink30} />
            </Pressable>
          ))
        )}
        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  headerWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  eyebrow: { textTransform: "uppercase", letterSpacing: 2 },
  title: { fontSize: 38, lineHeight: 40, marginTop: spacing.xs },
  tabs: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.lg },
  tabBtn: { paddingVertical: spacing.xs },
  tabActive: { fontWeight: "700" },
  scroll: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 240 },
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.white, padding: spacing.md, borderWidth: 1, borderColor: colors.ink10 },
  cardToday: { backgroundColor: colors.ink, borderColor: colors.ink },
  cardIcon: { width: 44, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink10 },
  cardIconToday: { backgroundColor: colors.yellow },
  cardInfo: { flex: 1, gap: 2 },
  todayBadge: { alignSelf: "flex-start", backgroundColor: colors.yellow, paddingHorizontal: 6, paddingVertical: 1, marginBottom: 2 },
  cardName: { fontWeight: "700" },
});
```

- [ ] **Step 2: Garantir que nada mais importa os símbolos antigos**

Run: `cd C:/Users/erick/MITRA && grep -rn "from \"@/app/(tabs)/workout\"\|tabs)/workout\"" mitra-app/src mitra-app/app 2>/dev/null | grep -v "_layout"`
Expected: nenhum resultado (a tela não é importada por outros módulos; é uma rota de aba). Se aparecer algo, ajustar o import para a nova API (a tela não exporta mais helpers — eles vivem em `@/lib/workout`).

- [ ] **Step 3: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit` → 0. (Resolver erros de imports órfãos que sobraram do arquivo antigo — devem ter sumido por completo na reescrita.)
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1`
Expected: "Exported".

- [ ] **Step 4: Commit**

```bash
cd C:/Users/erick/MITRA && git add "mitra-app/app/(tabs)/workout.tsx" && git commit -m "feat(app): catálogo de fichas (#10) — slim de workout.tsx; live movido p/ tela própria"
```

---

## Task 6: Regressão + verificação E2E (sem deploy — frontend puro)

**Files:** —

- [ ] **Step 1: Regressão do monorepo**

Run: `cd C:/Users/erick/MITRA && npm run typecheck 2>&1 | tail -6`
Expected: 4/4 workspaces passam.
Run: `cd C:/Users/erick/MITRA && npm run test 2>&1 | grep -E "Tests:|Suites:|PASS|FAIL" | tail -12`
Expected: tudo verde, incluindo o novo `workout.test.ts` (5 testes). Se algum teste de tela existente quebrar por o `(tabs)/workout.tsx` não exportar mais helpers, ajustar o teste para importar de `@/lib/workout` (não remover asserção de comportamento).

- [ ] **Step 2: Bundle final**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1`
Expected: "Exported", sem erro de módulo/asset.

- [ ] **Step 3: Checklist E2E manual (Expo Go — não precisa deploy; backend de treino já no ar)**

Registrar resultado no commit/PR:
1. Aba Treinar → catálogo lista fichas; 1ª = card escuro "HOJE".
2. Tap numa ficha → WorkoutDetail (#26): hero, stats, lista de exercícios, "Pedir ajuste" abre chat coach.
3. "INICIAR TREINO" → cria sessão (`workouts/sessions`) → WorkoutLive (#11).
4. Live: grid de séries, editar reps/kg, "CONCLUIR SÉRIE" marca série + dispara descanso; avança exercício; ao fim → WorkoutComplete.
5. Complete (#12): stats da sessão, escolher "No ponto" grava `overall_difficulty`; "VER PROGRESSO" → /evolution; `×` → tabs.
6. "Explorar" na aba navega para `/exercises` (tela da AA1b — pode estar ausente até AA1b; aceitável: rota 404 amigável do expo-router OU adiar o wiring de Explorar para AA1b — ver nota).

> Nota de dependência: o botão "Explorar" aponta para `/exercises` (ExerciseLib, entregue na AA1b). Até a AA1b existir, manter o `onPress` como está É aceitável (expo-router mostra tela "Unmatched Route"); se preferir evitar isso no intervalo, trocar o `onPress` de "explorar" por um `Alert.alert("Explorar", "Em breve")` provisório — decisão registrada na execução, não bloqueia a AA1a.

- [ ] **Step 4: Commit (se houve ajuste de teste)**

```bash
cd C:/Users/erick/MITRA && git add -A -- mitra-app && git commit -m "test(aa1a): alinhar testes ao split do catálogo de treino" || echo "nada a commitar"
```

---

## Self-Review (autor do plano)

- **Cobertura da spec (parte AA1a):** #10 catálogo → Task 5; #26 WorkoutDetail → Task 2; #11 WorkoutLive → Task 3; #12 WorkoutComplete → Task 4; helper/normalização do plano (days vs legado) → Task 1; regressão/E2E → Task 6. Telas #75/#27/#78/#57 e a fatia de backend (migration `video_url`, `workouts/exercises`, `sessions?id`) ficam para a **AA1b** (documentado). `workouts/evolution` já aceita `?exercise_id` (descoberto na exploração — AA1b não precisará alterar evolution).
- **Sem placeholders:** código completo em cada step; comandos com saída esperada; a única decisão deixada à execução (wiring de "Explorar" antes da AA1b) tem default explícito e não bloqueia.
- **Consistência de tipos:** `PlanExercise`/`WorkoutPlanShape`/`planExercises`/`estimateMinutes`/`formatLoad`/`parseRepsTarget`/`uiToDifficulty` definidos na Task 1 e usados idênticos nas Tasks 2–5; `useWorkout()` consumido conforme o contrato real (`startWorkout(planId,planDayId?)→sessionId`, `logSet(...,"ideal")`, `finishWorkout(sessionId,total)`); rotas `/workout/[planId]`, `/workout/live`, `/workout/complete` registradas (Tasks 2/3/4) e navegadas com o mesmo nome (Tasks 2/3/5); `difficulty` sempre do union `"fácil"|"ideal"|"difícil"`.

---

## Execution Handoff

Plano salvo em `docs/superpowers/plans/2026-05-18-aa1a-treino-loop.md`. AA1b (backend slice + ExerciseLib/Session/History/PRDetail) será planejada após a AA1a.
