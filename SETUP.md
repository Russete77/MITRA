# MITRA Academia — Guia de Setup & Testes

## Pré-requisitos

- **Node.js** >= 18
- **npm** >= 10
- **Projeto Supabase** com as Edge Functions deployadas (`mitra-backend/`)
- **Expo Go** no celular (iOS/Android) ou emulador
- **Conta staff** no Supabase (role: `manager`, `owner` ou `admin`) para o painel admin

---

## 1. Instalar dependências

Na raiz do monorepo:

```bash
cd MITRA
npm install
```

O Turborepo resolve todos os 3 workspaces (mitra-ui, mitra-app, mitra-admin).

---

## 2. Configurar variáveis de ambiente

### App Mobile (`mitra-app/.env`)

```bash
cp mitra-app/.env.example mitra-app/.env
```

Edite com os valores reais do seu projeto Supabase:

```
EXPO_PUBLIC_SUPABASE_URL=https://SEU_PROJETO.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...sua_anon_key...
```

### Admin Dashboard (`mitra-admin/.env.local`)

```bash
cp mitra-admin/.env.example mitra-admin/.env.local
```

Edite:

```
NEXT_PUBLIC_SUPABASE_URL=https://SEU_PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...sua_anon_key...
```

> As duas apps usam o **mesmo** projeto Supabase (mesma URL e anon key).

---

## 3. Rodar tudo junto (Turborepo)

```bash
npm run dev
```

Isso inicia simultaneamente:

| Workspace     | Porta  | O que faz                      |
|---------------|--------|--------------------------------|
| mitra-app     | :8081  | Expo dev server (Metro)        |
| mitra-admin   | :3001  | Next.js admin dashboard        |

> O `mitra-ui` não tem script `dev` — é uma lib consumida pelas outras duas.

---

## 4. Rodar individualmente

### App Mobile

```bash
cd mitra-app
npx expo start
```

- Pressione **`s`** → trocar para Expo Go
- Escaneie o QR code no app **Expo Go** do celular
- Ou pressione **`a`** (Android emulator) / **`i`** (iOS simulator)

### Admin Dashboard

```bash
cd mitra-admin
npm run dev
```

Abra **http://localhost:3001** no navegador.

---

## 5. Testar funcionalidades

### App Mobile — Fluxo de teste

1. **Login/Registro** → Abra o app, crie uma conta ou use credenciais existentes
2. **Home** → Verifique cards de ocupação em tempo real, stats do usuário
3. **Treinos** → Selecione um plano, veja exercícios, inicie um treino
4. **Check-in** → Abra a câmera, escaneie um QR code (precisa de QR configurado na academia)
5. **Histórico** → Veja check-ins passados, streak, gráfico semanal
6. **Planos** → Veja plano atual, troque de plano
7. **Perfil** → Edite perfil, foto, notificações, histórico de pagamentos, cadastro facial

### Admin Dashboard — Fluxo de teste

1. **Login** → Use credenciais de um user com role `manager`/`owner`/`admin`
2. **Dashboard** → Verifique 6 KPIs, cards de ocupação por unidade, status dos dispositivos
3. **Membros** → Busque membros, filtre por cadastro facial, clique para ver detalhe
4. **Financeiro** → MRR, receita 90 dias (gráfico), distribuição por método de pagamento
5. **Analytics** → Check-ins por hora, métricas diárias/mensais, filtre por unidade
6. **Dispositivos** → Status Control iD, force sync manual
7. **Treinos** → Veja templates, crie novo template com exercícios da biblioteca

---

## 6. Backend (Supabase)

As Edge Functions precisam estar deployadas. Se ainda não fez:

```bash
cd mitra-backend

# Deploy de todas as funções
supabase functions deploy admin-api
supabase functions deploy app-api
supabase functions deploy auth-hooks
supabase functions deploy controlid-webhook
supabase functions deploy controlid-sync
supabase functions deploy face-enrollment
supabase functions deploy payment-webhook
supabase functions deploy email-notifications
supabase functions deploy calculate-metrics
supabase functions deploy process-overdue
```

