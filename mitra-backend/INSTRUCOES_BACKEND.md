# MITRA Academia — Guia Completo do Backend

> **Versão:** 1.0 · **Data:** 12/03/2026 · **Stack:** Supabase (Auth + DB + Edge Functions + Realtime + Storage)

---

## Sumário

1. [Visão Geral da Arquitetura](#1-visão-geral-da-arquitetura)
2. [Estrutura do Repositório](#2-estrutura-do-repositório)
3. [Setup Inicial — Do Zero ao Funcionando](#3-setup-inicial--do-zero-ao-funcionando)
4. [Banco de Dados — Schema Completo](#4-banco-de-dados--schema-completo)
5. [Autenticação e Autorização](#5-autenticação-e-autorização)
6. [Edge Functions — Referência Completa da API](#6-edge-functions--referência-completa-da-api)
7. [Integração Control iD — Reconhecimento Facial](#7-integração-control-id--reconhecimento-facial)
8. [Integração Asaas — Pagamentos](#8-integração-asaas--pagamentos)
9. [Integrações Externas (OneSignal, Resend, PostHog, Sentry)](#9-integrações-externas)
10. [Cron Jobs e Automações](#10-cron-jobs-e-automações)
11. [Storage — Buckets e Políticas](#11-storage--buckets-e-políticas)
12. [Realtime — Canais e Subscriptions](#12-realtime--canais-e-subscriptions)
13. [Row Level Security (RLS) — Políticas Completas](#13-row-level-security-rls)
14. [LGPD — Compliance e Proteção de Dados](#14-lgpd--compliance-e-proteção-de-dados)
15. [Deploy em Produção](#15-deploy-em-produção)
16. [Variáveis de Ambiente](#16-variáveis-de-ambiente)
17. [Troubleshooting e FAQ](#17-troubleshooting-e-faq)

---

## 1. Visão Geral da Arquitetura

### Stack (100% Free Tier)

| Serviço | Uso | Limite Free |
|---------|-----|-------------|
| **Supabase** | Auth, DB, Edge Functions, Realtime, Storage | 50k MAU, 500MB DB, 1GB storage |
| **Asaas** | Pagamentos (PIX, Boleto, Cartão) | Taxa por transação apenas |
| **OneSignal** | Push Notifications | 10k subscribers |
| **Resend** | Email transacional | 3k emails/mês |
| **PostHog** | Analytics/Events | 1M eventos/mês |
| **Sentry** | Error monitoring | 5k eventos/mês |
| **Vercel** | Hosting admin dashboard (Next.js) | 100GB bandwidth |

### Padrão Arquitetural

- **Event Sourcing + CQRS**: Todos os eventos são armazenados na tabela `events` (append-only) para audit trail e analytics
- **Edge Functions**: API REST stateless, chamadas via HTTPS
- **pg_cron**: Substitui Trigger.dev/BullMQ para jobs recorrentes (custo zero)
- **Realtime**: WebSocket nativo do Supabase para ocupação ao vivo e notificações

### Fluxo Principal — Check-in Facial

```
Aluno → Totem Control iD → Identificação Facial Local (<1s)
  → Webhook para Edge Function (controlid-webhook)
    → validate_access() SQL (verifica assinatura, plano, pagamentos)
      → Resposta: authorized/denied → Totem abre/bloqueia catraca
    → process_checkin() SQL (registra check-in, atualiza ocupação, evento)
    → Push Notification via OneSignal
    → Realtime: atualiza ocupação no app
```

---

## 2. Estrutura do Repositório

```
mitra-backend/
├── supabase/
│   ├── migrations/
│   │   ├── 00001_initial_schema.sql      # Schema completo (28 tabelas, enums, RLS, triggers, functions)
│   │   └── 00002_extras_rls_cron_storage.sql  # RLS extras, storage, cron jobs, LGPD functions
│   ├── functions/
│   │   ├── controlid-webhook/index.ts     # Webhook dos totens (check-in/check-out)
│   │   ├── controlid-sync/index.ts        # Sync dispositivos (cada 5min)
│   │   ├── app-api/index.ts               # API do app mobile (perfil, treinos, aulas, pagamentos)
│   │   ├── admin-api/index.ts             # API do dashboard admin (KPIs, membros, financeiro)
│   │   ├── auth-hooks/index.ts            # Hooks de autenticação (signup, onboard, push-token)
│   │   ├── face-enrollment/index.ts       # Cadastro facial (enroll, re-enroll, status)
│   │   ├── payment-webhook/index.ts       # Webhook do Asaas (pagamentos)
│   │   ├── email-notifications/index.ts   # Envio de emails via Resend
│   │   ├── calculate-metrics/index.ts     # Cálculo de métricas (diárias, mensais, por user)
│   │   └── process-overdue/index.ts       # Processamento de inadimplência
│   └── seed/
│       └── seed.sql                       # Dados iniciais (org, gyms, planos, exercícios)
├── config/
│   ├── supabase-config.toml               # Config do Supabase CLI
│   └── .env.example                       # Variáveis de ambiente
├── types/
│   └── database.ts                        # TypeScript types para todas as entidades
├── .gitignore
└── INSTRUCOES_BACKEND.md                  # ← Este documento
```

---

## 3. Setup Inicial — Do Zero ao Funcionando

### Pré-requisitos

- Node.js 18+
- Supabase CLI (`npm install -g supabase`)
- Conta Supabase (https://supabase.com)
- Git

### Passo 1: Criar projeto no Supabase

1. Acesse https://supabase.com/dashboard
2. Clique em "New Project"
3. Nome: `mitra-academia`
4. Senha do banco: **anote e guarde**
5. Região: **South America (São Paulo)** ← importante para latência
6. Aguarde o provisionamento (~2min)

### Passo 2: Anotar credenciais

No dashboard do projeto, vá em **Settings → API**:

```env
SUPABASE_URL=https://xxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...
```

### Passo 3: Setup local

```bash
git clone <repo-url> mitra-backend
cd mitra-backend

# Copiar env
cp config/.env.example .env.local

# Preencher .env.local com as credenciais reais
# NUNCA commitar .env.local

# Iniciar Supabase local (opcional, para dev)
supabase init
supabase start
```

### Passo 4: Executar migrations

```bash
# Via CLI (projeto linkado)
supabase link --project-ref <project-id>
supabase db push

# Ou via SQL Editor no dashboard:
# 1. Copie o conteúdo de 00001_initial_schema.sql → Execute
# 2. Copie o conteúdo de 00002_extras_rls_cron_storage.sql → Execute
```

### Passo 5: Executar seed

```bash
# Via CLI
supabase db seed

# Ou copie seed.sql no SQL Editor do dashboard
```

### Passo 6: Deploy Edge Functions

```bash
# Deploy de todas as functions
supabase functions deploy controlid-webhook
supabase functions deploy controlid-sync
supabase functions deploy app-api
supabase functions deploy admin-api
supabase functions deploy auth-hooks
supabase functions deploy face-enrollment
supabase functions deploy payment-webhook
supabase functions deploy email-notifications
supabase functions deploy calculate-metrics
supabase functions deploy process-overdue

# Configurar secrets (variáveis de ambiente)
supabase secrets set CONTROLID_USERNAME=admin
supabase secrets set CONTROLID_PASSWORD=admin
supabase secrets set ASAAS_API_KEY=xxxx
supabase secrets set ASAAS_WEBHOOK_TOKEN=xxxx
supabase secrets set ONESIGNAL_APP_ID=xxxx
supabase secrets set ONESIGNAL_API_KEY=xxxx
supabase secrets set RESEND_API_KEY=re_xxxx
supabase secrets set POSTHOG_API_KEY=phc_xxxx
supabase secrets set SENTRY_DSN=https://xxxx@sentry.io/xxxx
```

### Passo 7: Configurar Auth providers

No dashboard: **Authentication → Providers**

- **Email**: Habilitado (padrão)
- **Google OAuth**: Configurar `client_id` e `client_secret`
- **Apple Sign-In**: Configurar `client_id` e `client_secret`

Redirect URLs:
```
http://localhost:3000/**
http://localhost:8081/**
exp://localhost:8081
mitra://
```

### Passo 8: Habilitar extensões

No SQL Editor:
```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
```

### Passo 9: Ativar cron jobs

Após deploy, descomentar os cron jobs na migration 00002, substituindo:
- `current_setting('app.supabase_url')` → URL real do Supabase
- `current_setting('app.service_role_key')` → Service Role Key real

---

## 4. Banco de Dados — Schema Completo

### Enums

| Enum | Valores |
|------|---------|
| `subscription_status` | `active`, `inactive`, `pending`, `paused`, `cancelled` |
| `payment_status` | `pending`, `confirmed`, `overdue`, `refunded`, `failed` |
| `payment_method` | `pix`, `credit_card`, `boleto`, `cash` |
| `checkin_method` | `facial_controlid`, `manual`, `legacy` |
| `booking_status` | `confirmed`, `cancelled`, `no_show`, `attended`, `waitlist` |
| `equipment_status` | `active`, `maintenance`, `broken`, `retired` |
| `user_role` | `student`, `instructor`, `receptionist`, `manager`, `owner`, `admin` |
| `device_status` | `online`, `offline`, `contingency`, `maintenance` |
| `event_category` | `access`, `subscription`, `payment`, `workout`, `class`, `admin`, `system`, `controlid` |

### Tabelas (28 total)

#### Core

| Tabela | Descrição | RLS |
|--------|-----------|-----|
| `organizations` | Rede de academias (MITRA) | ✅ |
| `gyms` | 5 unidades com dados Control iD | ✅ |
| `plans` | Plano Único (R$140) e Total (R$180) | ✅ |
| `plan_price_history` | Histórico de preços para auditoria | ✅ |
| `profiles` | Perfil do usuário (auth trigger) com dados faciais | ✅ |

#### Assinaturas e Pagamentos

| Tabela | Descrição | RLS |
|--------|-----------|-----|
| `subscriptions` | Assinatura ativa do aluno | ✅ |
| `payments` | Cobranças Asaas (PIX, boleto, cartão) | ✅ |

#### Check-in e Acesso

| Tabela | Descrição | RLS |
|--------|-----------|-----|
| `check_ins` | Registro de entrada/saída | ✅ |
| `controlid_devices` | Dispositivos Control iD por unidade | ✅ |
| `controlid_event_log` | Log bruto de eventos dos totens | ✅ |
| `user_face_data` | Metadados do cadastro facial | ✅ |

#### Treinos

| Tabela | Descrição | RLS |
|--------|-----------|-----|
| `exercises` | Catálogo de exercícios | ✅ |
| `workout_templates` | Templates criados por instrutores | ✅ |
| `workout_template_exercises` | Exercícios do template | ✅ |
| `user_workout_plans` | Plano atribuído ao aluno | ✅ |
| `workout_sessions` | Sessão de treino em andamento | ✅ |
| `workout_session_sets` | Sets registrados na sessão | ✅ |

#### Aulas

| Tabela | Descrição | RLS |
|--------|-----------|-----|
| `class_types` | Tipos (Spinning, Yoga, etc.) | ✅ |
| `class_schedules` | Agenda de aulas | ✅ |
| `class_bookings` | Reservas com waitlist | ✅ |

#### Métricas e Analytics

| Tabela | Descrição | RLS |
|--------|-----------|-----|
| `gym_daily_metrics` | Métricas diárias por academia | ✅ |
| `gym_monthly_metrics` | Métricas mensais por academia | ✅ |
| `user_daily_metrics` | Métricas diárias por aluno | ✅ |

#### Sistema

| Tabela | Descrição | RLS |
|--------|-----------|-----|
| `events` | Event sourcing (append-only) | ✅ |
| `notifications` | Notificações push/email | ✅ |
| `notification_preferences` | Preferências do aluno | ✅ |
| `equipment` | Equipamentos por academia | ✅ |
| `physical_assessments` | Avaliações físicas | ✅ |

### Functions SQL Principais

#### `validate_access(p_user_id, p_gym_id)`

Valida se o aluno pode acessar uma academia. Retorna JSON:
```json
{
  "authorized": true,
  "user_name": "João Silva",
  "plan_slug": "total",
  "message": "Bem-vindo, João!"
}
```

Regras de validação:
1. Perfil existe e é `student`
2. Tem assinatura `active`
3. Plano permite acesso à unidade (Único = só home_gym, Total = todas)
4. Não tem pagamento `overdue` há mais de 7 dias

#### `process_checkin(p_user_id, p_gym_id, p_method, p_device_id)`

Registra check-in e atualiza métricas:
1. Insere na tabela `check_ins`
2. Incrementa `current_occupancy` da gym
3. Registra evento no event sourcing
4. Atualiza `last_checkin_at` e `total_checkins` do perfil

#### `update_user_streak(p_user_id)`

Calcula sequência (streak) de dias consecutivos de treino.

#### `record_event(category, type, aggregate_type, aggregate_id, actor_id, data, metadata, gym_id)`

Insere evento na tabela append-only para audit trail.

#### `export_user_data(target_user_id)` — LGPD

Exporta TODOS os dados do usuário em JSON (perfil, assinaturas, pagamentos, check-ins, treinos, notificações, dados faciais).

#### `anonymize_user(target_user_id)` — LGPD

Anonimiza dados pessoais (nome, CPF, telefone, foto) e remove dados faciais. Mantém dados estatísticos anônimos.

---

## 5. Autenticação e Autorização

### Fluxo de Auth

```
App Mobile → supabase.auth.signUp({ email, password })
  → Trigger: handle_new_user() → Cria profile com role='student'
  → Edge Function: auth-hooks/signup → Email de boas-vindas, PostHog track
```

### Roles (Hierarquia)

| Role | Permissões |
|------|-----------|
| `student` | Ver próprios dados, criar check-ins, reservar aulas |
| `instructor` | Student + ver alunos atribuídos, criar templates de treino |
| `receptionist` | Instructor + criar membros, ver todos os alunos, check-in manual |
| `manager` | Receptionist + ver financeiro, métricas, gerenciar staff |
| `owner` | Manager + configurar dispositivos, ver todas unidades |
| `admin` | Acesso total ao sistema |

### Helper Function: `is_staff()`

```sql
CREATE FUNCTION is_staff() RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND role IN ('instructor','receptionist','manager','owner','admin')
  );
$$ LANGUAGE sql SECURITY DEFINER;
```

Usada em todas as RLS policies para verificação de staff.

---

## 6. Edge Functions — Referência Completa da API

### Base URL

```
https://<project-ref>.supabase.co/functions/v1/
```

### Headers obrigatórios

```
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

---

### 6.1 `app-api` — API do App Mobile

#### Perfil

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/app-api/profile/me` | Dados do perfil logado |
| PUT | `/app-api/profile/update` | Atualizar perfil |
| POST | `/app-api/profile/avatar` | Upload de avatar |

#### Assinaturas

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/app-api/subscriptions/current` | Assinatura ativa |
| GET | `/app-api/subscriptions/history` | Histórico |
| POST | `/app-api/subscriptions/upgrade` | Upgrade Único → Total |
| POST | `/app-api/subscriptions/cancel` | Cancelar assinatura |

**Body do cancel:**
```json
{ "reason": "Motivo do cancelamento" }
```

#### Check-ins

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/app-api/checkins/history?page=1&limit=20` | Histórico paginado |
| GET | `/app-api/checkins/today` | Check-in de hoje |
| GET | `/app-api/checkins/stats` | Estatísticas (streak, total, média) |

**Response de stats:**
```json
{
  "total_checkins": 145,
  "current_streak": 12,
  "longest_streak": 30,
  "this_month": 18,
  "avg_duration": 67,
  "favorite_gym": "MITRA Araruama"
}
```

#### Academias

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/app-api/gyms/list` | Todas as unidades com ocupação |
| GET | `/app-api/gyms/{gym_id}/classes` | Agenda de aulas da unidade |

**Response de list:**
```json
{
  "gyms": [
    {
      "id": "...",
      "name": "MITRA Araruama",
      "current_occupancy": 45,
      "capacity": 120,
      "occupancy_pct": 38,
      "controlid_status": "online"
    }
  ]
}
```

#### Treinos

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/app-api/workouts/plans` | Planos de treino atribuídos |
| POST | `/app-api/workouts/sessions/start` | Iniciar sessão |
| POST | `/app-api/workouts/sessions/complete` | Finalizar sessão |

**Body do start:**
```json
{ "plan_id": "uuid" }
```

**Body do complete:**
```json
{
  "session_id": "uuid",
  "total_volume": 12500,
  "total_sets": 24,
  "notes": "Treino pesado hoje"
}
```

#### Aulas

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/app-api/classes/book` | Reservar aula (com waitlist automático) |
| POST | `/app-api/classes/cancel` | Cancelar reserva |
| GET | `/app-api/classes/my-bookings` | Minhas reservas |

**Body do book:**
```json
{ "schedule_id": "uuid" }
```

**Lógica de waitlist:**
- Se `current_bookings < max_capacity` → status `confirmed`
- Se lotado → status `waitlist`
- Se alguém cancela → trigger `promote_waitlist()` promove próximo da fila

#### Pagamentos

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/app-api/payments/history` | Histórico |
| GET | `/app-api/payments/pending` | Pagamentos pendentes |
| POST | `/app-api/payments/create` | Criar cobrança via Asaas |

**Body do create:**
```json
{
  "amount": 140.00,
  "method": "pix",
  "description": "Mensalidade - Março 2026"
}
```

**Response (PIX):**
```json
{
  "payment_id": "uuid",
  "asaas_id": "pay_xxx",
  "pix_code": "00020126...",
  "invoice_url": "https://sandbox.asaas.com/i/xxx"
}
```

#### Notificações

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/app-api/notifications/list?page=1` | Lista paginada |
| GET | `/app-api/notifications/unread-count` | Contador de não lidas |
| POST | `/app-api/notifications/read` | Marcar como lida |
| GET | `/app-api/notifications/preferences` | Preferências |
| PUT | `/app-api/notifications/preferences` | Atualizar preferências |

#### Avaliações Físicas

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/app-api/assessments/list` | Todas as avaliações |
| GET | `/app-api/assessments/latest` | Última avaliação |

---

### 6.2 `admin-api` — API do Dashboard Admin

**Requer role:** `receptionist`, `manager`, `owner`, ou `admin`

#### Dashboard

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/admin-api/dashboard` | KPIs + ocupação + dispositivos |

**Response:**
```json
{
  "kpis": {
    "active_members": 450,
    "mrr": 72000,
    "today_checkins": 87,
    "churn_this_month": 5,
    "pending_payments": 12,
    "enrollment_rate": 85
  },
  "gyms": [
    {
      "id": "...",
      "name": "MITRA Araruama",
      "current_occupancy": 45,
      "capacity": 120,
      "occupancy_pct": 38,
      "controlid_status": "online"
    }
  ],
  "devices": [...]
}
```

#### Membros

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/admin-api/members?page=1&search=João&face_enrolled=true` | Lista com filtros |
| POST | `/admin-api/members/create` | Criar membro (auth + profile + subscription) |
| GET | `/admin-api/members/{user_id}` | Detalhe completo do membro |

**Body do create:**
```json
{
  "email": "joao@email.com",
  "password": "senha123",
  "full_name": "João Silva",
  "cpf": "123.456.789-00",
  "phone": "(22) 99999-0000",
  "plan_id": "20000000-0000-0000-0000-000000000001",
  "home_gym_id": "10000000-0000-0000-0000-000000000001"
}
```

#### Financeiro

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/admin-api/financial/overview` | Resumo (90 dias) |
| GET | `/admin-api/financial/by-gym` | Métricas por unidade |

#### Analytics

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/admin-api/analytics/checkins-by-hour?gym_id=x&days=30` | Distribuição por hora |
| GET | `/admin-api/analytics/daily-metrics?gym_id=x&days=30` | Métricas diárias |
| GET | `/admin-api/analytics/monthly-metrics?year=2026` | Métricas mensais |

#### Dispositivos

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/admin-api/devices` | Lista todos os dispositivos |
| POST | `/admin-api/devices/register` | Registrar novo dispositivo (owner/admin) |
| POST | `/admin-api/devices/sync` | Trigger sync manual |

#### Treinos (Admin)

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/admin-api/workouts/templates` | Criar template de treino |
| POST | `/admin-api/workouts/assign` | Atribuir plano ao aluno |
| GET | `/admin-api/workouts/exercises` | Listar exercícios |
| POST | `/admin-api/workouts/exercises` | Criar exercício |

#### Relatórios

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/admin-api/reports/export?type=members` | Exportar membros |
| GET | `/admin-api/reports/export?type=checkins&since=2026-01-01` | Exportar check-ins |
| GET | `/admin-api/reports/export?type=financial` | Exportar financeiro |

---

### 6.3 `controlid-webhook` — Webhook dos Totens

**Chamado pelo dispositivo Control iD, NÃO pelo app.**

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/controlid-webhook` | Evento de acesso |

**Payload recebido:**
```json
{
  "device_id": "ABC123",
  "user_id": 42,
  "event_type": "identification",
  "portal_id": 1,
  "timestamp": "2026-03-12T10:30:00",
  "confidence": 0.95,
  "direction": "in"
}
```

**Tipos de evento tratados:**
- `identification` → Validar acesso e autorizar/negar
- `check_out` → Registrar saída e calcular duração
- `mode_change` → Contingência (offline) / Normal

---

### 6.4 `controlid-sync` — Sincronização

**Executado a cada 5 minutos via pg_cron.**

Ações:
1. Login em cada dispositivo via `/login.fcgi`
2. Coleta system info (RAM, flash, uptime, users_count)
3. Sincroniza novos usuários cadastrados → Control iD
4. Bloqueia usuários inadimplentes no dispositivo
5. Atualiza `controlid_devices` no banco

---

### 6.5 `face-enrollment` — Cadastro Facial

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/face-enrollment/enroll` | Cadastrar rosto |
| GET | `/face-enrollment/status` | Status do cadastro |
| POST | `/face-enrollment/re-enroll` | Recadastrar rosto |

**Body do enroll:**
```json
{
  "photo": "<base64_da_foto>",
  "gym_id": "uuid"
}
```

**Fluxo:**
1. App captura foto do rosto
2. Envia para Edge Function
3. Function cria user no Control iD via `/create_objects.fcgi`
4. Envia foto via `/user_set_image.fcgi` (octet-stream)
5. Parâmetros: `match=true`, `keep_user_image=0` (LGPD - não armazena imagem)
6. Se Plano Total: replica em TODOS os dispositivos das 5 unidades
7. Atualiza `profiles.face_enrolled = true`

---

### 6.6 `payment-webhook` — Webhook Asaas

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/payment-webhook` | Evento de pagamento |

**Eventos tratados:**
- `PAYMENT_CONFIRMED` → Marca como `confirmed`, ativa assinatura se necessário
- `PAYMENT_OVERDUE` → Marca como `overdue`, notifica aluno
- `PAYMENT_REFUNDED` → Marca como `refunded`
- `PAYMENT_RECEIVED` → Mesmo que confirmed
- `PAYMENT_CREATED` → Log apenas

---

### 6.7 `auth-hooks` — Hooks de Autenticação

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/auth-hooks/signup` | Pós-signup: atualiza profile, email welcome |
| POST | `/auth-hooks/push-token` | Salvar token OneSignal/Expo |
| POST | `/auth-hooks/onboard` | Marcar onboarding completo |
| POST | `/auth-hooks/password-reset` | Log de reset de senha |

---

### 6.8 `email-notifications` — Emails via Resend

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/email-notifications` | Enviar email |

**Body:**
```json
{
  "type": "welcome",
  "user_id": "uuid",
  "data": {
    "gym_name": "MITRA Araruama",
    "plan_name": "Plano Total"
  }
}
```

**Tipos disponíveis:**
- `welcome` — Boas-vindas
- `payment_confirmed` — Pagamento confirmado
- `payment_overdue` — Pagamento em atraso
- `payment_reminder` — Lembrete (vence em 3 dias)
- `subscription_cancelled` — Cancelamento
- `face_enrolled` — Cadastro facial OK
- `weekly_summary` — Resumo semanal
- `checkin_milestone` — Marco (50, 100, 200 check-ins)
- `inactivity_alert` — Inatividade (7+ dias)
- `password_reset` — Senha redefinida

---

### 6.9 `calculate-metrics` — Métricas

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/calculate-metrics` | Calcular métricas |

**Body:**
```json
{ "type": "daily" }    // ou "monthly" ou "user-daily"
```

---

### 6.10 `process-overdue` — Inadimplência

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/process-overdue` | Processar inadimplentes |

**Ações executadas:**
1. Marca pagamentos vencidos como `overdue`
2. Envia push + email para cada inadimplente
3. Pausa assinaturas com > 15 dias de atraso
4. Sinaliza bloqueio nos dispositivos Control iD
5. Envia lembretes para pagamentos que vencem em 3 dias

---

## 7. Integração Control iD — Reconhecimento Facial

### Resumo da API Control iD

| Endpoint | Método | Uso |
|----------|--------|-----|
| `/login.fcgi` | POST | Autenticação (retorna session token) |
| `/create_objects.fcgi` | POST | Criar usuários no dispositivo |
| `/load_objects.fcgi` | POST | Listar usuários/configurações |
| `/modify_objects.fcgi` | POST | Atualizar usuários |
| `/destroy_objects.fcgi` | POST | Remover usuários |
| `/user_set_image.fcgi` | POST | Enviar foto facial (octet-stream) |
| `/execute_actions.fcgi` | POST | Abrir catraca remotamente |
| `/system_information.fcgi` | POST | Info do hardware |

### Modo de Operação: **Mode Pro** (Recomendado)

- **Identificação Local**: O totem faz o reconhecimento facial localmente (< 1s)
- **Autorização Server-Side**: Após identificar, envia webhook para o servidor que decide se autoriza ou nega
- **Vantagem**: Velocidade do local + lógica de negócio no servidor

### Configuração do Dispositivo

```
# No Control iD Access Manager:
1. Modo de operação: "Pro" (identificação local + autorização remota)
2. Webhook URL: https://<project>.supabase.co/functions/v1/controlid-webhook
3. Liveness Mode: 1 (anti-spoofing básico) ou 2 (avançado)
4. keep_user_image: 0 (LGPD - não armazena foto original)
```

### Fluxo Completo de Check-in

```
1. Aluno se posiciona no totem
2. Control iD identifica rosto localmente (< 1s)
3. Envia webhook com: device_id, user_id, event_type, confidence
4. Edge Function controlid-webhook recebe
5. Busca profile pelo controlid_user_id
6. Chama validate_access(user_uuid, gym_uuid)
   - Verifica assinatura ativa
   - Verifica se plano permite acesso à unidade
   - Verifica inadimplência (< 7 dias overdue OK)
7. Se autorizado:
   - Responde { authorized: true, user_name: "João" }
   - Totem mostra nome e abre catraca
   - Chama process_checkin()
   - Envia push: "Check-in confirmado na MITRA Araruama"
   - Atualiza ocupação via Realtime
8. Se negado:
   - Responde { authorized: false, message: "Pagamento pendente" }
   - Totem mostra mensagem e NÃO abre
   - Envia push com motivo
```

### Plano Único vs Total

| Aspecto | Plano Único (R$140) | Plano Total (R$180) |
|---------|-------|---------|
| Unidades | Apenas home_gym | Todas as 5 |
| Aulas especiais | Não | Sim |
| Cadastro facial | 1 dispositivo | 5 dispositivos |
| Control iD Group | `group_unico_{gym_slug}` | `group_total` |

### Contingência (Offline)

Se o totem perder conexão com o servidor:
- Entra em modo `contingency`
- Autoriza com base nos dados locais (última sync)
- Quando reconecta, eventos são processados retroativamente

---

## 8. Integração Asaas — Pagamentos

### Ambiente

| | Sandbox | Produção |
|--|---------|----------|
| URL | `https://sandbox.asaas.com/api/v3` | `https://api.asaas.com/v3` |
| API Key | Prefixo `$aact_...` | Prefixo `$aact_...` |

### Fluxo de Pagamento

```
1. App chama POST /app-api/payments/create
2. Edge Function cria customer no Asaas (se não existe)
3. Cria payment no Asaas com método escolhido
4. Se PIX: retorna pix_code (copia e cola) + invoice_url
5. Se Boleto: retorna boleto_url
6. Se Cartão: processa na hora
7. Asaas envia webhook para /payment-webhook
8. Edge Function atualiza status no banco
```

### Webhook Asaas

Configurar no painel Asaas:
```
URL: https://<project>.supabase.co/functions/v1/payment-webhook
Eventos: PAYMENT_CONFIRMED, PAYMENT_OVERDUE, PAYMENT_REFUNDED, PAYMENT_RECEIVED
Token: (mesmo valor de ASAAS_WEBHOOK_TOKEN)
```

---

## 9. Integrações Externas

### OneSignal (Push Notifications)

**Setup:**
1. Criar app no OneSignal
2. Configurar FCM (Android) e APNs (iOS)
3. Salvar `ONESIGNAL_APP_ID` e `ONESIGNAL_API_KEY`

**Uso no backend:**
```typescript
await fetch("https://onesignal.com/api/v1/notifications", {
  method: "POST",
  headers: {
    Authorization: `Basic ${ONESIGNAL_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    app_id: ONESIGNAL_APP_ID,
    include_external_user_ids: [userId],
    headings: { en: "Check-in confirmado!" },
    contents: { en: "Bom treino na MITRA Araruama" },
    data: { type: "checkin", gym_id: gymId },
  }),
});
```

### Resend (Email)

**Setup:**
1. Criar conta em resend.com
2. Verificar domínio `mitraacademia.com.br`
3. Salvar `RESEND_API_KEY`

**Limite free:** 3.000 emails/mês (suficiente para ~500 membros)

### PostHog (Analytics)

**Eventos trackeados:**
- `user_signup` — Novo cadastro
- `checkin` — Check-in
- `payment_created` — Pagamento criado
- `subscription_cancelled` — Cancelamento

### Sentry (Error Monitoring)

Configurado em todas as Edge Functions via `SENTRY_DSN`.

---

## 10. Cron Jobs e Automações

| Job | Frequência | Edge Function | Descrição |
|-----|-----------|---------------|-----------|
| `controlid-sync` | */5 * * * * | controlid-sync | Sync dispositivos |
| `daily-metrics` | 55 23 * * * | calculate-metrics (daily) | Métricas diárias |
| `user-daily-metrics` | 58 23 * * * | calculate-metrics (user-daily) | Métricas por aluno |
| `monthly-metrics` | 30 0 1 * * | calculate-metrics (monthly) | Métricas mensais |
| `process-overdue` | 0 8 * * * | process-overdue | Inadimplência |
| `check-renewals` | 0 7 * * * | SQL direto | Renovação de assinaturas |
| `reset-occupancy` | 0 0 * * * | SQL direto | Zerar ocupação meia-noite |
| `lgpd-face-cleanup` | 0 2 * * * | SQL direto | Limpar dados faciais (30d pós-cancel) |

**Como ativar:** Descomentar os `SELECT cron.schedule(...)` na migration 00002 após deploy, substituindo URL e key reais.

---

## 11. Storage — Buckets e Políticas

| Bucket | Público | Limite | MIME Types |
|--------|---------|--------|------------|
| `avatars` | Sim | 2MB | jpeg, png, webp |
| `exercise-videos` | Sim | 50MB | mp4, webm |
| `face-photos` | Não | 5MB | jpeg, png |
| `documents` | Não | 10MB | pdf, jpeg, png |

### Upload de Avatar (exemplo app)

```typescript
const { data, error } = await supabase.storage
  .from('avatars')
  .upload(`${userId}/avatar.jpg`, file, {
    contentType: 'image/jpeg',
    upsert: true,
  });

const url = supabase.storage.from('avatars').getPublicUrl(`${userId}/avatar.jpg`);
```

---

## 12. Realtime — Canais e Subscriptions

### Tabelas com Realtime habilitado

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE gyms;       -- Ocupação ao vivo
ALTER PUBLICATION supabase_realtime ADD TABLE check_ins;   -- Novos check-ins
ALTER PUBLICATION supabase_realtime ADD TABLE notifications; -- Push em tempo real
```

### Uso no app (exemplo)

```typescript
// Ocupação ao vivo de uma academia
const channel = supabase
  .channel('gym-occupancy')
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'public',
    table: 'gyms',
    filter: `id=eq.${gymId}`,
  }, (payload) => {
    setOccupancy(payload.new.current_occupancy);
  })
  .subscribe();

// Notificações em tempo real
const notifChannel = supabase
  .channel('my-notifications')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'notifications',
    filter: `user_id=eq.${userId}`,
  }, (payload) => {
    showNotification(payload.new);
  })
  .subscribe();
```

---

## 13. Row Level Security (RLS)

**Todas as 28 tabelas têm RLS habilitado.** Resumo das políticas:

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|--------|--------|--------|--------|--------|
| profiles | own + staff | trigger | own + staff | — |
| subscriptions | own + staff | staff | staff | — |
| payments | own + staff | auth | staff | — |
| check_ins | own + staff | auth | — | — |
| notifications | own | system | own (read_at) | — |
| gyms | todos | — | staff | — |
| plans | todos | — | staff | — |
| exercises | todos | staff | staff | — |
| class_bookings | own + staff | own | own + staff | — |
| events | staff | auth + service | — | — |
| controlid_devices | staff | owner/admin | owner/admin | — |
| gym_*_metrics | staff | service | service | — |
| equipment | todos | staff | staff | — |

---

## 14. LGPD — Compliance e Proteção de Dados

### Dados Sensíveis Identificados

| Dado | Classificação | Tabela |
|------|--------------|--------|
| CPF | PII | profiles |
| Foto facial | Biométrico (sensível) | user_face_data |
| Telefone | PII | profiles |
| Email | PII | auth.users |
| Endereço | PII | — (não coletado) |

### Medidas Implementadas

1. **Facial**: `keep_user_image=0` no Control iD — só o template matemático é armazenado
2. **Retenção**: Dados faciais deletados 30 dias após cancelamento (cron `lgpd-face-cleanup`)
3. **Exportação**: Function `export_user_data()` para portabilidade
4. **Anonimização**: Function `anonymize_user()` para direito ao esquecimento
5. **Consentimento**: Aceite explícito no onboarding do app
6. **RLS**: Isolamento de dados por usuário em todas as tabelas
7. **Audit Trail**: Tabela `events` registra todas as operações LGPD

### Fluxo de Exclusão de Dados

```
1. Aluno solicita exclusão (app ou recepção)
2. Admin chama anonymize_user(user_id)
3. Perfil anonimizado (nome="Usuário Removido", CPF=null, etc.)
4. Dados faciais deletados de todos os dispositivos Control iD
5. Notificações e preferências removidas
6. Check-ins e pagamentos mantidos anônimos (para contabilidade)
7. Evento registrado para auditoria
```

---

## 15. Deploy em Produção

### Checklist de Deploy

- [ ] Criar projeto Supabase (região São Paulo)
- [ ] Executar migration 00001
- [ ] Executar migration 00002
- [ ] Executar seed.sql
- [ ] Habilitar extensões: `pg_cron`, `pg_net`
- [ ] Deploy de todas as 10 Edge Functions
- [ ] Configurar secrets (todas as variáveis .env)
- [ ] Configurar Auth providers (Google, Apple)
- [ ] Ativar cron jobs (descomentar na 00002)
- [ ] Configurar webhook Control iD em cada totem (5 unidades)
- [ ] Configurar webhook Asaas
- [ ] Verificar domínio no Resend
- [ ] Configurar OneSignal (FCM + APNs)
- [ ] Testar fluxo completo de check-in
- [ ] Testar fluxo de pagamento PIX
- [ ] Verificar RLS em todas as tabelas

### Monitoramento

- **Supabase Dashboard**: Logs de Edge Functions, DB usage, Auth metrics
- **Sentry**: Errors em tempo real
- **PostHog**: Funnel de conversão, retenção
- **Control iD**: Status via `/admin-api/devices`

---

## 16. Variáveis de Ambiente

```env
# Supabase
SUPABASE_URL=https://xxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...

# Control iD
CONTROLID_USERNAME=admin
CONTROLID_PASSWORD=admin
CONTROLID_IP_ARARUAMA=192.168.1.100
CONTROLID_IP_BACAXA=192.168.1.100
CONTROLID_IP_ITAUNA=192.168.1.100
CONTROLID_IP_LAGOA=192.168.1.100
CONTROLID_IP_PORTO_DA_ROCA=192.168.1.100

# Asaas
ASAAS_API_KEY=$aact_...
ASAAS_WEBHOOK_TOKEN=token_secreto
ASAAS_ENVIRONMENT=sandbox  # ou production

# OneSignal
ONESIGNAL_APP_ID=xxxx
ONESIGNAL_API_KEY=xxxx

# Resend
RESEND_API_KEY=re_xxxx

# Sentry
SENTRY_DSN=https://xxxx@sentry.io/xxxx

# PostHog
POSTHOG_API_KEY=phc_xxxx
POSTHOG_HOST=https://app.posthog.com
```

---

## 17. Troubleshooting e FAQ

### Edge Function retorna 500

1. Verificar logs: `supabase functions logs <function-name>`
2. Verificar secrets: `supabase secrets list`
3. Testar localmente: `supabase functions serve <function-name>`

### Control iD não envia webhook

1. Verificar conectividade do totem (ping)
2. Verificar URL do webhook no Access Manager
3. Verificar se a Edge Function está deployed
4. Verificar certificado SSL (Control iD requer HTTPS válido)

### RLS bloqueando query

1. Verificar se o JWT contém o user correto
2. Testar com service_role_key (bypass RLS) para isolar
3. Verificar a policy: `SELECT * FROM pg_policies WHERE tablename = 'tabela'`

### Pagamento não atualiza status

1. Verificar se o webhook Asaas está configurado
2. Verificar o token: `ASAAS_WEBHOOK_TOKEN` deve bater
3. Verificar logs da function `payment-webhook`

### Ocupação não zera à meia-noite

1. Verificar se pg_cron está habilitado: `SELECT * FROM cron.job`
2. Verificar se o job está ativo: `SELECT * FROM cron.job WHERE jobname = 'reset-occupancy'`

### Face enrollment falha

1. Verificar IP do dispositivo na tabela `controlid_devices`
2. Verificar credenciais: `CONTROLID_USERNAME` / `CONTROLID_PASSWORD`
3. Verificar se o dispositivo está online: `/system_information.fcgi`
4. Qualidade mínima da foto: iluminação frontal, sem óculos escuros

---

## Resumo de Arquivos

| Arquivo | Linhas | Descrição |
|---------|--------|-----------|
| `migrations/00001_initial_schema.sql` | ~1070 | Schema completo |
| `migrations/00002_extras_rls_cron_storage.sql` | ~280 | RLS, storage, cron, LGPD |
| `functions/controlid-webhook/index.ts` | ~350 | Webhook dos totens |
| `functions/controlid-sync/index.ts` | ~340 | Sync dispositivos |
| `functions/app-api/index.ts` | ~600+ | API mobile completa |
| `functions/admin-api/index.ts` | ~445 | API admin dashboard |
| `functions/auth-hooks/index.ts` | ~150 | Hooks de auth |
| `functions/face-enrollment/index.ts` | ~250 | Cadastro facial |
| `functions/payment-webhook/index.ts` | ~190 | Webhook Asaas |
| `functions/email-notifications/index.ts` | ~350 | Emails Resend |
| `functions/calculate-metrics/index.ts` | ~250 | Cálculo métricas |
| `functions/process-overdue/index.ts` | ~200 | Inadimplência |
| `seed/seed.sql` | ~78 | Dados iniciais |
| `types/database.ts` | ~238 | TypeScript types |
| `config/supabase-config.toml` | ~79 | Config Supabase |
| `config/.env.example` | ~45 | Variáveis ambiente |

**Total: ~4.700+ linhas de código backend**

---

> **MITRA Academia** — Backend completo, pronto para deploy.
> Próximo passo: Mobile App (React Native + Expo 52)
