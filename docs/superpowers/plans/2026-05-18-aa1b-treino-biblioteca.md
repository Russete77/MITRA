# AA1b — Biblioteca / Histórico / PR de Treino Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar a segunda metade do domínio Treino — catálogo de exercícios com busca, histórico de carga por exercício, detalhe de PR e sessão executada (read-only) — fiel ao `design-ref`, ligado a dados reais.

**Architecture:** Fatia fina de backend sobre `workouts.ts` (1 migration aditiva + 1 nova action `exercises` + extensão de `sessions`/`prs` por query param; `evolution` já aceita `exercise_id`), deploy do `app-api` via CLI+PAT. Frontend: 2 componentes de gráfico SVG em `@mitra/ui`, 4 hooks no padrão `useOfflineQuery`/`api`, 4 telas novas em `app/exercises/*`, `app/workout/session/*`, `app/pr/*`, e o wiring do botão "Explorar" do catálogo de fichas (hoje stub).

**Tech Stack:** Supabase Postgres migration + Deno/TS Edge Function (`app-api`); Expo RN + expo-router; `@mitra/ui` (Typography/Icon/Button/colors/spacing); `react-native-svg@15.12.1` (já dep do app); `expo-image` (gif); Jest.

**Spec:** `docs/superpowers/specs/2026-05-18-aa1-treino-design.md` (telas #27 ExerciseLib, #75 WorkoutSession, #78 ExerciseHistory, #57 PRDetail).
**Fonte visual:** `design-ref/` — tela 27 (`7.png`), 75 (`17.png`), 78 (`18.png`), 57 (`13.png`); estados vazio/erro #41 (`10.png`).
**Branch:** `feat/aa1b-treino` (base `feat/aa1-treino`).

---

## Contratos existentes (ler antes de começar)

**Router `app-api`** (`mitra-backend/supabase/functions/app-api/index.ts`): path `/app-api/{resource}/{action}`; `resource="workouts"` → `handleWorkouts(ctx)`; `action = parts[1]`; query string via `url.searchParams`. `ctx = { supabase, userId, url, method, req, action }`. `jsonResponse(data: object, status = 200)` de `../../_shared/mod.ts`. `DEFAULT_HISTORY_LIMIT = 50`.

**`handleWorkouts`** (`mitra-backend/supabase/functions/app-api/routes/workouts.ts`) — sequência de `if (action === "..." && method === "...")`, terminando em `return jsonResponse({ error: "Not found" }, 404);` (linha final). Já existem: `plans` GET, `sessions` GET (lista, linhas 167-178) / POST, `log-set` POST, `exercise-feedback` POST, `complete` POST, `evolution` GET (linha 323 — **já lê `url.searchParams.get("exercise_id")` e filtra**), `prs` GET (linha 371 — **NÃO escopa por exercício**).

**Schema real:**
- `exercises`: `id, name, muscle_group, equipment, video_url (já existe, migration 00001), thumbnail_url, instructions, difficulty, created_at, gif_url, secondary_muscles, movement_pattern, exercise_type, is_compound, name_en, slug (UNIQUE), tags, gif_status, updated_at` (00004). **Falta só `video_duration_seconds`.**
- `workout_session_sets`: `id, session_id, exercise_id, set_number, reps, weight_kg, duration_seconds, rest_seconds, notes, created_at` (+ `difficulty` adicionada por migration posterior — usar `select("*")`).
- `exercise_load_history`: `id, user_id, exercise_id, session_id, plan_day_id, set_number, reps_completed, load_kg, difficulty, is_pr, performed_at`.
- `workout_sessions`: tem `id, user_id, started_at, completed_at, duration_minutes, exercises_completed, exercises_total, rating, overall_difficulty, notes, plan_id, plan_day_id, template_id`.

**Frontend hook pattern** (`mitra-app/src/hooks/useWorkout.ts`): `api` de `@/lib/api` — `api<T>(path, { method?, body?, params? }) → Promise<{ data: T|null, error: string|null }>`. `useOfflineQuery<T>(queryKey: unknown[], fetcher: () => Promise<{data,error}>, options) → { data, isLoading, error, refetch, isOffline }` de `@/hooks/useOfflineQuery`. `useAuth()` de `@/hooks/useAuth` dá `{ user }`. Padrão: `enabled: !!user, staleTime: 1000*60*5, gcTime: 1000*60*60*24`.

**`@mitra/ui`** (`mitra-ui/src/index.ts`): `Typography, Icon, Button, colors, spacing, Skeleton` etc. `IconName` válidos incluem: `search, filter, dumbbell, arrowLeft, close, play, trophy, chart, activity, arrow, check, flame, timer`. Cores: `paper, ink, ink70, ink50, ink30, ink10, yellow, white, error, success`. Spacing: `xs:4, sm:8, md:12, lg:16, xl:24, "2xl":32, "3xl":48`. **Não há componente de gráfico.** mitra-ui tem mock jest de `react-native-svg` em `mitra-ui/src/__mocks__/react-native-svg.js`; testes de componente usam `react-test-renderer` (ver `mitra-ui/src/__tests__/Button.test.tsx`).

**`@/lib/workout`** (`mitra-app/src/lib/workout.ts`) já exporta: `planExercises, estimateMinutes, formatLoad, parseRepsTarget, uiToDifficulty`, tipos `PlanExercise, WorkoutPlanShape, Difficulty`. **Vamos estender este arquivo** (mesmo domínio).

**Convenções (F1/F2/AA1a):** `SafeAreaView` de `react-native-safe-area-context`; todo `Pressable` com `accessibilityRole="button"` + `accessibilityLabel`; `hitSlop`; sem hex hardcoded (tokens `colors.*`); sem i18n (PT); rotas empilhadas registradas em `mitra-app/app/_layout.tsx` dentro do `<Stack>` com `<Stack.Screen name="..." options={{ headerShown: false }} />`.

**Deploy** (memória `project_supabase_deploy_blocked`): `cd C:/Users/erick/MITRA/mitra-backend` então `SUPABASE_ACCESS_TOKEN=<PAT fresco> npx --yes supabase@latest functions deploy app-api --project-ref lxczdosbjfxyxgzvyida --import-map ./import_map.json`. Precisa de PAT fresco do usuário (revogar após). Este deploy também leva o fix de idempotência do `complete` que ficou pendente da AA1a.

---

## Task 0: Branch + helpers puros (`@/lib/workout`)

**Files:**
- Modify: `mitra-app/src/lib/workout.ts` (append — não alterar o que existe)
- Test: `mitra-app/src/__tests__/exerciseLib.test.ts` (novo)

- [ ] **Step 1: Criar a branch**

```bash
cd C:/Users/erick/MITRA && git checkout feat/aa1-treino && git checkout -b feat/aa1b-treino && git rev-parse --abbrev-ref HEAD
```
Expected: `feat/aa1b-treino`.

- [ ] **Step 2: Escrever o teste (falha primeiro)**

Create `mitra-app/src/__tests__/exerciseLib.test.ts`:

```ts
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
```

- [ ] **Step 3: Rodar — deve falhar**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx jest src/__tests__/exerciseLib.test.ts`
Expected: FAIL — `formatDuration`/`prDelta`/`buildCatalogParams` not exported.

- [ ] **Step 4: Implementar (append em `mitra-app/src/lib/workout.ts`)**

Append ao final de `mitra-app/src/lib/workout.ts` (NÃO remover/alterar o conteúdo AA1a existente):

```ts

// ============================================================================
// AA1b — Biblioteca de exercícios / histórico / PR
// ============================================================================

/** Segundos → "M:SS". Vazio quando ausente/0 (UI esconde a label). */
export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Delta de PR (atual − anterior). null se faltar qualquer um dos dois. */
export function prDelta(
  current: number | null | undefined,
  previous: number | null | undefined,
): number | null {
  if (current == null || previous == null) return null;
  return current - previous;
}

export interface CatalogInput {
  q: string;
  muscle: string;
  limit: number;
  offset: number;
}

/** Monta os params do GET workouts/exercises (omite vazios; 'Todos' = sem filtro; limit 1..50). */
export function buildCatalogParams(
  input: CatalogInput,
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  const q = (input.q || "").trim();
  if (q) params.q = q;
  const muscle = (input.muscle || "").trim();
  if (muscle && muscle.toLowerCase() !== "todos") params.muscle_group = muscle;
  params.limit = Math.min(50, Math.max(1, Math.floor(input.limit || 30)));
  params.offset = Math.max(0, Math.floor(input.offset || 0));
  return params;
}
```

- [ ] **Step 5: Rodar — deve passar**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx jest src/__tests__/exerciseLib.test.ts`
Expected: PASS (3 testes).

- [ ] **Step 6: Typecheck + commit**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit 2>&1 | grep -v "router.d.ts" | grep "error TS" || echo "OK (sem erros fora do router.d.ts gerado)"`
Expected: `OK` (o artefato gerado gitignored `router.d.ts` pode ter erros de parse — ignorar; qualquer `error TS` fora dele = corrigir).

```bash
cd C:/Users/erick/MITRA && git add mitra-app/src/lib/workout.ts mitra-app/src/__tests__/exerciseLib.test.ts && git commit -m "feat(app): helpers AA1b (formatDuration, prDelta, buildCatalogParams)"
```

---

## Task 1: Migration 00016 — `exercises.video_duration_seconds`

**Files:**
- Create: `mitra-backend/supabase/migrations/00016_exercises_video.sql`

- [ ] **Step 1: Escrever a migration**

Create `mitra-backend/supabase/migrations/00016_exercises_video.sql`:

```sql
-- ============================================================================
-- MITRA - Migration 016: Duração do vídeo de demonstração dos exercícios
-- ============================================================================
-- `video_url` já existe desde 00001. Adiciona apenas a duração (segundos)
-- para a UI formatar "M:SS". Idempotente (IF NOT EXISTS).
-- ============================================================================

ALTER TABLE exercises
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS video_duration_seconds INTEGER;

COMMENT ON COLUMN exercises.video_duration_seconds IS
  'Duração do vídeo de demonstração em segundos (UI formata M:SS). NULL = sem vídeo.';
```

- [ ] **Step 2: Conferir numeração e sintaxe**

Run: `cd C:/Users/erick/MITRA && ls mitra-backend/supabase/migrations/ | sort | tail -3`
Expected: `00015_messaging.sql` é o anterior; `00016_exercises_video.sql` é o novo (maior número). Nenhum outro `00016*`.

- [ ] **Step 3: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-backend/supabase/migrations/00016_exercises_video.sql && git commit -m "feat(db): migration 016 — exercises.video_duration_seconds"
```

---

## Task 2: Backend — action `exercises` + `sessions?id` + `prs?exercise_id` + `evolution.session_id`

**Files:**
- Modify: `mitra-backend/supabase/functions/app-api/routes/workouts.ts`

- [ ] **Step 1: Adicionar a action `exercises` (catálogo)**

Em `workouts.ts`, **imediatamente antes** da linha final `return jsonResponse({ error: "Not found" }, 404);` (atual ~linha 393), inserir:

```ts
  // ── GET /workouts/exercises → catálogo público (autenticado) ───────────
  if (action === "exercises" && method === "GET") {
    const q = (url.searchParams.get("q") || "").trim();
    const mg = (url.searchParams.get("muscle_group") || "").trim();
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "30", 10)));
    const offset = Math.max(0, parseInt(url.searchParams.get("offset") || "0", 10));

    let query = supabase
      .from("exercises")
      .select(
        "id, name, slug, muscle_group, gif_url, video_url, video_duration_seconds",
        { count: "exact" },
      )
      .order("name", { ascending: true })
      .range(offset, offset + limit - 1);

    if (q) query = query.ilike("name", `%${q}%`);
    if (mg && mg.toLowerCase() !== "todos") query = query.eq("muscle_group", mg);

    const { data, count } = await query;
    return jsonResponse({ exercises: data || [], total: count || 0 });
  }
```

- [ ] **Step 2: Estender `sessions` GET com `?id` (sessão única)**

Em `workouts.ts`, localizar o bloco `// GET: history` (atual ~linha 166-178):

```ts
    // GET: history
    const { data } = await supabase
      .from("workout_sessions")
      .select(`
        *,
        template:workout_templates(name, category),
        plan_day:workout_plan_days(day_label, focus)
      `)
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(DEFAULT_HISTORY_LIMIT);

    return jsonResponse({ sessions: data });
  }
```

Substituir por (acrescenta o ramo `?id` ANTES da lista; lista inalterada):

```ts
    // GET single: ?id=<uuid> → sessão do próprio usuário com séries
    const sessionId = url.searchParams.get("id");
    if (sessionId) {
      const { data: one } = await supabase
        .from("workout_sessions")
        .select(`
          *,
          template:workout_templates(name, category),
          plan_day:workout_plan_days(day_label, focus)
        `)
        .eq("id", sessionId)
        .eq("user_id", userId)
        .single();

      if (!one) {
        return jsonResponse({ error: "Session not found" }, 404);
      }

      const { data: sets } = await supabase
        .from("workout_session_sets")
        .select("*, exercise:exercises(id, name, muscle_group, gif_url)")
        .eq("session_id", sessionId)
        .order("set_number", { ascending: true });

      return jsonResponse({ session: { ...one, sets: sets || [] } });
    }

    // GET: history (lista)
    const { data } = await supabase
      .from("workout_sessions")
      .select(`
        *,
        template:workout_templates(name, category),
        plan_day:workout_plan_days(day_label, focus)
      `)
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(DEFAULT_HISTORY_LIMIT);

    return jsonResponse({ sessions: data });
  }
```

- [ ] **Step 3: Enriquecer `evolution` com `session_id` (aditivo, sem quebrar contrato)**

Em `workouts.ts`, no bloco `evolution`, localizar o select de `loadQuery` (atual ~linha 332):

```ts
      .select("exercise_id, load_kg, reps_completed, is_pr, performed_at, exercises(name, muscle_group)")
```

Substituir por (adiciona `session_id`):

```ts
      .select("exercise_id, load_kg, reps_completed, is_pr, performed_at, session_id, exercises(name, muscle_group)")
```

(O resto do handler `evolution` permanece idêntico — `exercise_id` já é lido e filtrado.)

- [ ] **Step 4: Estender `prs` GET com `?exercise_id` (detalhe de PR)**

Em `workouts.ts`, localizar o início do bloco `prs` (atual ~linha 371):

```ts
  // ── GET /workouts/prs → personal records ───────────────────────────────
  if (action === "prs" && method === "GET") {
    const { data: prs } = await supabase
```

Inserir, **logo após** o `if (action === "prs" && method === "GET") {` e ANTES do `const { data: prs }` existente:

```ts
    // Detalhe de PR de UM exercício: ?exercise_id=<uuid>
    const prExerciseId = url.searchParams.get("exercise_id");
    if (prExerciseId) {
      const { data: recs } = await supabase
        .from("exercise_load_history")
        .select("load_kg, reps_completed, performed_at, is_pr, exercises(id, name, muscle_group)")
        .eq("user_id", userId)
        .eq("exercise_id", prExerciseId)
        .order("performed_at", { ascending: false });

      const all = recs || [];
      const prRecs = all.filter((r: any) => r.is_pr);
      const current = prRecs[0]?.load_kg ?? null;
      const previous = prRecs[1]?.load_kg ?? null;
      const exercise = (all[0] as any)?.exercises ?? null;
      const since = new Date();
      since.setDate(since.getDate() - 365);
      const progression = [...all]
        .filter((r: any) => new Date(r.performed_at) >= since)
        .sort(
          (a: any, b: any) =>
            new Date(a.performed_at).getTime() - new Date(b.performed_at).getTime(),
        )
        .map((r: any) => ({
          performed_at: r.performed_at,
          load_kg: r.load_kg,
          is_pr: r.is_pr,
        }));

      return jsonResponse({
        exercise_id: prExerciseId,
        exercise,
        current,
        previous,
        delta_kg: current != null && previous != null ? current - previous : null,
        records: prRecs,
        progression,
      });
    }

```

(O `const { data: prs } = await supabase...` e o resto seguem inalterados — comportamento sem param idêntico.)

- [ ] **Step 5: Type-check Deno do handler**

Run: `cd C:/Users/erick/MITRA/mitra-backend && npx --yes supabase@latest --version >/dev/null 2>&1; deno check supabase/functions/app-api/index.ts 2>&1 | tail -5 || echo "deno indisponível — pular (validado no deploy/Task 3)"`
Expected: sem erro de tipo no `workouts.ts`; se `deno` não estiver instalado, o type-check real ocorre no `supabase functions deploy` (Task 3) que rejeita bundle inválido.

- [ ] **Step 6: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-backend/supabase/functions/app-api/routes/workouts.ts && git commit -m "feat(api): workouts/exercises + sessions?id + prs?exercise_id + evolution.session_id"
```

---

## Task 3: Deploy `app-api` (CLI + PAT fresco) + verificação de rota viva

**Files:** — (operacional)

> **Ação do usuário necessária:** PAT fresco do Supabase (gerar em supabase.com/dashboard/account/tokens, revogar após). Este deploy leva também o fix de idempotência do `complete` pendente da AA1a.

- [ ] **Step 1: Aplicar a migration 00016 no projeto remoto**

Usar o MCP Supabase `apply_migration` com `name: "00016_exercises_video"` e o conteúdo SQL da Task 1 (ALTER + COMMENT). Se MCP indisponível, instruir o usuário a rodar via SQL editor / `supabase db push`.
Verificação (MCP `execute_sql`):
```sql
SELECT column_name FROM information_schema.columns
WHERE table_name = 'exercises' AND column_name IN ('video_url','video_duration_seconds')
ORDER BY column_name;
```
Expected: 2 linhas (`video_duration_seconds`, `video_url`).

- [ ] **Step 2: Deploy do `app-api` via CLI (pedir PAT ao usuário)**

```bash
cd C:/Users/erick/MITRA/mitra-backend && SUPABASE_ACCESS_TOKEN=<PAT_FRESCO> npx --yes supabase@latest functions deploy app-api --project-ref lxczdosbjfxyxgzvyida --import-map ./import_map.json 2>&1 | tail -8
```
Expected: `Deployed Functions on project lxczdosbjfxyxgzvyida: app-api`. (CLI faz o type-check do bundle — falha de tipo aborta aqui.)

- [ ] **Step 3: Liveness das rotas (sem JWT → 401 = rota viva, gate antes do handler)**

```bash
P=https://lxczdosbjfxyxgzvyida.supabase.co/functions/v1/app-api
for u in "workouts/exercises" "workouts/sessions?id=00000000-0000-0000-0000-000000000000" "workouts/prs?exercise_id=00000000-0000-0000-0000-000000000000"; do echo -n "$u → "; curl -s -o /dev/null -w "%{http_code}\n" "$P/$u"; done
```
Expected: cada uma `401` (rota existe; auth antes do handler). Registrar no commit/PR.

- [ ] **Step 4: Commit (registro do deploy)**

```bash
cd C:/Users/erick/MITRA && git commit --allow-empty -m "chore(deploy): app-api com AA1b (workouts/exercises|sessions?id|prs?exercise_id) + fix idempotência AA1a — rotas 401 live"
```

> Se o usuário não fornecer PAT agora: marcar Task 3 como **DONE_WITH_CONCERNS**, deixar o backend code-complete + verificado estaticamente, declarar E2E runtime pendente de deploy (conforme `feedback_live_verification`), e seguir para a Task 4 (frontend não bloqueia — usa cache/empty states).

---

## Task 4: Gráficos SVG em `@mitra/ui` (`LineChart`, `BarChart`)

**Files:**
- Create: `mitra-ui/src/components/Chart/LineChart.tsx`
- Create: `mitra-ui/src/components/Chart/BarChart.tsx`
- Create: `mitra-ui/src/components/Chart/index.ts`
- Modify: `mitra-ui/src/index.ts` (export)
- Modify: `mitra-ui/package.json` (peerDependency `react-native-svg`)
- Test: `mitra-ui/src/__tests__/Chart.test.tsx` (novo)

- [ ] **Step 1: Escrever o smoke test (falha primeiro)**

Create `mitra-ui/src/__tests__/Chart.test.tsx`:

```tsx
import React from "react";
import renderer, { act } from "react-test-renderer";
import { LineChart, BarChart } from "../components/Chart";

describe("Chart smoke", () => {
  it("LineChart renderiza com N pontos sem lançar", () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<LineChart data={[1, 5, 3, 8, 2]} />);
    });
    expect(tree!.toJSON()).toBeTruthy();
  });

  it("LineChart com 0/1 ponto não quebra", () => {
    act(() => { renderer.create(<LineChart data={[]} />); });
    act(() => { renderer.create(<LineChart data={[42]} />); });
  });

  it("BarChart renderiza N barras sem lançar", () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<BarChart data={[3, 7, 1, 9]} />);
    });
    expect(tree!.toJSON()).toBeTruthy();
  });

  it("BarChart vazio não quebra", () => {
    act(() => { renderer.create(<BarChart data={[]} />); });
  });
});
```

- [ ] **Step 2: Rodar — deve falhar**

Run: `cd C:/Users/erick/MITRA/mitra-ui && npx jest src/__tests__/Chart.test.tsx`
Expected: FAIL — `Cannot find module '../components/Chart'`.

- [ ] **Step 3: Implementar `LineChart`**

Create `mitra-ui/src/components/Chart/LineChart.tsx`:

```tsx
import React from "react";
import Svg, { Polyline, Circle, Line } from "react-native-svg";
import { colors } from "../../tokens/colors";

