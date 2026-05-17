# F2 — Mensageria + Coach/Support Chat — Design

**Data:** 2026-05-17
**Fase:** F2 (diferencial central "proximidade" aluno↔staff)
**Status:** Aprovado para planejamento

## Objetivo

Entregar mensageria bidirecional no MITRA: chat **Coach** (aluno ↔ pool de instrutores da unidade) e chat **Suporte** (aluno ↔ pool de recepção/gestão da unidade), com tempo real, anexo de imagem, card do coach funcional na Home do app, e a tela **WebMessages** no admin para o staff responder.

## Decisões fixadas (do brainstorming)

| Tema | Decisão |
|---|---|
| Escopo | Backend mensageria + `ScreenCoachChat` (app) + chat de **Suporte** + card do coach funcional na Home + **WebMessages** no `mitra-admin` |
| Quem é o coach | **Pool da unidade** — qualquer instrutor do `organization_id` atende o thread `coach`; recepção/gestão atende `support`. Não é 1:1 fixo. |
| Tempo real | **Supabase Realtime** (`postgres_changes` em `messages`, RLS aplicada ao payload) |
| Anexos | **Texto + imagem** (Supabase Storage privado + signed upload URL) |
| Arquitetura | **Híbrida (A)**: escritas/gestão de thread via Edge Functions (validação de pool + enfileiramento de push); **leitura** direta com RLS + assinatura Realtime |

## Arquitetura

Subsistema único e coeso "mensageria". Coach e Support compartilham as mesmas tabelas e endpoints; diferem apenas pelo campo `kind` e pelo predicado de pool. Não há decomposição em subprojetos.

```
app aluno  ──(escrita: app-api/messages)──►  Edge Function ──► Postgres (RLS)
   ▲  └──(leitura: supabase-js + Realtime, RLS)──────────────────┘
admin staff ─(escrita: admin-api/messages)─►  Edge Function ──► Postgres (RLS)
   ▲  └──(leitura: supabase-js + Realtime, RLS)──────────────────┘
push: Edge enfileira em job_queue (00008) ──► worker existente entrega
```

## 1. Esquema (nova migration de mensageria)

> Numeração da migration definida no plano (deve vir após a última migration aplicada ao banco validado em produção; o banco vivo é a fonte de verdade da numeração).

### `message_threads`
| Coluna | Tipo | Regras |
|---|---|---|
| `id` | UUID PK | `gen_random_uuid()` |
| `organization_id` | UUID NOT NULL | REFERENCES `organizations(id)` |
| `student_id` | UUID NOT NULL | REFERENCES `profiles(id)` ON DELETE CASCADE |
| `kind` | TEXT NOT NULL | CHECK `kind IN ('coach','support')` |
| `last_message_at` | TIMESTAMPTZ | nullable |
| `last_message_preview` | TEXT | nullable, snippet denormalizado p/ listas |
| `student_last_read_at` | TIMESTAMPTZ | nullable |
| `staff_last_read_at` | TIMESTAMPTZ | nullable |
| `created_at` | TIMESTAMPTZ | DEFAULT `now()` |

Constraint: `UNIQUE (student_id, kind)` — um thread `coach` e um `support` por aluno. `organization_id` derivado do `profiles.organization_id` do aluno no momento da criação.
Índice: `idx_threads_org_kind (organization_id, kind, last_message_at DESC)`.

### `messages`
| Coluna | Tipo | Regras |
|---|---|---|
| `id` | UUID PK | `gen_random_uuid()` |
| `thread_id` | UUID NOT NULL | REFERENCES `message_threads(id)` ON DELETE CASCADE |
| `sender_id` | UUID NOT NULL | REFERENCES `profiles(id)` |
| `sender_role` | TEXT NOT NULL | CHECK `sender_role IN ('student','staff')` (validado server-side) |
| `body` | TEXT | nullable |
| `attachment_path` | TEXT | nullable, path no Storage |
| `attachment_type` | TEXT | nullable, CHECK `attachment_type IN ('image')` |
| `created_at` | TIMESTAMPTZ | DEFAULT `now()` |

Constraint: CHECK `(body IS NOT NULL OR attachment_path IS NOT NULL)`.
Índice: `idx_messages_thread_created (thread_id, created_at DESC)`.
Realtime: tabela `messages` adicionada à publication `supabase_realtime`.

### Storage
Bucket privado `message-attachments`. Convenção de path: `{thread_id}/{message_id}.{ext}`. Limite 5 MB, mime `image/*` validado no passo de sign.

## 2. RLS / segurança (modelo pool)

Função SQL `SECURITY DEFINER` `messaging_can_access_thread(p_uid UUID, p_thread message_threads)` → boolean:
- `true` se `p_uid = p_thread.student_id` (aluno dono), OU
- se existe `profiles pr` com `pr.id = p_uid` e `pr.organization_id = p_thread.organization_id` e:
  - `p_thread.kind = 'coach'` e `pr.role = 'instructor'`, OU
  - `p_thread.kind = 'support'` e `pr.role IN ('receptionist','manager','owner','admin')`.

