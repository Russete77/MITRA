# MITRA — Mapa Design (96 telas) × Backend

> Gerado em 2026-05-17. Base: `design-ref/` (96 telas) vs backend atual
> (13 Edge Functions, 49 tabelas no projeto Supabase `lxczdosbjfxyxgzvyida`).
> Legenda: ✅ pronto · ⚠️ parcial (existe base, falta endpoint/campo) · 🔴 não existe (codar do zero)

---

## Resumo executivo

| Bloco | Telas | Veredito backend |
|---|---|---|
| App aluno — núcleo | ~30 | ✅ ~80% pronto |
| App aluno — social/extras | ~12 | 🔴 ~15% (quase tudo novo) |
| App coach/instrutor | ~14 | ⚠️ ~45% (IA pronta, operacional falta) |
| Admin web | ~22 | ⚠️ ~35% (gestão básica ok, ferramentas avançadas faltam) |
| Landing pública | 1 | 🔴 site marketing (fora do escopo app) |

**Conclusão:** o backend sustenta o **núcleo do aluno** hoje. Para o design completo
faltam ~18 áreas de backend novas (tabelas + endpoints), listadas no fim.

---

## 1. App do Aluno — Núcleo (✅ maioria pronto)

| Tela | Backend | Status | Observação |
|---|---|---|---|
| Splash / Onboarding 1-3 | — | ✅ | estático (sem backend) |
| Login / Signup | `auth` + `auth-hooks` | ✅ | OAuth Apple/Google precisa config no Supabase |
| ScreenForgot / ScreenVerifySMS | Supabase Auth | ⚠️ | reset por e-mail ✅; **OTP por SMS não está plugado** (precisa provider SMS) |
| ScreenOnboardingHomeGym | `gyms` + `subscriptions.home_gym_id` | ✅ | seleção de unidade home já existe |
| ScreenPermissions | — | ✅ | OS-level, sem backend |
| ScreenHome (dashboard) | `profile/me`, `checkins/stats`, `workouts/plans`, `gyms` | ✅ | "card do coach" depende de chat (ver §3) |
| ScreenCheckin (QR) + Success | `checkins`, `controlid-webhook`, `gyms` (ocupação) | ✅ | |
| ScreenFaceEnroll / ScreenFaceCheckin | `face-enrollment` + Control iD | ✅ | precisa device Control iD real p/ ponta-a-ponta |
| ScreenWorkouts (catálogo) | `workouts/plans` | ✅ | abas "Explorar/Salvos" → ver Exercise Lib |
| ScreenWorkoutDetail | `workouts/plans/:id` | ✅ | |
| ScreenWorkoutLive | `workouts/sessions` + `log-set` | ✅ | vídeo de execução precisa URL no `exercises` ⚠️ |
| ScreenWorkoutComplete / WorkoutSession | `workouts/complete` + `workouts/sessions` | ✅ | "dificuldade auto-avaliada" = `exercise-feedback` ✅ |
| ScreenExerciseLib (480 exercícios) | tabela `exercises` | ⚠️ | **falta endpoint público de catálogo/busca de exercícios** + coluna de vídeo/gif |
| ScreenExerciseHistory / PRDetail | `workouts/evolution` + `prs` + `exercise_load_history` | ✅ | |
| ScreenProgress / Evolution | `workouts/evolution`, `checkins/stats` | ✅ | |
| ScreenClasses (agenda) | `gyms/classes`, `classes/my-bookings` | ✅ | **falta seed de `class_schedules`** |
| ScreenClassDetail (mapa de bikes) | `classes` | 🔴 | **seleção de bike/lugar não existe** (sem tabela de assentos) |
| ScreenPlans / ChangePlan | `subscriptions`, `plans` | ✅ | upgrade/downgrade tem rota |
| ScreenPayment / Receipt / Invoices | `payments` + Asaas | ⚠️ | tabelas ok; **pagamento real precisa chave Asaas**; recibo/NF-e novo |
| ScreenCancelPlan / PausePlan | `subscriptions` | ⚠️ | cancel existe; **pausar plano (app) precisa endpoint** (lógica existe no admin) |
| ScreenNotifications | `notifications/*` | ✅ | |
| ScreenProfile / EditProfile | `profile/me`, `profile/update` | ✅ | |
| ScreenSettings | `profile`, `notifications/preferences` | ✅ | |
| ScreenCheckinHistory | `checkins/history` | ✅ | |
| ScreenBodyAssessment | `assessments` (`physical_assessments`) | ⚠️ | tabela existe; **falta tracking de composição (peso/%gordura/medidas no tempo) + fotos before/after** |
| ScreenAnamnese | — | 🔴 | **sem tabela de anamnese** (lesões/condições). Pode virar coluna JSON em `profiles` ou tabela nova |
| ScreenDeleteAccount | `anonymize_user()` (LGPD) | ✅ | função existe; falta expor endpoint app |
| ScreenTerms | — | ✅ | conteúdo estático |
| ScreenEmptyError / Skeleton / Push | — | ✅ | estados de UI |