export interface LineChartProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  /** índices que recebem destaque (ex.: PRs) */
  markers?: number[];
}

/** Gráfico de linha minimalista. Sem libs externas além de react-native-svg. */
export function LineChart({
  data,
  width = 300,
  height = 120,
  color = colors.ink,
  markers = [],
}: LineChartProps) {
  if (!data || data.length === 0) {
    return <Svg width={width} height={height} />;
  }
  const pad = 8;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const stepX = data.length > 1 ? w / (data.length - 1) : 0;
  const pt = (v: number, i: number) => {
    const x = pad + i * stepX;
    const y = pad + h - ((v - min) / span) * h;
    return { x, y };
  };
  const points = data.map((v, i) => {
    const p = pt(v, i);
    return `${p.x},${p.y}`;
  }).join(" ");

  return (
    <Svg width={width} height={height}>
      <Line x1={pad} y1={pad + h} x2={pad + w} y2={pad + h} stroke={colors.ink10} strokeWidth={1} />
      <Polyline points={points} fill="none" stroke={color} strokeWidth={2} />
      {data.map((v, i) => {
        const p = pt(v, i);
        const hit = markers.includes(i);
        return (
          <Circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={hit ? 5 : 3}
            fill={hit ? colors.yellow : color}
          />
        );
      })}
    </Svg>
  );
}
```

- [ ] **Step 4: Implementar `BarChart`**

Create `mitra-ui/src/components/Chart/BarChart.tsx`:

```tsx
import React from "react";
import Svg, { Rect } from "react-native-svg";
import { colors } from "../../tokens/colors";