**Decisão fixada:** implementada como **uma** função `messaging_can_access_thread(p_uid, p_thread_id)` `SECURITY DEFINER STABLE` (recebe o `thread_id`, faz o lookup do thread internamente). As policies de `message_threads`, `messages` e a Storage policy **todas** chamam essa mesma função — fonte única da regra de pool (DRY), evita divergência entre as três superfícies.

`message_threads`:
- `ENABLE ROW LEVEL SECURITY`.
- Policy SELECT `threads_select` para `authenticated`: `messaging_can_access_thread(auth.uid(), id)`.
- **Nenhuma** policy INSERT/UPDATE/DELETE para `authenticated` → escrita só por service role (Edge Functions).

`messages`:
- `ENABLE ROW LEVEL SECURITY`.
- Policy SELECT `messages_select` para `authenticated`: `messaging_can_access_thread(auth.uid(), thread_id)`.
- **Nenhuma** policy INSERT/UPDATE/DELETE para `authenticated`.

Storage (`message-attachments`):
- SELECT permitido se `messaging_can_access_thread(auth.uid(), split_part(name,'/',1)::uuid)` (policy em `storage.objects`).
- INSERT direto **negado** a `authenticated`; upload só via **signed upload URL** emitido por Edge Function (service role) após validar posse/pool.

## 3. Realtime

Cliente (app e admin) por conversa aberta:
`supabase.channel('thread:'+threadId).on('postgres_changes', { event:'INSERT', schema:'public', table:'messages', filter:'thread_id=eq.'+threadId }, cb).subscribe()`.
RLS é aplicada ao payload do `postgres_changes` (chave anon/auth) → usuário só recebe mensagens de threads que pode ler. Listas (Home card, WebMessages) assinam `UPDATE` em `message_threads` no escopo visível para atualizar preview e badge. Padrão de assinatura/cleanup espelha o `useOccupancy` existente.

## 4. Endpoints

### `app-api` rota `messages.ts` (aluno autenticado)
- `GET threads` → threads do aluno (coach+support) com `last_message_preview`, `last_message_at`, `unread` (msgs após `student_last_read_at` não enviadas pelo aluno).
- `POST thread/ensure { kind }` → cria/retorna idempotente o thread daquele kind (org via `profiles.organization_id` do aluno).
- `GET messages { thread_id, before?, limit=30 }` → histórico paginado (cursor `created_at`), valida que o aluno é dono do thread.
- `POST messages { thread_id, body?, attachment_path? }` → insere msg `sender_role='student'`; atualiza `last_message_*`; enfileira notificação in-app ao pool de staff.
- `POST messages/read { thread_id }` → `student_last_read_at = now()`.
- `POST attachments/sign { thread_id, ext }` → valida posse; retorna signed upload URL + `attachment_path` final.

### `admin-api` rota `messages.ts` (staff autenticado)
- `GET threads { kind?, q? }` → threads do org elegíveis ao pool do solicitante (coach→instrutor; support→recepção/gestão), com nome do aluno, preview, `unread` (msgs após `staff_last_read_at` não de staff). Filtro `q` por nome do aluno.
- `GET messages { thread_id, before?, limit=30 }` → histórico (valida elegibilidade de pool para o kind+org do thread).
- `POST messages { thread_id, body?, attachment_path? }` → insere `sender_role='staff'`, `sender_id` = staff; atualiza thread; enfileira **push** ao aluno via `job_queue` (`job_type='push_notification'`).
- `POST messages/read { thread_id }` → `staff_last_read_at = now()`.
- `POST attachments/sign { thread_id, ext }` → valida elegibilidade; retorna signed upload URL.

Autorização de pool é feita em TypeScript nas rotas (consultando `profiles.role`/`organization_id` com service role) — não em policy de INSERT.

**Notificações (MVP):** resposta do staff → push ao aluno (job_queue). Mensagem do aluno → linha de notificação in-app para o pool (sem fan-out de push) + entrega Realtime na WebMessages aberta.

## 5. Telas

### App (`mitra-app`)
- **Chat (componente único, reutilizado p/ `kind` coach e support):** header (nome “Seu coach”/“Suporte” + unidade), lista de bolhas (aluno à direita, staff à esquerda; thumbnail de imagem com tap p/ visualizar), barra de input (texto + botão anexar via `expo-image-picker` → `attachments/sign` → upload → `POST messages`), append por Realtime, `messages/read` ao focar, empty state (“Envie sua primeira mensagem”), estado “time responde em breve” quando sem staff. Rotas registradas no `app/_layout.tsx` (chat como tela empilhada, não aba).
- **Card do coach na Home** (`app/(tabs)/index.tsx`): substitui o placeholder estático do F1-T5 — mostra `last_message_preview` + badge de não-lidas do thread `coach`; tap abre o chat coach. (Modificação pontual e em escopo do F1 Home.)
- **Hooks novos:** `useThreads()` (lista + unread, padrão `useOfflineQuery`/`api`), `useChat(threadId)` (histórico paginado + assinatura Realtime + `send` + `markRead`), seguindo os padrões existentes (`api`, `useOfflineQuery`, `useOccupancy` p/ Realtime).