## 2. App do Aluno — Social / Extras (🔴 quase tudo novo)

| Tela | Status | Backend a criar |
|---|---|---|
| ScreenCommunity (feed, posts, likes) | 🔴 | tabelas `posts`, `post_likes`, `post_comments` + endpoints feed |
| ScreenStories | 🔴 | tabela `stories` + storage + endpoint |
| ScreenPublicProfile (seguir, treinar junto) | 🔴 | `follows` + perfil público + endpoint |
| ScreenReferral (indicação) | 🔴 | `referrals` + código + recompensa |
| ScreenDayPass (convidado) | 🔴 | `day_passes` + QR + fluxo lead |
| ScreenNutrition (plano nutri BLACK) | 🔴 | `nutrition_plans` + `meals` + endpoint |
| ScreenBookPersonal (personal BLACK) | 🔴 | `personal_sessions` + agenda personal |
| ScreenRateClass (avaliar aula/coach) | 🔴 | `coach_ratings` / `class_ratings` |
| ScreenSupport (chat suporte) | 🔴 | depende de mensageria (§3) |
| Coach Chat (ScreenCoachChat) | 🔴 | **mensageria** `threads` + `messages` + realtime (núcleo do diferencial "proximidade") |

## 3. App do Coach / Instrutor (⚠️ IA pronta, operacional falta)

| Tela | Backend | Status |
|---|---|---|
| ScreenAiDraftsList / AiDraftReview | `instructor` + `ai_draft_plans` | ✅ tabela+rota existem (migration 00009) |
| ScreenAiAlerts | `ai_alerts` + `instructor` | ✅ existe |
| ScreenStudentNotes | `instructor_student_notes` + `students/:id/notes` | ✅ existe |
| ScreenCoachHome / CoachStudents / CoachStudentDetail | `students`, `instructor`, `training-plans` | ⚠️ listas existem; "foco proximidade/churn" usa `churn_risk_scores` ✅ |
| ScreenCoachBuildPlan / AddExercise | `training-plans`, `workout_plans` (00009) | ✅ schema pronto |
| ScreenCoachAttendance (chamada da aula) | `class_bookings` | ⚠️ **falta endpoint marcar presença/no-show** |
| ScreenCoachVideoReview / PendingVideos | — | 🔴 **sem tabela de vídeos/correções** |
| ScreenCoachRatings | — | 🔴 depende de `coach_ratings` (§2) |
| ScreenCoachAvailability | — | 🔴 **sem tabela de disponibilidade/folga** |
| ScreenCoachStats | derivável de checkins/plans/ratings | ⚠️ falta endpoint agregador |
| ScreenCoachPayout | — | 🔴 **sem módulo de comissão/folha do coach** |
| ScreenCoachEditProfile | `instructor_profiles` | ✅ existe (bio, especialidades, estilo IA) |

## 4. Admin Web (⚠️ gestão básica ok, avançado falta)