export interface BarChartProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
}

/** Gráfico de barras minimalista. */
export function BarChart({
  data,
  width = 300,
  height = 120,
  color = colors.ink,
}: BarChartProps) {
  if (!data || data.length === 0) {
    return <Svg width={width} height={height} />;
  }
  const pad = 8;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const max = Math.max(...data) || 1;
  const gap = 4;
  const barW = Math.max(2, (w - gap * (data.length - 1)) / data.length);

  return (
    <Svg width={width} height={height}>
      {data.map((v, i) => {
        const barH = (v / max) * h;
        const x = pad + i * (barW + gap);
        const y = pad + h - barH;
        return (
          <Rect key={i} x={x} y={y} width={barW} height={barH} fill={color} rx={2} />
        );
      })}
    </Svg>
  );
}
```

- [ ] **Step 5: Barrel + export no index**

Create `mitra-ui/src/components/Chart/index.ts`:

```ts
export { LineChart } from "./LineChart";
export type { LineChartProps } from "./LineChart";
export { BarChart } from "./BarChart";
export type { BarChartProps } from "./BarChart";
```

Modify `mitra-ui/src/index.ts` — adicionar junto aos outros `export ... from "./components/..."` (ex.: perto do `export ... from "./components/Icon"`):

```ts
export { LineChart, BarChart } from "./components/Chart";
export type { LineChartProps, BarChartProps } from "./components/Chart";
```

- [ ] **Step 6: Declarar peer dep `react-native-svg`**

Modify `mitra-ui/package.json` — no objeto `peerDependencies` (criar o objeto se não existir, ao lado de `dependencies`), adicionar:

```json
"react-native-svg": ">=15.0.0"
```

(O app já provê `react-native-svg@15.12.1`; mitra-ui só consome — não adicionar em `dependencies`.)

- [ ] **Step 7: Rodar — deve passar**

Run: `cd C:/Users/erick/MITRA/mitra-ui && npx jest src/__tests__/Chart.test.tsx`
Expected: PASS (4 testes; usa o mock `src/__mocks__/react-native-svg.js` já existente).

- [ ] **Step 8: Typecheck + commit**

Run: `cd C:/Users/erick/MITRA/mitra-ui && npx tsc --noEmit`
Expected: exit 0.

```bash
cd C:/Users/erick/MITRA && git add mitra-ui/src/components/Chart mitra-ui/src/index.ts mitra-ui/package.json mitra-ui/src/__tests__/Chart.test.tsx && git commit -m "feat(ui): LineChart/BarChart SVG + peer react-native-svg"
```

---

## Task 5: ExerciseLib (#27) — hook + tela + wiring "Explorar"

**Files:**
- Create: `mitra-app/src/hooks/useExerciseCatalog.ts`
- Create: `mitra-app/app/exercises/index.tsx`
- Modify: `mitra-app/app/_layout.tsx` (registrar rota)

Design (`design-ref/7.png`, tela 27): fundo claro; header "Biblioteca" + busca; chips de `muscle_group` (Todos/Peito/Costas/...); lista: thumb (gif) + duração (M:SS) + nome + grupo; tap → ExerciseHistory.

- [ ] **Step 1: Implementar o hook**

Create `mitra-app/src/hooks/useExerciseCatalog.ts`:

```ts
import { useMemo } from "react";
import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { buildCatalogParams } from "@/lib/workout";

