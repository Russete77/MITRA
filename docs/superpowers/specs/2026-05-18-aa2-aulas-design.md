# AA2 — Aulas — Design

**Data:** 2026-05-18
**Sub-fase:** AA2 (segunda do track "Completar app do aluno"; abordagem A — por domínio; sucede AA1 Treino)
**Status:** Aprovado para planejamento
**Branch:** `feat/aa2-aulas` (base `feat/aa1b-treino`)
**Fonte visual:** `design-ref/` — tela 13 (`3.png`), 14 (`3.png`), 51 (`11.png`); estados vazio/erro #41 (`10.png`). Ver `design-ref/INDEX.md`.

## Objetivo

Entregar o domínio **Aulas** do app do aluno fiel ao design: agenda de aulas (#13), detalhe da aula com seleção de bike/lugar (#14), e avaliar aula/instrutor pós-presença (#51). Cada tela ligada a dados reais; slice fino de backend; sem inventar endpoint; sem fabricar dado.

## Escopo

Apenas o domínio **Aulas** do app do **aluno**. As telas coach-side (#49 lista de chamada, #50 correção de vídeo, #85 avaliações recebidas) **não** são deste app e ficam fora. Planos/pagamento/upgrade são da **AA3** — o gating "Plano Total" (`class_types.requires_plan_total` + `subscriptions.plans.special_classes`) **já existe no backend** e é apenas respeitado/exibido aqui, não reimplementado nem estendido. Recorrência/edição de aula pelo coach está fora.

## Backend (slice mínimo, sobre `classes.ts`/`gyms.ts` existentes)

O backend de aulas já cobre: `GET gyms/classes?gym_id=` (lista de `class_schedules` + `class_type` + `instructor`), `POST classes/book` (com gating Plano Total + waitlist), `POST classes/cancel`, `GET classes/my-bookings` (futuras confirmed/waitlist). Schema existente: `class_types(id, organization_id, name, description, duration_minutes, max_capacity, requires_plan_total, color, is_active)`, `class_schedules(id, class_type_id, gym_id, instructor_id, day_of_week, start_time, end_time, is_active)`, `class_bookings(id, user_id, class_schedule_id, class_date, status[booking_status: confirmed|waitlist|attended|cancelled], booked_at, cancelled_at, attended_at, waitlist_position)`. **Não há** conceito de lugar/bike nem mecanismo de avaliação.

**Adições (mínimas):**

1. **Migration** `00017_classes_spots_ratings.sql`:
   ```sql
   ALTER TABLE class_types  ADD COLUMN IF NOT EXISTS spot_count INTEGER;     -- NULL = aula sem lugar marcado; >0 = grade de bikes/lugares
   ALTER TABLE class_bookings ADD COLUMN IF NOT EXISTS spot_number INTEGER;  -- NULL quando a aula não tem lugares

   CREATE TABLE IF NOT EXISTS class_ratings (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     booking_id UUID NOT NULL UNIQUE REFERENCES class_bookings(id) ON DELETE CASCADE,
     user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
     class_schedule_id UUID NOT NULL REFERENCES class_schedules(id) ON DELETE CASCADE,
     instructor_id UUID REFERENCES profiles(id),
     stars INTEGER NOT NULL CHECK (stars >= 1 AND stars <= 5),
     comment TEXT,
     created_at TIMESTAMPTZ DEFAULT NOW(),
     updated_at TIMESTAMPTZ DEFAULT NOW()
   );
   CREATE INDEX IF NOT EXISTS idx_class_ratings_user ON class_ratings(user_id);
   CREATE INDEX IF NOT EXISTS idx_class_ratings_instructor ON class_ratings(instructor_id);
   ALTER TABLE class_ratings ENABLE ROW LEVEL SECURITY;
   -- aluno lê/escreve só as próprias notas
   CREATE POLICY class_ratings_select_own ON class_ratings FOR SELECT USING (user_id = auth.uid());
   CREATE POLICY class_ratings_write_own  ON class_ratings FOR ALL    USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
   ```
   `spot_count`/lugares reais por aula são conteúdo (curadoria fora do código); UI esconde a grade quando `spot_count` nulo.

2. **`GET classes/detail?id=<class_schedule_id>&date=<YYYY-MM-DD>`** (nova action em `classes.ts`, authenticated):
   - resposta: `{ schedule: { id, day_of_week, start_time, end_time, gym:{id,name}, instructor:{id,full_name}, class_type:{id,name,description,duration_minutes,color,spot_count,requires_plan_total,max_capacity} }, booked_count, taken_spots: number[], user_booking: { id, status, spot_number } | null, can_book: boolean }`.
   - `taken_spots` = `spot_number` das `class_bookings` `status in (confirmed,attended)` para aquele `class_schedule_id`+`date` (vazio se aula sem `spot_count`). `booked_count` = total dessas. `user_booking` = a booking não-cancelada do próprio user nessa data (ou null). `can_book` = tem Plano Total quando `requires_plan_total` (mesma checagem de `classes/book`), senão `true`.
   - valida `date` (regex `^\d{4}-\d{2}-\d{2}$`); sem `id` → 400.

3. **`POST classes/book`** estendido: body aceita `spot_number?` (int opcional). Se a `class_type` do schedule tem `spot_count` não-nulo: exigir `spot_number` em `1..spot_count` e que não esteja em `taken_spots` daquela data (senão `409 {error:"Lugar indisponível"}` / `400` se fora do range). Persistir `class_bookings.spot_number`. Se a aula não tem `spot_count`: ignorar `spot_number` (grava NULL). Gating Plano Total, waitlist e `recordEvent` atuais **inalterados**.

4. **`POST classes/rate`** (nova action): body `{ booking_id, stars, comment? }`. Validar: booking pertence ao user (`user_id=userId`) e `status='attended'` (senão `403`); `stars` 1..5 (senão `400`). Derivar `class_schedule_id`/`instructor_id` da booking→schedule. `upsert` em `class_ratings` por `booking_id` (idempotente: re-POST edita a própria nota, atualiza `updated_at`). `recordEvent` categoria `class`, tipo `class.rated`.

5. **`GET classes/my-bookings`** estendido: além das futuras (`confirmed`/`waitlist`, `class_date >= hoje`), incluir as **passadas `attended`** (`class_date < hoje`, limit 30, desc) — cada item com os mesmos campos atuais + `spot_number` + `rated: boolean` (existe `class_ratings` para o `booking_id`). Resposta: `{ bookings: [...futuras], past: [...attended] }` (o array `bookings` mantém o formato atual; `past` é aditivo — consumidores atuais ignoram).

6. Deploy `app-api` via CLI + PAT fresco do usuário (revogar após), conforme [[project_supabase_deploy_blocked]]. Sem deploy o backend fica code-complete + verificado estaticamente, E2E runtime pendente — declarar explicitamente ([[feedback_live_verification]]).

## Telas (3) — fonte design-ref

| # | Tela | Arquivo | Dados / comportamento |
|---|---|---|---|
| 13 | Aulas agenda | re-skin `mitra-app/app/(tabs)/classes.tsx` | design MITRA (fundo `colors.paper`, header "Aulas", seletor de dia da semana, lista agrupada por horário com tag colorida `class_type.color`, badge "AGENDADO"/"LOTADA"/"N vagas"); seção "Meus agendamentos" com futuras (cancelar inline) e **passadas attended** com CTA "Avaliar" (→ #51) ou selo "Avaliada"; tap no card de horário → ClassDetail (#14); agendar via ClassDetail (não mais inline — o `Alert` atual vira navegação ao detalhe); reusa `useClasses` estendido; estados vazio/erro discretos (#41) |
| 14 | Aula detalhe + bike | `mitra-app/app/classes/[id].tsx` (novo) | `GET classes/detail?id=&date=`; hero escuro (`colors.ink`): nome, faixa `class_type.color`, instrutor, dia/hora, `duration_minutes`, descrição; se `class_type.spot_count` → grade de lugares (livre/ocupado de `taken_spots`, o próprio destacado `colors.yellow`), seleção de 1 lugar; se `requires_plan_total` e `can_book=false` → bloco "Requer Plano Total" informativo (sem fluxo de upgrade — AA3); botão fixo "AGENDAR"/"LISTA DE ESPERA" (se lotada) → `classes/book` (com `spot_number` quando houver grade); se `user_booking` → "CANCELAR" → `classes/cancel`; data alvo = próxima ocorrência do `day_of_week` (mesma regra do `classes.tsx` atual) |
| 51 | Avaliar aula/coach | `mitra-app/app/classes/rate/[bookingId].tsx` (novo) | params: `bookingId` (+ instrutor/aula via `useClassRating`); título "Como foi com {instrutor}?"; seletor de 5 estrelas com rótulo dinâmico (1 "Ruim" · 2 "Fraca" · 3 "Ok" · 4 "Boa" · 5 "Excelente"); campo de comentário opcional; "ENVIAR AVALIAÇÃO" → `classes/rate`; se já avaliada (`rated`), pré-preenche e permite editar; sucesso → `router.back()` p/ agenda (selo "Avaliada") |

## Arquitetura

- **Hooks:** estende `useClasses` (já `useOfflineQuery`: `schedules`+`myBookings`+`bookClass`+`cancelBooking`) para expor também `pastBookings` (attended + `rated`). Novos: `useClassDetail(scheduleId, date)` e `useClassRating(bookingId)` no padrão `api`/`useOfflineQuery` + `useAuth` de `@/providers/AuthProvider` (ver [[project_mitra_app_conventions]]).
- **Gym context:** `gyms/classes` e `classes/detail` precisam de `gym_id`. Hoje `useClasses` chama `gyms/classes` **sem** `gym_id` (gap latente). O plano resolve: resolver o gym ativo do perfil do usuário (`profile`/gym selecionado) e passar `gym_id`; sem gym ativo → estado vazio "selecione uma unidade" (sem inventar).
- **Rotas:** `app/classes/[id].tsx`, `app/classes/rate/[bookingId].tsx` registradas em `app/_layout.tsx` (padrão `Stack.Screen name="..." headerShown:false`); navegação tipada objeto-form (`router.push({pathname:"/classes/[id]",params:{id,date}})`). Regenerar `.expo/types/router.d.ts` limpo no fim (procedimento [[project_mitra_app_conventions]]) — não tratar erro tipado de rota como "artefato aceito".
- **DS:** `@mitra/ui` (Typography/Button/Icon/colors/spacing); sem hex hardcoded; sem i18n (PT — [[feedback_no_i18n]]); acessibilidade em todo `Pressable` (role+label, estrelas com `accessibilityLabel` "N estrelas"); `SafeAreaView` de `react-native-safe-area-context`. Seletor de estrelas = componente leve **local** na tela #51 (Pressables; sem dependência/lib nova).
- **Backend:** tudo no `app-api` (`classes.ts`); migration no padrão `00017_...`. Deploy CLI+PAT ([[project_supabase_deploy_blocked]]).

## Erros / casos de borda

- Aula sem `spot_count` (yoga/funcional) → sem grade; `spot_number` grava NULL; `classes/book` ignora spot.
- Lugar tomado entre carregar e agendar → `409` amigável + refetch da grade (`useClassDetail.refresh`).
- Agendar/avaliar offline → erro+retry (sem outbox), como AA1; leitura via cache `useOfflineQuery`.
- `requires_plan_total` e `can_book=false` → bloco informativo "Requer Plano Total" (sem inventar upgrade — AA3); botão de agendar desabilitado.
- Aula lotada → "LISTA DE ESPERA" (waitlist do `classes/book` atual, `waitlist_position` preservado).
- Avaliar: só `status='attended'`; sem booking attended → não há ponto de entrada (#51 não acessível). Re-avaliar edita a própria nota (upsert idempotente por `booking_id`).
- Sem gym ativo → agenda vazia "selecione sua unidade" (não fabricar aulas).
- `class_date` alvo: próxima ocorrência futura do `day_of_week` do schedule (regra atual de `getNextDateForDay`).

## Testes

- **Jest (puro):** lugares livres = `1..spot_count` menos `taken_spots`; validação de `spot_number` (range + não ocupado); rótulo de estrelas (1→"Ruim"…5→"Excelente"); agrupamento da agenda por `start_time`; derivação da próxima data para `day_of_week`.
- **Componente:** smoke do seletor de estrelas (5 Pressables, estado selecionado); 1 tela (ClassDetail rende grade quando `spot_count` e "AGENDAR" chama `book` mockado com `spot_number`).
- **Backend:** SQL confirma `class_types.spot_count`, `class_bookings.spot_number`, tabela `class_ratings` (+RLS); pós-deploy curl 401 em `classes/detail`/`classes/rate` (rota viva, auth antes do handler); round-trip autenticado = teste Expo Go ([[feedback_live_verification]]).
- **Regressão:** monorepo `npm run typecheck` 4/4 + `npm run test` verde + `expo export` iOS; `router.d.ts` regenerado limpo (tsc 4/4 genuíno).
- **E2E manual:** abrir agenda → tap aula → detalhe (grade de bike p/ spin) → agendar com lugar → ver em "Meus agendamentos"; aula passada attended → avaliar (estrelas+comentário) → selo "Avaliada". (Live, com `app-api` deployado.)

## Dependências e premissas

- Base `feat/aa1b-treino` (herda AA1a+AA1b + design-ref + F1/F2 + memórias). Deploy do `app-api` via CLI + PAT fresco do usuário (revogar após), conforme [[project_supabase_deploy_blocked]]; sem deploy o backend fica code-complete + estaticamente verificado, E2E runtime pendente — declarar ([[feedback_live_verification]]).
- Sem i18n ([[feedback_no_i18n]]). Convenções de hook/rota/`router.d.ts` conforme [[project_mitra_app_conventions]]. Reusa `useClasses`/padrões existentes.
- `spot_count` por `class_type` e lugares reais são conteúdo (curadoria fora do código). O gating Plano Total é pré-existente e apenas exibido.

## Fora de escopo (AA2)

Telas coach-side (#49 lista de chamada, #50 correção de vídeo, #85 avaliações recebidas), planos/pagamento/upgrade (#18/#19/#73 — AA3), nutrição/personal (AA4), social/comunidade (AA5), check-in via aula, recorrência/edição de aula pelo aluno, layout 2D real de sala (a "grade" é sequência 1..spot_count, não mapa espacial), notificação de vaga na waitlist (job já existente no backend, não alterado).