### Admin (`mitra-admin`)
- **WebMessages:** página de 2 painéis — lista de threads filtrada pelo pool elegível do usuário logado + busca por aluno; painel de conversa com Realtime, responder texto, anexar imagem, mark-read. Entrada no menu/nav. Segue os padrões de página/data-fetching já usados no `mitra-admin`.

## 6. Fluxo de dados (aluno envia imagem)

1. `expo-image-picker` seleciona imagem (valida tamanho/mime no cliente).
2. `POST app-api/messages/attachments/sign { thread_id, ext }` → Edge valida posse → retorna signed URL + `attachment_path`.
3. Upload direto ao Storage na URL assinada.
4. `POST app-api/messages { thread_id, attachment_path }` → Edge valida, insere `messages`, atualiza `message_threads.last_message_*`, enfileira notificação ao pool.
5. Realtime `INSERT` entrega ao staff com WebMessages aberta e ecoa ao remetente (idempotente na UI por `id`).
6. Ao visualizar, cada lado chama `messages/read`.

## 7. Erros / casos de borda

- **Org sem instrutor:** thread `coach` é criado mesmo assim; mensagens aguardam; UI mostra “sua mensagem foi enviada, o time responde em breve”.
- **Offline:** envio falha → erro + botão repetir (sem outbox no MVP); leitura usa cache do `useOfflineQuery`.
- **Anexo inválido:** > 5 MB ou mime ≠ imagem → rejeitado no passo `sign` (e no cliente antes).
- **RLS nega:** 403 mapeado para mensagem amigável.
- **Paginação:** carregar mais antigas no scroll-up; cursor = `created_at` da mensagem mais antiga carregada.
- **Aluno troca de org / muda role:** `organization_id` do thread é fixado na criação; se o aluno sai do org, o thread fica inacessível por RLS (aceitável no MVP).
- **Idempotência:** `thread/ensure` usa `UNIQUE(student_id,kind)` + `ON CONFLICT DO NOTHING ... RETURNING`/select; UI dedup por `messages.id`.

## 8. Testes

- **Backend (SQL/policy):** aluno só enxerga os próprios threads/mensagens; instrutor enxerga threads `coach` do seu org e **não** `support`; recepção/gestão enxerga `support` e **não** `coach`; acesso cross-org negado; Storage policy idem. Unit das rotas: auth obrigatória, validação de pool, idempotência do `ensure`, posse no `sign`, CHECK body|attachment.
- **App:** testes de `useThreads`/`useChat` (mock de `api` + canal Realtime), teste de componente do chat (renderiza bolhas, `send` chama `api`, `markRead` no foco), card da Home (preview + badge). Segue o jest/mocks já existentes (`mitra-app`/`mitra-ui`).
- **Admin:** teste da WebMessages (lista, abrir thread, responder) nos padrões de teste do `mitra-admin`.
- **E2E manual (checklist):** round-trip aluno↔staff com imagem; entrega Realtime nos dois lados; badges de não-lidas; visibilidade por role (instrutor vs recepção); isolamento cross-org; estado sem staff.

## 9. Dependências e premissas

- F2 modifica o card do coach da Home (vindo do F1) → branch `feat/f2-mensageria` baseado em `feat/f1-entrada`.
- A migration nova deve ser numerada após a última migration **aplicada ao banco validado** (as migrations 00011–00014 vivem em `fix/remediacao-cto`; o banco vivo é a fonte de verdade). O plano resolve a numeração/alinhamento de migrations.
- Reusa infra existente: `job_queue` (00008) para push, padrão de rotas `app-api`/`admin-api`, `useOfflineQuery`/`api`, `@mitra/ui`, Realtime (padrão `useOccupancy`).
- Sem i18n (preferência registrada do usuário) — textos em PT hardcoded.
- Push real depende de chave externa (OneSignal) — fora do código; o MVP enfileira o job; a entrega efetiva fica condicionada à config externa, sem bloquear o fluxo de chat.

## 10. Fora de escopo (F2)

Vídeo-correção e composição corporal (F3/F4), outbox offline de mensagens, busca full-text de mensagens, reações/edição/apagar mensagem, indicadores de digitando/entregue/lido por mensagem (apenas read-marker por thread no MVP), atribuição 1:1 explícita de coach (modelo é pool).