export interface CatalogExercise {
  id: string;
  name: string;
  slug: string | null;
  muscle_group: string;
  gif_url: string | null;
  video_url: string | null;
  video_duration_seconds: number | null;
}

export function useExerciseCatalog(q: string, muscle: string) {
  const { user } = useAuth();
  const params = useMemo(
    () => buildCatalogParams({ q, muscle, limit: 50, offset: 0 }),
    [q, muscle],
  );

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    exercises: CatalogExercise[];
    total: number;
  }>(
    ["exercise-catalog", user?.id, params.q ?? "", params.muscle_group ?? ""],
    async () =>
      api<{ exercises: CatalogExercise[]; total: number }>("workouts/exercises", { params }),
    { enabled: !!user, staleTime: 1000 * 60 * 10, gcTime: 1000 * 60 * 60 },
  );

  return {
    exercises: data?.exercises ?? [],
    total: data?.total ?? 0,
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
  };
}
```

- [ ] **Step 2: Implementar a tela**

Create `mitra-app/app/exercises/index.tsx`:

```tsx
// ============================================================================
// MITRA App — Tela: Biblioteca de exercícios (design-ref #27)
// ============================================================================
import { useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useExerciseCatalog } from "@/hooks/useExerciseCatalog";
import { formatDuration } from "@/lib/workout";

const MUSCLES = ["Todos", "Peito", "Costas", "Ombros", "Bíceps", "Tríceps", "Quadríceps", "Posterior", "Glúteo", "Abdômen", "Cardio"];