| Tela | Backend | Status |
|---|---|---|
| WebDashboard / AdminShell | `admin-api/dashboard` | ✅ |
| WebStudents / WebStudentDetail | `admin-api/members`, `students` | ✅ (corrigidos nesta sessão) |
| WebBuildPlan | `admin-api/training-plans`, `workouts` | ✅ |
| WebFinance | `admin-api/financial` | ✅ |
| WebReports | `admin-api/reports`, `analytics`, `churn` | ✅ |
| WebClasses | `class_schedules`, `class_bookings` | ⚠️ leitura ok; **CRUD de aula falta** |
| WebCreateClass | — | 🔴 **endpoint criar/editar aula** |
| WebMessages | — | 🔴 mensageria (§3) |
| WebUnitSettings | `gyms` | ⚠️ leitura ok; **endpoint update unidade + fotos** |
| WebStaff | `profiles` (roles) | ⚠️ **falta CRUD de staff/contratação** |
| WebMultiUnit (matriz) | `analytics` | ⚠️ existe por unidade; **falta visão rede agregada** |
| WebPOS (venda presencial) | `members/create` + Asaas | ⚠️ criar membro existe; **fluxo PDV+PIX presencial novo** |
| WebCoupons | — | 🔴 **sem tabela de cupons** |
| WebBulkCharge | `churn_campaigns` | ⚠️ base de campanha existe; **falta disparo multicanal** |
| WebPermissions (matriz roles) | roles em `profiles` | 🔴 **sem tabela de permissões granular** |
| WebPushNotif | OneSignal | ⚠️ precisa chave OneSignal + endpoint compose |
| WebImport (CSV) | — | 🔴 **endpoint de importação em massa** |
| WebChallenges | — | 🔴 **sem tabela de desafios** |
| WebTimeClock (ponto) | — | 🔴 **sem módulo de ponto eletrônico** |
| WebIntegrations | — | ⚠️ status de Asaas/Control iD/OneSignal/Sentry — view só leitura |
| WebLanding | — | 🔴 site marketing (projeto separado, não é o app) |

---

## 5. Backend NOVO necessário (consolidado) — ~18 áreas

**Bloqueia muita tela (prioridade alta):**
1. **Mensageria** — `threads`, `messages`, realtime. Destrava: Coach Chat, WebMessages, Support, card coach na Home. (diferencial central do produto)
2. **Catálogo de exercícios** — endpoint busca/filtro + coluna vídeo/gif em `exercises`. Destrava: Exercise Lib, vídeo no treino, build plan.
3. **Anamnese** — restrições/lesões/condições do aluno.
4. **Avaliação de coach/aula** (`coach_ratings`) — Rate Class, Coach Ratings, rating em Class Detail.

**Features de plano premium:**
5. Nutrição (`nutrition_plans`, `meals`)
6. Personal (`personal_sessions`)
7. Composição corporal + fotos (estender `physical_assessments`)

**Social:**
8. Feed/posts/likes/comments · 9. Stories · 10. Follows/perfil público · 11. Referral · 12. Day pass

**Coach operacional:**
13. Disponibilidade/folga · 14. Vídeo-correção · 15. Payout/comissão · 16. Presença em aula (endpoint)

**Admin avançado:**
17. CRUD aula · staff · unit settings · multi-unit agregado
18. Cupons · permissões granular · import CSV · desafios · ponto eletrônico · PDV/PIX presencial

**Config externa (não é código, são chaves):** Asaas (pagamento), OneSignal (push), SMS provider (OTP), LLM (IA coach).

---

## 6. Fases recomendadas (proposta)

- **F0 — Design System** (1 base): tokens, componentes RN (Btn, Tag, Icon, TabBar, Phone…) portados do `mitra-ds.jsx` para React Native. Pré-requisito de tudo.
- **F1 — App aluno núcleo** (~30 telas): tudo do §1 que é ✅/⚠️ leve. Backend só ajustes pequenos (catálogo exercícios, pausar plano, anamnese, delete account endpoint).
- **F2 — Mensageria + Coach chat**: o diferencial. Backend novo #1.
- **F3 — Coach app**: §3, backend #13-16.
- **F4 — Social/premium**: §2, backend #5-12.
- **F5 — Admin web avançado**: §4, backend #17-18.

Cada fase = spec própria + plano de implementação.
