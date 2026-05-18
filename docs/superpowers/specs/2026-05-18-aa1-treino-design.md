# AA1 — Treino Completo — Design

**Data:** 2026-05-18
**Sub-fase:** AA1 (primeira do track "Completar app do aluno"; abordagem A — por domínio)
**Status:** Aprovado para planejamento
**Branch:** `feat/aa1-treino` (base `feat/f2-mensageria`)
**Fonte visual:** `design-ref/` (telas 10, 26, 11, 12, 75, 27, 78, 57 — ver `design-ref/INDEX.md`)

## Objetivo

Entregar o domínio de treino completo do app do aluno, fiel ao design: catálogo de fichas, detalhe da ficha, treino em execução, treino finalizado, sessão executada (read-only), biblioteca de exercícios com busca, histórico de carga por exercício e detalhe de PR. Cada tela ligada a dados reais; sem inventar endpoint; sem fabricar dado.

## Escopo

Apenas o domínio **treino**. Planos de assinatura/pagamento (design #18/#19) são da AA3 — aqui "ficha" = `workout_plans`. Edição de ficha pelo aluno está **fora** (ficha é montada pelo coach; o "+" do ExerciseLib não cria endpoint novo). VerifySMS/Anamnese/etc. são de outras sub-fases.

## Backend (fatia pequena, sobre `workouts.ts` existente)

O backend de treino já cobre: `GET workouts/plans`, `POST/GET workouts/sessions`, `POST workouts/log-set`, `POST workouts/exercise-feedback`, `POST workouts/complete`, `GET workouts/evolution`, `GET workouts/prs`. `exercises` já tem `gif_url`, `slug`, `muscle_group`, `secondary_muscles`, `tags` (migrations 00001/00004).

**Adições (mínimas):**

1. **Migration** `exercises` ganha vídeo de demonstração:
   ```sql
   ALTER TABLE exercises
     ADD COLUMN IF NOT EXISTS video_url TEXT,
     ADD COLUMN IF NOT EXISTS video_duration_seconds INTEGER;
   ```
   Thumbnail = `gif_url` existente. Vídeos/durações reais são conteúdo (fora do código) — UI usa placeholder quando `video_url`/`gif_url` nulos.

2. **`GET workouts/exercises`** (nova action em `workouts.ts`) — catálogo público (authenticated):
   - params: `q` (ILIKE em `name`), `muscle_group` (igualdade exata; vazio/`Todos` = sem filtro), `limit` (default 30, máx 50), `offset`.
   - resposta: `{ exercises: [{ id, name, slug, muscle_group, gif_url, video_url, video_duration_seconds }], total }`.
   - Lê direto `exercises` com `count: "exact"`.

3. **`GET workouts/sessions?id=<uuid>`** — estender a action `sessions` GET existente: se `?id` presente, retorna **uma** sessão do próprio usuário com o detalhe de séries:
   `{ session: { ...workout_sessions, template, plan_day, sets: [workout_session_sets...] } }`. Sem `?id` mantém o comportamento atual (lista). Valida `user_id = userId`.

4. **`GET workouts/evolution?exercise_id=<uuid>`** e **`GET workouts/prs?exercise_id=<uuid>`** — estender as actions existentes: quando `exercise_id` presente, escopar `records`/`sessions`/PR ao exercício. Sem o param, comportamento atual inalterado.

Tudo no `app-api`. Deploy via CLI + PAT fresco (caminho validado; ver [[project_supabase_deploy_blocked]]).

## Telas (8) — fonte design-ref

| # | Tela | Arquivo | Dados / comportamento |
|---|---|---|---|
| 10 | Catálogo de fichas | re-skin `mitra-app/app/(tabs)/workout.tsx` | abas "Minha ficha / Explorar / Salvos"; chips de foco (Todos/Força/Cardio/Mobilidade — derivados de `plan.goal`/`focus`; sem dado → só "Todos"); lista de `useWorkout().plans` (nome, nº exercícios, ~min, badge "HOJE" se for o treino do dia); tap → WorkoutDetail; "Explorar" → ExerciseLib; "Salvos" = planos `is_saved`/favoritos se o backend expõe, senão estado vazio "nada salvo" |
| 26 | WorkoutDetail | `mitra-app/app/workout/[planId].tsx` (novo) | plano de `useWorkout().plans` por id; header "N exercícios · ~M min"; VOLUME (Σ sets·reps·carga se houver `load_kg`, senão oculto), INTENSIDADE/FOCO de `plan.goal`/`periodization` (oculto se ausente); lista de exercícios (ordem, nome, `sets×reps×carga`, play→ExerciseHistory do exercício); "INICIAR TREINO" → `startWorkout(planId, planDayId)` → WorkoutLive; "Pedir ajuste" → `router.push('/chat/coach')` (reusa F2) |
| 11 | WorkoutLive | `mitra-app/app/workout/live.tsx` (novo, full-screen) | recebe `sessionId`+`planId` via params; barra progresso `idx/total`; exercício atual (nome, séries×reps, carga, descanso); player de vídeo: `expo-video` se `video_url`, senão `Image` do `gif_url`, senão bloco placeholder; grid de séries (por série: reps + kg editáveis); "CONCLUIR SÉRIE" → `logSet`; timer de descanso (countdown local); ao concluir todas as séries de todos os exercícios → `finishWorkout` → WorkoutComplete; `«` volta exercício |
| 12 | WorkoutComplete | `mitra-app/app/workout/complete.tsx` (novo, modal) | params da sessão; "Foi. Suado." + stats (Duração, Exercícios X/Y, Volume t, Kcal — do retorno de `finishWorkout`/sessão; oculta o que não houver, sem fabricar); card "coach pergunta: como foi?" Pesado/No ponto/Fácil → `logExerciseDifficulty`/feedback de sessão; "VER PROGRESSO" → `/evolution` (tela existente) |
| 75 | WorkoutSession (read-only) | `mitra-app/app/workout/session/[id].tsx` (novo) | `GET workouts/sessions?id=`; header ficha/data/min; stats; exercícios com grid de séries feitas + badge dificuldade (No ponto/Fácil/Pesado) por exercício |
| 27 | ExerciseLib | `mitra-app/app/exercises/index.tsx` (novo) | busca + chips de `muscle_group` → `GET workouts/exercises`; lista: thumb (`video_url` poster/`gif_url`/placeholder) + duração (`video_duration_seconds` "M:SS" se houver), nome, `muscle_group`; tap → ExerciseHistory; "+" → navega ExerciseHistory (sem endpoint de editar ficha; sem inventar) |
| 78 | ExerciseHistory | `mitra-app/app/exercises/[id].tsx` (novo) | `GET workouts/evolution?exercise_id=`; recorde atual, gráfico de linha (react-native-svg), "ÚLTIMAS SESSÕES · N" com grids de série, badge "NOVO PR" |
| 57 | PRDetail | `mitra-app/app/pr/[exerciseId].tsx` (novo) | `GET workouts/prs?exercise_id=`; valor do PR, evolução 12m (gráfico), PR atual/anterior/delta; comentário do coach só se existir (ex.: `instructor_student_notes`); senão oculto |

Estados vazio/erro: reaproveitar o padrão visual do design-ref #41 (bloco "Nenhum treino ainda" / erro / offline) — componente discreto.

## Arquitetura

- **Hooks:** reusa `useWorkout` (plans, startWorkout, logSet, logExerciseDifficulty, finishWorkout). Novos: `useExerciseCatalog({q,muscle})`, `useExerciseHistory(exerciseId)`, `useWorkoutSession(sessionId)`, `usePrDetail(exerciseId)` — todos no padrão `api`/`useOfflineQuery` (como F1/F2).
- **Charts:** componentes pequenos em `mitra-ui` (`BarChart`, `LineChart`) com `react-native-svg` (já dep), props simples `{data:number[], ...}`; sem libs novas.
- **Rotas:** novas sob `app/workout/*`, `app/exercises/*`, `app/pr/*` registradas em `app/_layout.tsx` (Live/Complete full-screen; padrão dos `Stack.Screen` já existentes).
- **DS:** `@mitra/ui` (Typography/Button/Icon/colors/spacing), convenções F1/F2 (SafeAreaView do safe-area-context, acessibilidade em todo Pressable, sem hex hardcoded, sem i18n — PT).
- **Vídeo:** preferir `expo-video` se já instalado; se não, `Image`/`gif_url` + placeholder (não adicionar dependência nova sem confirmar — o plano resolve checando `package.json`).

## Erros / casos de borda

- Plano sem exercícios / sem ficha → empty state "sua coach está montando" (design #41).
- `video_url` e `gif_url` nulos → bloco placeholder com ícone (sem quebrar layout).
- Sessão não pertence ao usuário → 403 amigável.
- Catálogo: `q` vazio + sem filtro = primeiros 30; sem resultado → "nenhum exercício".
- Volume/Kcal ausentes no retorno → ocultar o card (nunca exibir 0/—  fabricado).
- Offline → cache `useOfflineQuery`; ações de escrita (logSet/finish) erro+retry (sem outbox).
- "Salvos"/foco sem dado → seção/estado vazio discreto (não inventar).

## Testes

- **Jest (puro):** montagem da query do catálogo (q/muscle/limit), formatação `video_duration_seconds`→"M:SS", derivação de volume (Σ sets·reps·carga) e Kcal (só formata o que vem), cálculo de delta de PR (atual−anterior).
- **Componente:** smoke do `LineChart`/`BarChart` (renderiza N pontos), 1 tela (WorkoutDetail rende lista + "INICIAR" chama startWorkout mockado).
- **Backend:** SQL confirma colunas `video_url`/`video_duration_seconds`; após deploy, curl no `workouts/exercises` (401 sem JWT = rota viva) + verificação autenticada no checklist E2E.
- **Regressão:** monorepo `npm run typecheck` 4/4 + `npm run test` verde + `expo export` iOS.
- **E2E manual:** abrir ficha → iniciar → logar séries → finalizar → ver sessão; buscar exercício na biblioteca; abrir histórico/PR. (Live, com app-api deployado.)

## Dependências e premissas

- Base `feat/f2-mensageria` (herda design-ref + F1 + F2). Deploy do `app-api` via CLI + PAT fresco do usuário (revogar após), conforme [[project_supabase_deploy_blocked]]; sem deploy o backend novo fica code-complete + verificado estaticamente, E2E runtime pendente — declarar explicitamente ([[feedback_live_verification]]).
- Sem i18n ([[feedback_no_i18n]]). Reusa `job_queue`/padrões existentes onde aplicável.
- Vídeos/durações reais de exercício e curadoria do catálogo são conteúdo (fora do código).

## Fora de escopo (AA1)

Editar/criar ficha pelo aluno, "Salvos" se o backend não expõe favoritos (vira empty), música no Live, compartilhar treino (ícone share = visual/oculto), aulas/planos de assinatura (AA3), nutrição/personal (AA4), social (AA5).