export default function ExerciseLibScreen() {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("Todos");
  const { exercises, total, loading, error, isOffline } = useExerciseCatalog(q, muscle);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar" style={styles.back}>
          <Icon name="arrowLeft" size={24} color={colors.ink} />
        </Pressable>
        <Typography variant="h1" color={colors.ink} style={styles.title}>Biblioteca</Typography>
        <View style={styles.searchBox}>
          <Icon name="search" size={18} color={colors.ink50} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Buscar exercício"
            placeholderTextColor={colors.ink30}
            style={styles.searchInput}
            accessibilityLabel="Buscar exercício"
            returnKeyType="search"
          />
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {MUSCLES.map((m) => (
          <Pressable
            key={m}
            onPress={() => setMuscle(m)}
            style={[styles.chip, muscle === m && styles.chipActive]}
            accessibilityRole="button"
            accessibilityLabel={`Filtrar ${m}`}
            accessibilityState={{ selected: muscle === m }}
            hitSlop={4}
          >
            <Typography variant="bodySmall" color={muscle === m ? colors.ink : colors.ink50}>{m}</Typography>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {loading && exercises.length === 0 ? (
          <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
        ) : error ? (
          <View style={styles.center}>
            <Typography variant="body" color={colors.ink50} align="center">
              {isOffline ? "Sem conexão. Mostrando o que tem em cache." : "Não foi possível carregar a biblioteca."}
            </Typography>
          </View>
        ) : exercises.length === 0 ? (
          <View style={styles.center}>
            <Icon name="search" size={36} color={colors.ink30} />
            <Typography variant="body" color={colors.ink50} align="center" style={{ marginTop: spacing.md }}>
              Nenhum exercício encontrado.
            </Typography>
          </View>
        ) : (
          exercises.map((e) => {
            const dur = formatDuration(e.video_duration_seconds);
            return (
              <Pressable
                key={e.id}
                onPress={() => router.push({ pathname: "/exercises/[id]", params: { id: e.id } })}
                style={styles.row}
                accessibilityRole="button"
                accessibilityLabel={`Histórico de ${e.name}`}
              >
                <View style={styles.thumb}>
                  {e.gif_url ? (
                    <Image source={{ uri: e.gif_url }} style={styles.thumbImg} contentFit="cover" />
                  ) : (
                    <Icon name="dumbbell" size={22} color={colors.ink30} />
                  )}
                </View>
                <View style={styles.rowInfo}>
                  <Typography variant="body" color={colors.ink}>{e.name}</Typography>
                  <Typography variant="bodySmall" color={colors.ink50}>
                    {e.muscle_group}{dur ? ` · ${dur}` : ""}
                  </Typography>
                </View>
                <Icon name="arrow" size={18} color={colors.ink30} />
              </Pressable>
            );
          })
        )}
        {!loading && exercises.length > 0 && (
          <Typography variant="label" color={colors.ink30} align="center" style={{ marginTop: spacing.lg }}>
            {exercises.length} de {total}
          </Typography>
        )}
        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  back: { alignSelf: "flex-start" },
  title: { fontSize: 32, lineHeight: 34 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ink10, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  searchInput: { flex: 1, color: colors.ink, padding: 0 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  chip: { borderWidth: 1, borderColor: colors.ink10, paddingHorizontal: spacing.md, paddingVertical: 6 },
  chipActive: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  list: { paddingHorizontal: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 240 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.white, padding: spacing.sm, borderWidth: 1, borderColor: colors.ink10 },
  thumb: { width: 52, height: 52, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink10, overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
  rowInfo: { flex: 1, gap: 2 },
});
```

- [ ] **Step 3: Registrar a rota**

Modify `mitra-app/app/_layout.tsx` — dentro do `<Stack>`, junto às telas empilhadas:
```tsx
        <Stack.Screen name="exercises/index" options={{ headerShown: false }} />
```

- [ ] **Step 4: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit 2>&1 | grep -v "router.d.ts" | grep "error TS" || echo "OK"`
Expected: `OK`. (Após esta task `app/exercises/index.tsx` existe → o stub `/exercises` da AA1a deixa de ser erro tipado quando o `router.d.ts` regenera.)
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1b 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1b`
Expected: `Exported`.

- [ ] **Step 5: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-app/src/hooks/useExerciseCatalog.ts mitra-app/app/exercises/index.tsx mitra-app/app/_layout.tsx && git commit -m "feat(app): ExerciseLib #27 + useExerciseCatalog + rota (wire Explorar)"
```

---

## Task 6: ExerciseHistory (#78) — hook + tela

**Files:**
- Create: `mitra-app/src/hooks/useExerciseHistory.ts`
- Create: `mitra-app/app/exercises/[id].tsx`
- Modify: `mitra-app/app/_layout.tsx` (registrar rota)

Design (`design-ref/18.png`, tela 78): recorde atual no topo; gráfico de linha da carga; "ÚLTIMAS SESSÕES · N" com séries; badge "NOVO PR".

- [ ] **Step 1: Implementar o hook**

Create `mitra-app/src/hooks/useExerciseHistory.ts`:

```ts
import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";

export interface LoadPoint {
  exercise_id: string;
  load_kg: number | null;
  reps_completed: number | null;
  is_pr: boolean;
  performed_at: string;
  session_id: string | null;
  exercises?: { name: string; muscle_group: string } | null;
}

export function useExerciseHistory(exerciseId: string) {
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    load_progression: LoadPoint[];
  }>(
    ["exercise-history", user?.id, exerciseId],
    async () =>
      api<{ load_progression: LoadPoint[] }>("workouts/evolution", {
        params: { exercise_id: exerciseId, days: 365 },
      }),
    { enabled: !!user && !!exerciseId, staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 60 },
  );

  const points = data?.load_progression ?? [];
  return {
    points,
    name: points[0]?.exercises?.name ?? "Exercício",
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
  };
}
```

- [ ] **Step 2: Implementar a tela**

Create `mitra-app/app/exercises/[id].tsx`:

```tsx
// ============================================================================
// MITRA App — Tela: Histórico de carga de 1 exercício (design-ref #78)
// ============================================================================
import { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, LineChart, colors, spacing } from "@mitra/ui";
import { useExerciseHistory } from "@/hooks/useExerciseHistory";
import { formatLoad } from "@/lib/workout";

export default function ExerciseHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { points, name, loading, error, isOffline } = useExerciseHistory(String(id));

  const chartData = useMemo(
    () => points.map((p) => p.load_kg ?? 0),
    [points],
  );
  const markers = useMemo(
    () => points.map((p, i) => (p.is_pr ? i : -1)).filter((i) => i >= 0),
    [points],
  );
  const record = useMemo(
    () => points.reduce((m, p) => Math.max(m, p.load_kg ?? 0), 0),
    [points],
  );
  // Agrupa por sessão (mais recente primeiro)
  const sessions = useMemo(() => {
    const map = new Map<string, typeof points>();
    for (const p of points) {
      const k = p.session_id || p.performed_at;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(p);
    }
    return Array.from(map.entries())
      .map(([sid, ps]) => ({ sid, ps, when: ps[0].performed_at, pr: ps.some((x) => x.is_pr) }))
      .sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime());
  }, [points]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
          <Icon name="arrowLeft" size={24} color={colors.ink} />
        </Pressable>
      </View>
      {loading && points.length === 0 ? (
        <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Typography variant="label" color={colors.ink50}>HISTÓRICO DE CARGA</Typography>
          <Typography variant="h1" color={colors.ink} style={styles.title}>{name}</Typography>

          {points.length === 0 ? (
            <View style={styles.center}>
              <Icon name="chart" size={36} color={colors.ink30} />
              <Typography variant="body" color={colors.ink50} align="center" style={{ marginTop: spacing.md }}>
                {error ? (isOffline ? "Sem conexão." : "Não foi possível carregar.") : "Você ainda não treinou este exercício."}
              </Typography>
            </View>
          ) : (
            <>
              <View style={styles.recordCard}>
                <Typography variant="label" color={colors.ink50}>RECORDE</Typography>
                <Typography variant="h1" color={colors.ink}>{formatLoad(record)}</Typography>
              </View>

              <View style={styles.chartWrap}>
                <LineChart data={chartData} width={300} height={120} markers={markers} />
              </View>

              <Typography variant="label" color={colors.ink50} style={styles.sectionLabel}>
                ÚLTIMAS SESSÕES · {sessions.length}
              </Typography>
              {sessions.map((s) => (
                <Pressable
                  key={s.sid}
                  disabled={!s.ps[0].session_id}
                  onPress={() =>
                    s.ps[0].session_id &&
                    router.push({ pathname: "/workout/session/[id]", params: { id: s.ps[0].session_id } })
                  }
                  style={styles.sessionRow}
                  accessibilityRole="button"
                  accessibilityLabel={`Sessão de ${new Date(s.when).toLocaleDateString("pt-BR")}`}
                >
                  <View style={styles.sessionInfo}>
                    <View style={styles.sessionTop}>
                      <Typography variant="body" color={colors.ink}>
                        {new Date(s.when).toLocaleDateString("pt-BR")}
                      </Typography>
                      {s.pr && (
                        <View style={styles.prBadge}>
                          <Typography variant="label" color={colors.ink}>NOVO PR</Typography>
                        </View>
                      )}
                    </View>
                    <Typography variant="bodySmall" color={colors.ink50}>
                      {s.ps.map((p) => `${p.reps_completed ?? "—"}×${formatLoad(p.load_kg)}`).join("  ·  ")}
                    </Typography>
                  </View>
                  {s.ps[0].session_id && <Icon name="arrow" size={16} color={colors.ink30} />}
                </Pressable>
              ))}
            </>
          )}
          <View style={{ height: spacing.xl }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, flexGrow: 1 },
  title: { fontSize: 32, lineHeight: 34, marginTop: spacing.xs },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 220 },
  recordCard: { backgroundColor: colors.ink10, padding: spacing.lg, marginTop: spacing.lg, gap: spacing.xs },
  chartWrap: { marginTop: spacing.lg, alignItems: "center" },
  sectionLabel: { marginTop: spacing.xl, marginBottom: spacing.sm },
  sessionRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.ink10 },
  sessionInfo: { flex: 1, gap: 4 },
  sessionTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  prBadge: { backgroundColor: colors.yellow, paddingHorizontal: 6, paddingVertical: 1 },
});
```

- [ ] **Step 3: Registrar a rota**

Modify `mitra-app/app/_layout.tsx` — adicionar dentro do `<Stack>`:
```tsx
        <Stack.Screen name="exercises/[id]" options={{ headerShown: false }} />
```

- [ ] **Step 4: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit 2>&1 | grep -v "router.d.ts" | grep "error TS" || echo "OK"`
Expected: `OK`.
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1b 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1b`
Expected: `Exported`.

- [ ] **Step 5: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-app/src/hooks/useExerciseHistory.ts "mitra-app/app/exercises/[id].tsx" mitra-app/app/_layout.tsx && git commit -m "feat(app): ExerciseHistory #78 + useExerciseHistory + rota"
```

---

## Task 7: WorkoutSession read-only (#75) — hook + tela

**Files:**
- Create: `mitra-app/src/hooks/useWorkoutSession.ts`
- Create: `mitra-app/app/workout/session/[id].tsx`
- Modify: `mitra-app/app/_layout.tsx` (registrar rota)

Design (`design-ref/17.png`, tela 75): header ficha/data/min; stats; exercícios com grid de séries feitas + badge de dificuldade.

- [ ] **Step 1: Implementar o hook**

Create `mitra-app/src/hooks/useWorkoutSession.ts`:

```ts
import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";

export interface SessionSet {
  id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  difficulty?: string | null;
  exercise?: { id: string; name: string; muscle_group: string; gif_url: string | null } | null;
}

export interface SessionDetail {
  id: string;
  started_at: string;
  completed_at: string | null;
  duration_minutes: number | null;
  exercises_completed: number | null;
  exercises_total: number | null;
  overall_difficulty: string | null;
  template?: { name: string; category: string } | null;
  plan_day?: { day_label: string; focus: string } | null;
  sets: SessionSet[];
}

export function useWorkoutSession(sessionId: string) {
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    session: SessionDetail;
  }>(
    ["workout-session", user?.id, sessionId],
    async () =>
      api<{ session: SessionDetail }>("workouts/sessions", { params: { id: sessionId } }),
    { enabled: !!user && !!sessionId, staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 60 },
  );

  return {
    session: data?.session ?? null,
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
  };
}
```

- [ ] **Step 2: Implementar a tela**

Create `mitra-app/app/workout/session/[id].tsx`:

```tsx
// ============================================================================
// MITRA App — Tela: Sessão de treino executada (read-only) — design-ref #75
// ============================================================================
import { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useWorkoutSession, type SessionSet } from "@/hooks/useWorkoutSession";
import { formatLoad } from "@/lib/workout";

const DIFF_PT: Record<string, string> = { fácil: "Fácil", ideal: "No ponto", difícil: "Pesado" };

export default function WorkoutSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading, error, isOffline } = useWorkoutSession(String(id));

  const groups = useMemo(() => {
    if (!session) return [];
    const map = new Map<string, SessionSet[]>();
    for (const s of session.sets || []) {
      const k = s.exercise_id;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(s);
    }
    return Array.from(map.values()).map((sets) => ({
      name: sets[0].exercise?.name ?? "Exercício",
      diff: sets.find((x) => x.difficulty)?.difficulty ?? null,
      sets: [...sets].sort((a, b) => a.set_number - b.set_number),
    }));
  }, [session]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
          <Icon name="arrowLeft" size={24} color={colors.ink} />
        </Pressable>
      </View>
      {loading && !session ? (
        <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
      ) : !session ? (
        <View style={styles.center}>
          <Typography variant="body" color={colors.ink50} align="center">
            {error ? (isOffline ? "Sem conexão." : "Sessão não encontrada.") : "Sessão não encontrada."}
          </Typography>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Typography variant="label" color={colors.ink50}>SESSÃO</Typography>
          <Typography variant="h1" color={colors.ink} style={styles.title}>
            {session.plan_day?.day_label || session.template?.name || "Treino"}
          </Typography>
          <Typography variant="body" color={colors.ink50} style={styles.sub}>
            {new Date(session.started_at).toLocaleDateString("pt-BR")}
            {session.duration_minutes != null ? ` · ${session.duration_minutes} min` : ""}
          </Typography>

          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <Typography variant="h2" color={colors.ink}>
                {session.exercises_completed != null && session.exercises_total != null
                  ? `${session.exercises_completed}/${session.exercises_total}`
                  : groups.length || "—"}
              </Typography>
              <Typography variant="label" color={colors.ink50}>EXERCÍCIOS</Typography>
            </View>
            <View style={styles.statCard}>
              <Typography variant="h2" color={colors.ink}>
                {session.duration_minutes != null ? `${session.duration_minutes}min` : "—"}
              </Typography>
              <Typography variant="label" color={colors.ink50}>DURAÇÃO</Typography>
            </View>
          </View>

          {groups.length === 0 ? (
            <View style={styles.center}>
              <Typography variant="body" color={colors.ink50} align="center">
                Nenhuma série registrada nesta sessão.
              </Typography>
            </View>
          ) : (
            groups.map((g, gi) => (
              <View key={gi} style={styles.exBlock}>
                <View style={styles.exHead}>
                  <Typography variant="body" color={colors.ink} style={styles.exName}>{g.name}</Typography>
                  {g.diff && (
                    <View style={styles.diffBadge}>
                      <Typography variant="label" color={colors.ink}>{DIFF_PT[g.diff] || g.diff}</Typography>
                    </View>
                  )}
                </View>
                <View style={styles.grid}>
                  {g.sets.map((s) => (
                    <View key={s.id} style={styles.cell}>
                      <Typography variant="label" color={colors.ink30}>{String(s.set_number).padStart(2, "0")}</Typography>
                      <Typography variant="body" color={colors.ink}>{s.reps ?? "—"}</Typography>
                      <Typography variant="label" color={colors.ink50}>{formatLoad(s.weight_kg)}</Typography>
                    </View>
                  ))}
                </View>
              </View>
            ))
          )}
          <View style={{ height: spacing.xl }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, flexGrow: 1 },
  title: { fontSize: 32, lineHeight: 34, marginTop: spacing.xs },
  sub: { marginTop: spacing.xs },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 220 },
  statGrid: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xl },
  statCard: { flex: 1, backgroundColor: colors.ink10, padding: spacing.lg, gap: spacing.xs },
  exBlock: { marginTop: spacing.xl, gap: spacing.sm },
  exHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  exName: { fontWeight: "700" },
  diffBadge: { backgroundColor: colors.yellow, paddingHorizontal: 6, paddingVertical: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  cell: { width: 64, padding: spacing.sm, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ink10, alignItems: "center", gap: 2 },
});
```

- [ ] **Step 3: Registrar a rota**

Modify `mitra-app/app/_layout.tsx` — adicionar dentro do `<Stack>`:
```tsx
        <Stack.Screen name="workout/session/[id]" options={{ headerShown: false }} />
```

- [ ] **Step 4: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit 2>&1 | grep -v "router.d.ts" | grep "error TS" || echo "OK"`
Expected: `OK`.
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1b 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1b`
Expected: `Exported`.

- [ ] **Step 5: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-app/src/hooks/useWorkoutSession.ts "mitra-app/app/workout/session/[id].tsx" mitra-app/app/_layout.tsx && git commit -m "feat(app): WorkoutSession read-only #75 + useWorkoutSession + rota"
```

---

## Task 8: PRDetail (#57) — hook + tela

**Files:**
- Create: `mitra-app/src/hooks/usePrDetail.ts`
- Create: `mitra-app/app/pr/[exerciseId].tsx`
- Modify: `mitra-app/app/_layout.tsx` (registrar rota)

Design (`design-ref/13.png`, tela 57): valor do PR; evolução 12m (gráfico); PR atual/anterior/delta. Comentário do coach só se existir — nosso retorno não traz esse campo, então **ocultar** (sem fabricar).

- [ ] **Step 1: Implementar o hook**

Create `mitra-app/src/hooks/usePrDetail.ts`:

```ts
import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";

export interface PrProgressionPoint {
  performed_at: string;
  load_kg: number | null;
  is_pr: boolean;
}

export interface PrDetail {
  exercise_id: string;
  exercise: { id: string; name: string; muscle_group: string } | null;
  current: number | null;
  previous: number | null;
  delta_kg: number | null;
  records: { load_kg: number | null; reps_completed: number | null; performed_at: string }[];
  progression: PrProgressionPoint[];
}

export function usePrDetail(exerciseId: string) {
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<PrDetail>(
    ["pr-detail", user?.id, exerciseId],
    async () =>
      api<PrDetail>("workouts/prs", { params: { exercise_id: exerciseId } }),
    { enabled: !!user && !!exerciseId, staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 60 },
  );

  return {
    pr: data ?? null,
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
  };
}
```

- [ ] **Step 2: Implementar a tela**

Create `mitra-app/app/pr/[exerciseId].tsx`:

```tsx
// ============================================================================
// MITRA App — Tela: Detalhe de PR (design-ref #57)
// ============================================================================
import { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, LineChart, colors, spacing } from "@mitra/ui";
import { usePrDetail } from "@/hooks/usePrDetail";
import { formatLoad, prDelta } from "@/lib/workout";

export default function PrDetailScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const { pr, loading, error, isOffline } = usePrDetail(String(exerciseId));

  const chartData = useMemo(
    () => (pr?.progression ?? []).map((p) => p.load_kg ?? 0),
    [pr],
  );
  const markers = useMemo(
    () => (pr?.progression ?? []).map((p, i) => (p.is_pr ? i : -1)).filter((i) => i >= 0),
    [pr],
  );
  const delta = pr ? prDelta(pr.current, pr.previous) : null;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
          <Icon name="arrowLeft" size={24} color={colors.white} />
        </Pressable>
      </View>
      {loading && !pr ? (
        <View style={styles.center}><ActivityIndicator color={colors.white} /></View>
      ) : !pr || pr.current == null ? (
        <View style={styles.center}>
          <Icon name="trophy" size={36} color={colors.ink30} />
          <Typography variant="body" color={colors.ink30} align="center" style={{ marginTop: spacing.md }}>
            {error ? (isOffline ? "Sem conexão." : "Não foi possível carregar.") : "Sem PR registrado para este exercício."}
          </Typography>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Typography variant="label" color={colors.ink30}>RECORDE PESSOAL</Typography>
          <Typography variant="body" color={colors.ink30} style={styles.exName}>
            {pr.exercise?.name ?? "Exercício"}
          </Typography>
          <Typography variant="h1" color={colors.yellow} style={styles.bigPr}>
            {formatLoad(pr.current)}
          </Typography>

          <View style={styles.chartWrap}>
            <LineChart data={chartData} width={300} height={140} color={colors.white} markers={markers} />
            <Typography variant="label" color={colors.ink30} align="center" style={{ marginTop: spacing.sm }}>
              ÚLTIMOS 12 MESES
            </Typography>
          </View>

          <View style={styles.row3}>
            <View style={styles.cell}>
              <Typography variant="label" color={colors.ink30}>ATUAL</Typography>
              <Typography variant="body" color={colors.white}>{formatLoad(pr.current)}</Typography>
            </View>
            <View style={styles.cell}>
              <Typography variant="label" color={colors.ink30}>ANTERIOR</Typography>
              <Typography variant="body" color={colors.white}>{formatLoad(pr.previous)}</Typography>
            </View>
            <View style={styles.cell}>
              <Typography variant="label" color={colors.ink30}>EVOLUÇÃO</Typography>
              <Typography variant="body" color={delta != null && delta >= 0 ? colors.success : colors.white}>
                {delta == null ? "—" : `${delta >= 0 ? "+" : ""}${delta} kg`}
              </Typography>
            </View>
          </View>
          <View style={{ height: spacing.xl }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 240 },
  exName: { marginTop: spacing.xs },
  bigPr: { fontSize: 56, lineHeight: 58, marginTop: spacing.sm },
  chartWrap: { marginTop: spacing.xl, alignItems: "center" },
  row3: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xl },
  cell: { flex: 1, backgroundColor: colors.ink70, padding: spacing.lg, gap: spacing.xs },
});
```

- [ ] **Step 3: Registrar a rota**

Modify `mitra-app/app/_layout.tsx` — adicionar dentro do `<Stack>`:
```tsx
        <Stack.Screen name="pr/[exerciseId]" options={{ headerShown: false }} />
```

- [ ] **Step 4: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit 2>&1 | grep -v "router.d.ts" | grep "error TS" || echo "OK"`
Expected: `OK`.
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1b 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1b`
Expected: `Exported`.

- [ ] **Step 5: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-app/src/hooks/usePrDetail.ts "mitra-app/app/pr/[exerciseId].tsx" mitra-app/app/_layout.tsx && git commit -m "feat(app): PRDetail #57 + usePrDetail + rota"
```

---

## Task 9: Regressão + verificação E2E

**Files:** —

- [ ] **Step 1: Regressão do monorepo (typecheck)**

Run: `cd C:/Users/erick/MITRA && npm run typecheck 2>&1 | tail -20`
Expected: `mitra-types`, `@mitra/ui`, `mitra-admin` limpos. `mitra-app`: rodar direto para isolar o artefato gerado:
Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit 2>&1 | grep -v "router.d.ts" | grep "error TS" || echo "mitra-app OK (somente router.d.ts gerado, gitignored)"`
Expected: `mitra-app OK`. **Nota:** com `app/exercises/index.tsx` agora existente, o erro tipado `/exercises` da AA1a deixa de existir quando o `router.d.ts` regenera (não é mais um artefato aceito — deve sumir de vez).

- [ ] **Step 2: Regressão de testes**

Run: `cd C:/Users/erick/MITRA && npm run test 2>&1 | grep -E "Test Suites:|Tests:|FAIL" | tail -15`
Expected: tudo verde, incluindo `mitra-app/src/__tests__/exerciseLib.test.ts` (3) e `mitra-ui/src/__tests__/Chart.test.tsx` (4). Nenhum `FAIL`.

- [ ] **Step 3: Bundle final**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-aa1b 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-aa1b`
Expected: `Exported`, sem erro de módulo/asset.

- [ ] **Step 4: Checklist E2E manual (Expo Go — exige `app-api` deployado da Task 3)**

Registrar resultado no commit/PR:
1. Catálogo de fichas → aba "Explorar" → abre **ExerciseLib (#27)** (não mais "Unmatched Route").
2. ExerciseLib: busca filtra (ILIKE), chips de músculo filtram; lista mostra thumb gif/placeholder + duração "M:SS" quando houver; "N de TOTAL".
3. Tap num exercício → **ExerciseHistory (#78)**: recorde, gráfico de linha, "ÚLTIMAS SESSÕES · N", badge "NOVO PR".
4. Tap numa sessão da lista → **WorkoutSession (#75)**: header, stats, exercícios com grid de séries + badge de dificuldade.
5. (Quando houver PR) abrir **PRDetail (#57)**: valor do PR, gráfico 12m, atual/anterior/evolução; sem comentário de coach (campo inexistente — oculto, não fabricado).
6. Catálogo offline: cache do `useOfflineQuery` mantém lista; estados vazio/erro discretos.

> Conforme `feedback_live_verification`: se a Task 3 (deploy) não foi executada por falta de PAT, declarar explicitamente que os passos 2-5 estão **code-complete + verificados estaticamente (tsc/bundle/testes)** mas **runtime não verificado** até o deploy do `app-api`.

- [ ] **Step 5: Commit do registro E2E**

```bash
cd C:/Users/erick/MITRA && git commit --allow-empty -m "test(aa1b): regressão verde (tsc/test/bundle) + checklist E2E registrado"
```

---

## Self-Review (autor do plano)

- **Cobertura da spec (parte AA1b):** migration `video_url`/`video_duration_seconds` → Task 1; `GET workouts/exercises` (q/muscle_group/limit/offset, count exact) → Task 2 Step 1; `sessions?id` (sessão única + sets + template + plan_day, escopo `user_id`) → Task 2 Step 2; `prs?exercise_id` (atual/anterior/delta/progressão 12m) → Task 2 Step 4; `evolution?exercise_id` **já existia** (documentado — só enriquecido com `session_id`, aditivo); deploy CLI+PAT → Task 3; #27 ExerciseLib → Task 5; #78 ExerciseHistory → Task 6; #75 WorkoutSession → Task 7; #57 PRDetail → Task 8; charts `LineChart`/`BarChart` → Task 4; hooks no padrão `useOfflineQuery` → Tasks 5-8; estados vazio/erro discretos (#41) → inline em cada tela (precedente AA1a, sem novo componente — YAGNI); wiring "Explorar" → Task 5 (a rota `/exercises` passa a resolver). `BarChart` é exportado e testado (smoke) mesmo sem consumidor de tela direto na AA1b — é dependência declarada da spec ("componentes pequenos em mitra-ui"); mantido pois a spec o pede explicitamente e o custo é mínimo.
- **Sem placeholders:** todo step tem código/conteúdo real; comandos com saída esperada; única decisão deixada à execução (PAT na Task 3) tem fallback explícito (DONE_WITH_CONCERNS + declaração de runtime pendente) e não bloqueia o frontend.
- **Consistência de tipos:** `formatDuration`/`prDelta`/`buildCatalogParams` definidos na Task 0 e usados idênticos nas Tasks 5/8; `CatalogExercise` (Task 5) casa o `select` do backend (Task 2 Step 1: `id,name,slug,muscle_group,gif_url,video_url,video_duration_seconds`); `LoadPoint` (Task 6) casa o select de `evolution` enriquecido (Task 2 Step 3: + `session_id`); `SessionDetail`/`SessionSet` (Task 7) casam `sessions?id` (Task 2 Step 2: `*, sets[* , exercise:exercises(...)]`); `PrDetail` (Task 8) casa exatamente o objeto retornado por `prs?exercise_id` (Task 2 Step 4: `exercise_id, exercise, current, previous, delta_kg, records, progression`); `LineChart`/`BarChart` props (`data:number[], width?, height?, color?, markers?`) idênticos entre Task 4 e os consumos nas Tasks 6/8; rotas `exercises/index`, `exercises/[id]`, `workout/session/[id]`, `pr/[exerciseId]` registradas (Tasks 5-8) e navegadas com o mesmo nome (Tasks 5/6); `api`/`useOfflineQuery`/`useAuth` consumidos conforme contrato real.

---

## Execution Handoff

Plano salvo em `docs/superpowers/plans/2026-05-18-aa1b-treino-biblioteca.md`. Conclui o domínio Treino (AA1). Próximas sub-fases: AA2+ (outros domínios do app do aluno) → F3.