E as migrations:

```bash
supabase db push
```

---

## 7. Dados de teste

Para testar com dados reais, você precisa de:

1. **Usuários** — Crie pelo menos 2-3 no Supabase Auth (um student, um manager)
2. **Academia(s)** — Insira na tabela `gyms` (nome, capacidade, slug)
3. **Planos** — Insira na tabela `plans` (mensal, trimestral, anual)
4. **Exercícios** — Insira na tabela `exercises` (nome, grupo muscular, equipamento)

Para popular rapidamente via SQL no Supabase Dashboard:

```sql
-- Criar academia de teste
INSERT INTO gyms (name, slug, capacity) VALUES
  ('MITRA Centro', 'mitra-centro', 80),
  ('MITRA Zona Sul', 'mitra-zona-sul', 60);

-- Criar planos
INSERT INTO plans (name, type, price, duration_months) VALUES
  ('Mensal', 'monthly', 99.90, 1),
  ('Trimestral', 'quarterly', 249.90, 3),
  ('Anual', 'yearly', 899.90, 12);
```

---

## 8. Estrutura do Monorepo

```
MITRA/
├── package.json          # Root — Turborepo workspaces
├── turbo.json            # Pipeline de tasks
├── mitra-ui/             # Design system compartilhado
│   └── src/
│       ├── components/   # 15 componentes React Native
│       └── tokens/       # cores, tipografia, espaçamento
├── mitra-app/            # App mobile (Expo SDK 55)
│   ├── app/              # Expo Router — file-based routing
│   │   ├── auth/         # Login, register, forgot-password
│   │   ├── (tabs)/       # 6 tabs — Home, Treinos, Check-in, Histórico, Planos, Perfil
│   │   └── settings/     # Edit profile, notifications, payments, facial enrollment
│   └── src/
│       ├── providers/    # AuthProvider
│       ├── hooks/        # useOccupancy, useProfile, useCheckins, useWorkout
│       ├── lib/          # supabase client, api helper
│       ├── utils/        # validation, date formatting
│       └── components/   # ErrorBoundary
├── mitra-admin/          # Admin Dashboard (Next.js 15)
│   └── src/
│       ├── app/
│       │   ├── login/        # Login staff
│       │   └── (admin)/      # Route group com sidebar
│       │       ├── dashboard/    # KPIs, ocupação, dispositivos
│       │       ├── members/      # Lista + detalhe [id]
│       │       ├── financial/    # MRR, receita, pagamentos
│       │       ├── analytics/    # Gráficos check-ins, métricas
│       │       ├── devices/      # Control iD monitoring
│       │       └── workouts/     # Templates, exercícios
│       ├── components/
│       │   ├── layout/       # Sidebar, PageHeader
│       │   ├── ui/           # KpiCard, OccupancyCard, DataTable
│       │   └── charts/       # Revenue, CheckinsByHour, DailyMetrics, Monthly, PaymentMethod
│       ├── hooks/            # useAuth, useDashboard
│       ├── lib/              # supabase, admin-api, utils
│       └── types/            # TypeScript interfaces
└── mitra-backend/        # Edge Functions (pré-existente)
    ├── supabase/functions/   # 11 Edge Functions
    └── supabase/migrations/  # 4 SQL migrations
```

---

## Troubleshooting

| Problema | Solução |
|----------|---------|
| `Module not found: @mitra/ui` | Rode `npm install` na raiz; verifique `metro.config.js` watchFolders |
| Admin não loga | Verifique se o user tem `role` = manager/owner/admin na tabela `profiles` |
| Edge Functions 401 | Verifique se `.env` tem a URL e anon key corretas |
| Expo QR não escaneando | Tente `npx expo start --tunnel` |
| Charts não renderizam | Certifique que `react-chartjs-2` e `chart.js` estão instalados |
