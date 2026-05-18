# F2 — Mensageria + Coach/Support Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar mensageria bidirecional (chat Coach e Suporte, modelo pool da unidade) com Supabase Realtime, anexo de imagem, card do coach funcional na Home do app e tela WebMessages no admin.

**Architecture:** Híbrida — escritas/gestão de thread via Edge Functions (`app-api/messages`, `admin-api/messages`) que validam o pool e enfileiram push; leitura direta via supabase-js com RLS + assinatura Realtime `postgres_changes`. Coach e Support compartilham as mesmas tabelas/endpoints, diferindo apenas por `kind` + predicado de pool encapsulado na função SQL `messaging_can_access_thread`.

**Tech Stack:** Supabase Postgres (migration, RLS, Storage, Realtime), Edge Functions Deno/TS (`app-api`, `admin-api`), Expo RN + `@mitra/ui` + expo-image-picker (`mitra-app`), Next.js app-router (`mitra-admin`), Jest.

**Spec:** `docs/superpowers/specs/2026-05-17-f2-mensageria-design.md`. **Branch:** `feat/f2-mensageria` (base `feat/f1-entrada`).

---

## Convenções do repositório (ler antes de começar)

- **app-api route:** `export async function handleX(ctx: RouteContext): Promise<Response>`. `ctx = { supabase (service role, ignora RLS), userId, url, method, req, action, corsOpts }`. Path `/app-api/{resource}/{action}`. Registrar em `mitra-backend/supabase/functions/app-api/index.ts`. Respostas: `jsonResponse(obj, status?, corsOpts?)`; erros `badRequest("msg")`, `forbidden("msg")` de `../../_shared/mod.ts`.
- **admin-api route:** `ctx` adiciona `profile: { role, organization_id }` e `subAction`. O gate em `admin-api/index.ts` só deixa passar `STAFF_ROLES = ["receptionist","manager","owner","admin"]` — **`instructor` é bloqueado** e precisa de exceção para `resource==="messages"` (Task 4).
- **mitra-app:** `api<T>(path, { method, body, params }) → { data, error }` de `@/lib/api`. Realtime: `supabase` de `@/lib/supabase`, padrão de `src/hooks/useOccupancy.ts` (`supabase.channel(...).on("postgres_changes", {...}).subscribe()` + cleanup `supabase.removeChannel`). Cache: `useOfflineQuery<T>(key, fetcher, opts)`. UI: `@mitra/ui` (`Typography`, `Button`, `Icon`, `colors`, `spacing`). Sem i18n (textos PT hardcoded).
- **mitra-admin:** Next.js, páginas `src/app/(admin)/<n>/page.tsx` com `"use client"`. `adminApi<T>(path,{params,body,method})` de `@/lib/admin-api`. Realtime: `createClient()` de `@/lib/supabase`. Nav em `src/components/layout/Sidebar.tsx` (array `navItems`). Componentes `@/components/layout/PageHeader`.
- **Migrations:** arquivos `mitra-backend/supabase/migrations/NNNNN_nome.sql`, header em bloco de comentário. **A numeração real depende do banco vivo** — resolvida na Task 1 Step 1.
- **Edge Functions não têm harness de teste unitário** neste repo. O "teste" das rotas é verificação HTTP integrada (curl com saída esperada) após deploy num branch Supabase, espelhando o fluxo já usado no projeto.

---

## Task 1: Migration — schema, função de acesso, RLS, Storage, Realtime

**Files:**
- Determinar número: consultar migrations existentes
- Create: `mitra-backend/supabase/migrations/00015_messaging.sql` (renomear se Step 1 indicar outro número)
- Create: `mitra-backend/supabase/tests/messaging_rls.sql`

- [ ] **Step 1: Determinar o número da migration**

Listar migrations já aplicadas no projeto Supabase (MCP `list_migrations`) e os arquivos locais (`ls mitra-backend/supabase/migrations/`). Usar `max(maior_numero_aplicado, maior_arquivo_local) + 1`, com largura de 5 dígitos. Default deste plano: **`00015`**. Se a listagem indicar outro, renomear o arquivo para `000NN_messaging.sql` e usar esse nome em todos os steps seguintes. Anotar o número escolhido no commit.

- [ ] **Step 2: Escrever a migration**

Create `mitra-backend/supabase/migrations/00015_messaging.sql`:

```sql
-- ============================================================================
-- MITRA - 00015 Messaging (F2)
-- ============================================================================
-- Mensageria bidirecional: threads coach/support (modelo pool da unidade),
-- mensagens com anexo de imagem, RLS via função única, Realtime em messages.
-- Escrita só por service role (Edge Functions); leitura por RLS.
-- ============================================================================

-- ── Tabelas ─────────────────────────────────────────────────────────────────
CREATE TABLE message_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('coach','support')),
  last_message_at TIMESTAMPTZ,
  last_message_preview TEXT,
  student_last_read_at TIMESTAMPTZ,
  staff_last_read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT message_threads_student_kind_uniq UNIQUE (student_id, kind)
);
CREATE INDEX idx_threads_org_kind ON message_threads (organization_id, kind, last_message_at DESC);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id),
  sender_role TEXT NOT NULL CHECK (sender_role IN ('student','staff')),
  body TEXT,
  attachment_path TEXT,
  attachment_type TEXT CHECK (attachment_type IN ('image')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT messages_body_or_attachment CHECK (body IS NOT NULL OR attachment_path IS NOT NULL)
);
CREATE INDEX idx_messages_thread_created ON messages (thread_id, created_at DESC);

-- ── Função única de acesso (fonte da regra de pool) ─────────────────────────
CREATE OR REPLACE FUNCTION messaging_can_access_thread(p_uid UUID, p_thread_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM message_threads t
    WHERE t.id = p_thread_id
      AND (
        t.student_id = p_uid
        OR EXISTS (
          SELECT 1 FROM profiles pr
          WHERE pr.id = p_uid
            AND pr.organization_id = t.organization_id
            AND (
              (t.kind = 'coach'   AND pr.role = 'instructor')
              OR (t.kind = 'support' AND pr.role IN ('receptionist','manager','owner','admin'))
            )
        )
      )
  );
$$;
REVOKE ALL ON FUNCTION messaging_can_access_thread(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION messaging_can_access_thread(UUID, UUID) TO authenticated, service_role;

-- ── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE message_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY threads_select ON message_threads
  FOR SELECT TO authenticated
  USING (messaging_can_access_thread(auth.uid(), id));

CREATE POLICY messages_select ON messages
  FOR SELECT TO authenticated
  USING (messaging_can_access_thread(auth.uid(), thread_id));
-- Sem policies de INSERT/UPDATE/DELETE: escrita só via service role.

-- ── Realtime ────────────────────────────────────────────────────────────────
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE message_threads;

-- ── Storage: bucket privado + policy de leitura ─────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('message-attachments', 'message-attachments', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY message_attachments_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'message-attachments'
    AND messaging_can_access_thread(
      auth.uid(),
      NULLIF(split_part(name, '/', 1), '')::uuid
    )
  );
-- INSERT/UPDATE/DELETE no bucket: nenhuma policy → só service role (signed URL).
```

- [ ] **Step 3: Escrever o script de verificação de RLS**

Create `mitra-backend/supabase/tests/messaging_rls.sql`:

```sql
-- Verificação manual de RLS de mensageria.
-- Executar via Supabase MCP execute_sql OU psql contra o branch de dev.
-- Pré-requisito: existir 1 org com 1 student, 1 instructor, 1 receptionist
-- (use IDs reais do seed). Substituir os :ids antes de rodar.

-- Seed mínimo (idempotente) para o teste — ajustar org_id existente:
-- (este bloco assume profiles já existentes; cria 2 threads + 2 mensagens)
DO $$
DECLARE v_org UUID; v_student UUID; v_instr UUID; v_recep UUID;
        v_tc UUID; v_ts UUID;
BEGIN
  SELECT organization_id INTO v_org FROM profiles WHERE role='student' LIMIT 1;
  SELECT id INTO v_student FROM profiles WHERE role='student' AND organization_id=v_org LIMIT 1;
  SELECT id INTO v_instr   FROM profiles WHERE role='instructor' AND organization_id=v_org LIMIT 1;
  SELECT id INTO v_recep   FROM profiles WHERE role='receptionist' AND organization_id=v_org LIMIT 1;

  INSERT INTO message_threads(organization_id, student_id, kind)
  VALUES (v_org, v_student, 'coach')
  ON CONFLICT (student_id, kind) DO UPDATE SET organization_id=EXCLUDED.organization_id
  RETURNING id INTO v_tc;
  INSERT INTO message_threads(organization_id, student_id, kind)
  VALUES (v_org, v_student, 'support')
  ON CONFLICT (student_id, kind) DO UPDATE SET organization_id=EXCLUDED.organization_id
  RETURNING id INTO v_ts;

  INSERT INTO messages(thread_id, sender_id, sender_role, body)
  VALUES (v_tc, v_student, 'student', 'oi coach'),
         (v_ts, v_student, 'student', 'oi suporte');

  -- Asserções via a função (mesma usada nas policies):
  ASSERT messaging_can_access_thread(v_student, v_tc),  'student deve acessar coach';
  ASSERT messaging_can_access_thread(v_student, v_ts),  'student deve acessar support';
  ASSERT messaging_can_access_thread(v_instr,  v_tc),  'instrutor deve acessar coach';
  ASSERT NOT messaging_can_access_thread(v_instr, v_ts), 'instrutor NAO acessa support';
  ASSERT messaging_can_access_thread(v_recep,  v_ts),  'recepcao deve acessar support';
  ASSERT NOT messaging_can_access_thread(v_recep, v_tc), 'recepcao NAO acessa coach';
  RAISE NOTICE 'RLS messaging: TODAS as asserções passaram';
END $$;
```

- [ ] **Step 4: Aplicar a migration e rodar a verificação**

Aplicar a migration ao projeto Supabase (MCP `apply_migration` com name `messaging` e o conteúdo do arquivo, OU `supabase db push` se CLI configurado). Depois executar `mitra-backend/supabase/tests/messaging_rls.sql` (MCP `execute_sql`).
Expected: a execução do bloco DO termina com `NOTICE: RLS messaging: TODAS as asserções passaram` e **sem** erro de `ASSERT`. Se algum ASSERT falhar, corrigir a função/policy antes de prosseguir.

- [ ] **Step 5: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-backend/supabase/migrations/00015_messaging.sql mitra-backend/supabase/tests/messaging_rls.sql && git commit -m "feat(db): F2 messaging schema, RLS pool function, storage, realtime"
```

---

## Task 2: app-api — rota `messages` (aluno)

**Files:**
- Create: `mitra-backend/supabase/functions/app-api/routes/messages.ts`
- Modify: `mitra-backend/supabase/functions/app-api/index.ts`

- [ ] **Step 1: Escrever o handler do aluno**

Create `mitra-backend/supabase/functions/app-api/routes/messages.ts`:

```ts
// ============================================================================
// MITRA - App API - Messages Route Handler (aluno)
// ============================================================================
// GET  /messages/threads                 → threads do aluno + unread
// POST /messages/ensure   {kind}         → cria/retorna thread idempotente
// GET  /messages/list?thread_id&before&limit
// POST /messages/send     {thread_id, body?, attachment_path?}
// POST /messages/read     {thread_id}
// POST /messages/sign     {thread_id, ext}
// ============================================================================
import { jsonResponse, badRequest, forbidden } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

const PREVIEW_MAX = 120;

async function ensureStudentOwnsThread(
  ctx: RouteContext,
  threadId: string,
): Promise<{ ok: boolean; orgId?: string }> {
  const { supabase, userId } = ctx;
  const { data } = await supabase
    .from("message_threads")
    .select("id, organization_id, student_id")
    .eq("id", threadId)
    .maybeSingle();
  if (!data || data.student_id !== userId) return { ok: false };
  return { ok: true, orgId: data.organization_id };
}

export async function handleMessages(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, url, method, action, corsOpts } = ctx;

  // GET /messages/threads
  if (action === "threads" && method === "GET") {
    const { data: threads } = await supabase
      .from("message_threads")
      .select("id, kind, last_message_at, last_message_preview, student_last_read_at")
      .eq("student_id", userId);
    const result = [];
    for (const t of threads || []) {
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("thread_id", t.id)
        .neq("sender_role", "student")
        .gt("created_at", t.student_last_read_at || "1970-01-01");
      result.push({
        id: t.id,
        kind: t.kind,
        last_message_at: t.last_message_at,
        last_message_preview: t.last_message_preview,
        unread: count || 0,
      });
    }
    return jsonResponse({ threads: result }, 200, corsOpts);
  }

  // POST /messages/ensure {kind}
  if (action === "ensure" && method === "POST") {
    const body = await ctx.req.json().catch(() => ({}));
    const kind = body.kind;
    if (kind !== "coach" && kind !== "support") return badRequest("kind inválido");
    const { data: prof } = await supabase
      .from("profiles")
      .select("organization_id")
      .eq("id", userId)
      .single();
    if (!prof?.organization_id) return badRequest("aluno sem organização");
    await supabase
      .from("message_threads")
      .upsert(
        { organization_id: prof.organization_id, student_id: userId, kind },
        { onConflict: "student_id,kind", ignoreDuplicates: true },
      );
    const { data: thread } = await supabase
      .from("message_threads")
      .select("id, kind")
      .eq("student_id", userId)
      .eq("kind", kind)
      .single();
    return jsonResponse({ thread }, 200, corsOpts);
  }

  // GET /messages/list?thread_id&before&limit
  if (action === "list" && method === "GET") {
    const threadId = url.searchParams.get("thread_id") || "";
    const before = url.searchParams.get("before");
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "30"), 50);
    const own = await ensureStudentOwnsThread(ctx, threadId);
    if (!own.ok) return forbidden("Sem acesso ao thread");
    let q = supabase
      .from("messages")
      .select("id, sender_id, sender_role, body, attachment_path, attachment_type, created_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (before) q = q.lt("created_at", before);
    const { data } = await q;
    return jsonResponse({ messages: (data || []).reverse() }, 200, corsOpts);
  }

  // POST /messages/send {thread_id, body?, attachment_path?}
  if (action === "send" && method === "POST") {
    const b = await ctx.req.json().catch(() => ({}));
    const threadId = b.thread_id;
    const text: string | null = b.body ? String(b.body).slice(0, 4000) : null;
    const attachmentPath: string | null = b.attachment_path || null;
    if (!threadId) return badRequest("thread_id obrigatório");
    if (!text && !attachmentPath) return badRequest("mensagem vazia");
    const own = await ensureStudentOwnsThread(ctx, threadId);
    if (!own.ok) return forbidden("Sem acesso ao thread");
    const { data: msg, error } = await supabase
      .from("messages")
      .insert({
        thread_id: threadId,
        sender_id: userId,
        sender_role: "student",
        body: text,
        attachment_path: attachmentPath,
        attachment_type: attachmentPath ? "image" : null,
      })
      .select("id, sender_id, sender_role, body, attachment_path, attachment_type, created_at")
      .single();
    if (error) return badRequest(error.message);
    const preview = text ? text.slice(0, PREVIEW_MAX) : "📎 imagem";
    await supabase
      .from("message_threads")
      .update({ last_message_at: msg.created_at, last_message_preview: preview })
      .eq("id", threadId);
    // Notificação in-app ao pool (sem fan-out de push no MVP)
    await supabase.from("job_queue").insert({
      job_type: "push_notification",
      payload: { kind: "message_to_staff", thread_id: threadId },
      priority: 5,
    });
    return jsonResponse({ message: msg }, 200, corsOpts);
  }

  // POST /messages/read {thread_id}
  if (action === "read" && method === "POST") {
    const b = await ctx.req.json().catch(() => ({}));
    const own = await ensureStudentOwnsThread(ctx, b.thread_id);
    if (!own.ok) return forbidden("Sem acesso ao thread");
    await supabase
      .from("message_threads")
      .update({ student_last_read_at: new Date().toISOString() })
      .eq("id", b.thread_id);
    return jsonResponse({ ok: true }, 200, corsOpts);
  }

  // POST /messages/sign {thread_id, ext}
  if (action === "sign" && method === "POST") {
    const b = await ctx.req.json().catch(() => ({}));
    const ext = String(b.ext || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!["jpg", "jpeg", "png", "webp"].includes(ext)) return badRequest("ext inválida");
    const own = await ensureStudentOwnsThread(ctx, b.thread_id);
    if (!own.ok) return forbidden("Sem acesso ao thread");
    const objectName = `${b.thread_id}/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await supabase
      .storage
      .from("message-attachments")
      .createSignedUploadUrl(objectName);
    if (error) return badRequest(error.message);
    return jsonResponse(
      { upload_url: data.signedUrl, token: data.token, attachment_path: objectName },
      200,
      corsOpts,
    );
  }

  return jsonResponse({ error: "Not found" }, 404, corsOpts);
}
```

- [ ] **Step 2: Registrar a rota no router**

Modify `mitra-backend/supabase/functions/app-api/index.ts`:
- Após a linha `import { handleAiCoach } from "./routes/ai-coach.ts";` adicionar:
```ts
import { handleMessages } from "./routes/messages.ts";
```
- Na cadeia de dispatch, após `else if (resource === "ai-coach") response = await handleAiCoach(ctx);` adicionar:
```ts
    else if (resource === "messages") response = await handleMessages(ctx);
```

- [ ] **Step 3: Deploy e verificação HTTP**

Deploy: `cd C:/Users/erick/MITRA/mitra-backend && SUPABASE_ACCESS_TOKEN=<token> npx supabase@latest functions deploy app-api --import-map ./supabase/functions/import_map.json --project-ref <ref>`.
Verificar (substituir `$JWT` por um access_token de aluno do seed, `$URL` pela URL do projeto):
```bash
curl -s -X POST "$URL/functions/v1/app-api/messages/ensure" -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" -d '{"kind":"coach"}'
# Expected: {"thread":{"id":"<uuid>","kind":"coach"}}
curl -s -X POST "$URL/functions/v1/app-api/messages/send" -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" -d '{"thread_id":"<uuid>","body":"olá"}'
# Expected: {"message":{"id":"<uuid>","sender_role":"student","body":"olá",...}}
curl -s "$URL/functions/v1/app-api/messages/threads" -H "Authorization: Bearer $JWT"
# Expected: {"threads":[{"id":"<uuid>","kind":"coach","unread":0,...}]}
```
Se qualquer resposta divergir, corrigir o handler antes do commit.

- [ ] **Step 4: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-backend/supabase/functions/app-api/routes/messages.ts mitra-backend/supabase/functions/app-api/index.ts && git commit -m "feat(app-api): rota messages do aluno (threads, ensure, list, send, read, sign)"
```

---

## Task 3: admin-api — rota `messages` (staff) + exceção do gate para instrutor

**Files:**
- Create: `mitra-backend/supabase/functions/admin-api/routes/messages.ts`
- Modify: `mitra-backend/supabase/functions/admin-api/index.ts`

- [ ] **Step 1: Permitir `instructor` apenas no recurso `messages`**

Modify `mitra-backend/supabase/functions/admin-api/index.ts`. Localizar o bloco do gate de role:
```ts
    if (!profile || !STAFF_ROLES.includes(profile.role)) {
```
Antes desse `if`, computar o recurso (a linha `const resource = parts[0];` está mais abaixo — mover o cálculo de `resource` para antes do gate OU recomputar). Substituir o gate por:
```ts
    const earlyParts = url.pathname.replace("/admin-api/", "").split("/");
    const earlyResource = earlyParts[0];
    const roleAllowed =
      profile &&
      (STAFF_ROLES.includes(profile.role) ||
        (profile.role === "instructor" && earlyResource === "messages"));
    if (!roleAllowed) {
```
(Mantém todo o resto do corpo do `if` de rejeição inalterado. O `resource` original mais abaixo continua válido.)

- [ ] **Step 2: Escrever o handler do staff**

Create `mitra-backend/supabase/functions/admin-api/routes/messages.ts`:

```ts
// ============================================================================
// MITRA - Admin API - Messages Route Handler (staff: pool da unidade)
// ============================================================================
// GET  /messages/threads?kind&q     → threads do org elegíveis ao pool
// GET  /messages/list?thread_id&before&limit
// POST /messages/send  {thread_id, body?, attachment_path?}
// POST /messages/read  {thread_id}
// POST /messages/sign  {thread_id, ext}
// ============================================================================
import { jsonResponse, badRequest, forbidden } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

const PREVIEW_MAX = 120;
const SUPPORT_ROLES = ["receptionist", "manager", "owner", "admin"];

/** Retorna o thread se o staff (pool) puder atendê-lo, senão null. */
async function staffThread(ctx: RouteContext, threadId: string) {
  const { supabase, profile } = ctx;
  const { data: t } = await supabase
    .from("message_threads")
    .select("id, organization_id, kind, student_id")
    .eq("id", threadId)
    .maybeSingle();
  if (!t || t.organization_id !== profile.organization_id) return null;
  if (t.kind === "coach" && profile.role !== "instructor") return null;
  if (t.kind === "support" && !SUPPORT_ROLES.includes(profile.role)) return null;
  return t;
}

export async function handleMessages(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, url, method, action, profile, corsOpts } = ctx;
  const poolKind = profile.role === "instructor" ? "coach" : "support";

  // GET /messages/threads?kind&q
  if (action === "threads" && method === "GET") {
    const kind = url.searchParams.get("kind") || poolKind;
    if (kind !== poolKind) return forbidden("Fora do seu pool");
    const q = (url.searchParams.get("q") || "").trim();
    let query = supabase
      .from("message_threads")
      .select(
        "id, kind, last_message_at, last_message_preview, staff_last_read_at, student:profiles!message_threads_student_id_fkey(id, full_name, avatar_url)",
      )
      .eq("organization_id", profile.organization_id)
      .eq("kind", kind)
      .order("last_message_at", { ascending: false, nullsFirst: false });
    const { data: threads } = await query;
    const filtered = (threads || []).filter(
      (t: any) => !q || (t.student?.full_name || "").toLowerCase().includes(q.toLowerCase()),
    );
    const result = [];
    for (const t of filtered) {
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("thread_id", t.id)
        .eq("sender_role", "student")
        .gt("created_at", t.staff_last_read_at || "1970-01-01");
      result.push({
        id: t.id,
        kind: t.kind,
        student: t.student,
        last_message_at: t.last_message_at,
        last_message_preview: t.last_message_preview,
        unread: count || 0,
      });
    }
    return jsonResponse({ threads: result }, 200, corsOpts);
  }

  // GET /messages/list
  if (action === "list" && method === "GET") {
    const threadId = url.searchParams.get("thread_id") || "";
    const before = url.searchParams.get("before");
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "30"), 50);
    if (!(await staffThread(ctx, threadId))) return forbidden("Sem acesso ao thread");
    let qy = supabase
      .from("messages")
      .select("id, sender_id, sender_role, body, attachment_path, attachment_type, created_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (before) qy = qy.lt("created_at", before);
    const { data } = await qy;
    return jsonResponse({ messages: (data || []).reverse() }, 200, corsOpts);
  }

  // POST /messages/send
  if (action === "send" && method === "POST") {
    const b = await ctx.req.json().catch(() => ({}));
    const threadId = b.thread_id;
    const text: string | null = b.body ? String(b.body).slice(0, 4000) : null;
    const attachmentPath: string | null = b.attachment_path || null;
    if (!threadId) return badRequest("thread_id obrigatório");
    if (!text && !attachmentPath) return badRequest("mensagem vazia");
    const t = await staffThread(ctx, threadId);
    if (!t) return forbidden("Sem acesso ao thread");
    const { data: msg, error } = await supabase
      .from("messages")
      .insert({
        thread_id: threadId,
        sender_id: userId,
        sender_role: "staff",
        body: text,
        attachment_path: attachmentPath,
        attachment_type: attachmentPath ? "image" : null,
      })
      .select("id, sender_id, sender_role, body, attachment_path, attachment_type, created_at")
      .single();
    if (error) return badRequest(error.message);
    const preview = text ? text.slice(0, PREVIEW_MAX) : "📎 imagem";
    await supabase
      .from("message_threads")
      .update({ last_message_at: msg.created_at, last_message_preview: preview })
      .eq("id", threadId);
    // Push ao aluno via job_queue (entrega depende de config externa)
    await supabase.from("job_queue").insert({
      job_type: "push_notification",
      payload: { kind: "message_to_student", thread_id: threadId, student_id: t.student_id },
      priority: 4,
    });
    return jsonResponse({ message: msg }, 200, corsOpts);
  }

  // POST /messages/read
  if (action === "read" && method === "POST") {
    const b = await ctx.req.json().catch(() => ({}));
    if (!(await staffThread(ctx, b.thread_id))) return forbidden("Sem acesso ao thread");
    await supabase
      .from("message_threads")
      .update({ staff_last_read_at: new Date().toISOString() })
      .eq("id", b.thread_id);
    return jsonResponse({ ok: true }, 200, corsOpts);
  }

  // POST /messages/sign
  if (action === "sign" && method === "POST") {
    const b = await ctx.req.json().catch(() => ({}));
    const ext = String(b.ext || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!["jpg", "jpeg", "png", "webp"].includes(ext)) return badRequest("ext inválida");
    if (!(await staffThread(ctx, b.thread_id))) return forbidden("Sem acesso ao thread");
    const objectName = `${b.thread_id}/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await supabase
      .storage
      .from("message-attachments")
      .createSignedUploadUrl(objectName);
    if (error) return badRequest(error.message);
    return jsonResponse(
      { upload_url: data.signedUrl, token: data.token, attachment_path: objectName },
      200,
      corsOpts,
    );
  }

  return jsonResponse({ error: "Not found" }, 404, corsOpts);
}
```

- [ ] **Step 3: Registrar a rota no router admin**

Modify `mitra-backend/supabase/functions/admin-api/index.ts`:
- Após `import { handleChurn } from "./routes/churn.ts";` adicionar:
```ts
import { handleMessages } from "./routes/messages.ts";
```
- Após `if (resource === "churn") return handleChurn(ctx);` adicionar:
```ts
    if (resource === "messages") return handleMessages(ctx);
```

- [ ] **Step 4: Deploy e verificação HTTP**

Deploy `admin-api` (mesmo comando da Task 2 Step 3 trocando `app-api`→`admin-api`). Verificar com JWT de **instrutor** e de **recepcionista** do seed:
```bash
curl -s "$URL/functions/v1/admin-api/messages/threads" -H "Authorization: Bearer $JWT_INSTRUCTOR"
# Expected: {"threads":[{"id":"<uuid>","kind":"coach","student":{"full_name":"..."},"unread":1,...}]}
curl -s "$URL/functions/v1/admin-api/messages/threads?kind=support" -H "Authorization: Bearer $JWT_INSTRUCTOR"
# Expected: {"error":"Fora do seu pool"} (status 403)
curl -s -X POST "$URL/functions/v1/admin-api/messages/send" -H "Authorization: Bearer $JWT_INSTRUCTOR" -H "Content-Type: application/json" -d '{"thread_id":"<coach_thread_uuid>","body":"opa, bora treinar"}'
# Expected: {"message":{"sender_role":"staff","body":"opa, bora treinar",...}}
```

- [ ] **Step 5: Commit**

```bash
cd C:/Users/erick/MITRA && git add mitra-backend/supabase/functions/admin-api/routes/messages.ts mitra-backend/supabase/functions/admin-api/index.ts && git commit -m "feat(admin-api): rota messages do staff (pool) + exceção de gate p/ instrutor"
```

---

## Task 4: mitra-app — lib de mensageria + hooks `useThreads`/`useChat`

**Files:**
- Create: `mitra-app/src/lib/messaging.ts`
- Create: `mitra-app/src/hooks/useThreads.ts`
- Create: `mitra-app/src/hooks/useChat.ts`
- Test: `mitra-app/src/__tests__/messaging.test.ts`

- [ ] **Step 1: Escrever o teste (falha primeiro)**

Create `mitra-app/src/__tests__/messaging.test.ts`:

```ts
import { previewOf, mergeIncoming, type ChatMessage } from "../lib/messaging";

describe("messaging lib", () => {
  it("previewOf usa body ou rótulo de imagem", () => {
    expect(previewOf({ body: "oi", attachment_path: null })).toBe("oi");
    expect(previewOf({ body: null, attachment_path: "t/x.jpg" })).toBe("📎 imagem");
  });

  it("mergeIncoming dedup por id e ordena por created_at asc", () => {
    const a: ChatMessage = { id: "1", sender_id: "u", sender_role: "student", body: "a", attachment_path: null, attachment_type: null, created_at: "2026-01-01T00:00:00Z" };
    const b: ChatMessage = { id: "2", sender_id: "u", sender_role: "staff", body: "b", attachment_path: null, attachment_type: null, created_at: "2026-01-02T00:00:00Z" };
    const dupA: ChatMessage = { ...a, body: "a2" };
    const out = mergeIncoming([a], [b, dupA]);
    expect(out.map((m) => m.id)).toEqual(["1", "2"]);
    expect(out[0].body).toBe("a"); // mantém o existente, não o duplicado
  });
});
```

- [ ] **Step 2: Rodar o teste — deve falhar**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx jest src/__tests__/messaging.test.ts`
Expected: FAIL — `Cannot find module '../lib/messaging'`.

- [ ] **Step 3: Implementar a lib**

Create `mitra-app/src/lib/messaging.ts`:

```ts
// ============================================================================
// MITRA App — Mensageria: tipos + chamadas ao app-api
// ============================================================================
import { api } from "./api";
import { supabase } from "./supabase";

export type ThreadKind = "coach" | "support";

export interface ChatMessage {
  id: string;
  sender_id: string;
  sender_role: "student" | "staff";
  body: string | null;
  attachment_path: string | null;
  attachment_type: "image" | null;
  created_at: string;
}

export interface ThreadSummary {
  id: string;
  kind: ThreadKind;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread: number;
}

export function previewOf(m: { body: string | null; attachment_path: string | null }): string {
  return m.body ? m.body : "📎 imagem";
}

/** Une mensagens existentes + recebidas, dedup por id, ordena asc por created_at. */
export function mergeIncoming(existing: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const m of existing) byId.set(m.id, m);
  for (const m of incoming) if (!byId.has(m.id)) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function listThreads(): Promise<ThreadSummary[]> {
  const { data } = await api<{ threads: ThreadSummary[] }>("messages/threads");
  return data?.threads ?? [];
}

export async function ensureThread(kind: ThreadKind): Promise<string | null> {
  const { data } = await api<{ thread: { id: string } }>("messages/ensure", {
    method: "POST",
    body: { kind },
  });
  return data?.thread?.id ?? null;
}

export async function listMessages(threadId: string, before?: string): Promise<ChatMessage[]> {
  const { data } = await api<{ messages: ChatMessage[] }>("messages/list", {
    params: { thread_id: threadId, before, limit: 30 },
  });
  return data?.messages ?? [];
}

export async function sendMessage(
  threadId: string,
  body: string | null,
  attachmentPath: string | null,
): Promise<ChatMessage | null> {
  const { data } = await api<{ message: ChatMessage }>("messages/send", {
    method: "POST",
    body: { thread_id: threadId, body, attachment_path: attachmentPath },
  });
  return data?.message ?? null;
}

export async function markRead(threadId: string): Promise<void> {
  await api("messages/read", { method: "POST", body: { thread_id: threadId } });
}

/** Faz sign + upload do arquivo local; retorna attachment_path ou null. */
export async function uploadImage(threadId: string, localUri: string): Promise<string | null> {
  const ext = (localUri.split(".").pop() || "jpg").toLowerCase();
  const { data: signed } = await api<{ upload_url: string; token: string; attachment_path: string }>(
    "messages/sign",
    { method: "POST", body: { thread_id: threadId, ext } },
  );
  if (!signed) return null;
  const file = await fetch(localUri);
  const blob = await file.blob();
  const up = await supabase.storage
    .from("message-attachments")
    .uploadToSignedUrl(signed.attachment_path, signed.token, blob);
  if (up.error) return null;
  return signed.attachment_path;
}

/** URL assinada de leitura para exibir a imagem (1h). */
export async function signedImageUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage
    .from("message-attachments")
    .createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
```

- [ ] **Step 4: Rodar o teste — deve passar**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx jest src/__tests__/messaging.test.ts`
Expected: PASS (2 testes).

- [ ] **Step 5: Implementar `useThreads`**

Create `mitra-app/src/hooks/useThreads.ts`:

```ts
import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { listThreads, type ThreadSummary } from "../lib/messaging";

export function useThreads() {
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const t = await listThreads();
    setThreads(t);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const channel = supabase
      .channel("threads-realtime")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "message_threads" },
        () => refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  const coach = threads.find((t) => t.kind === "coach") || null;
  const support = threads.find((t) => t.kind === "support") || null;
  return { threads, coach, support, loading, refresh };
}
```

- [ ] **Step 6: Implementar `useChat`**

Create `mitra-app/src/hooks/useChat.ts`:

```ts
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import {
  ensureThread,
  listMessages,
  sendMessage as apiSend,
  markRead,
  uploadImage,
  mergeIncoming,
  type ChatMessage,
  type ThreadKind,
} from "../lib/messaging";

export function useChat(kind: ThreadKind) {
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const tidRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const id = await ensureThread(kind);
      if (!active || !id) {
        setLoading(false);
        return;
      }
      setThreadId(id);
      tidRef.current = id;
      const hist = await listMessages(id);
      if (!active) return;
      setMessages(hist);
      setLoading(false);
      await markRead(id);
    })();
    return () => {
      active = false;
    };
  }, [kind]);

  useEffect(() => {
    if (!threadId) return;
    const channel = supabase
      .channel(`thread:${threadId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `thread_id=eq.${threadId}`,
        },
        (payload) => {
          setMessages((prev) => mergeIncoming(prev, [payload.new as ChatMessage]));
          markRead(threadId);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [threadId]);

  const send = useCallback(
    async (text: string) => {
      const id = tidRef.current;
      if (!id || !text.trim()) return;
      setSending(true);
      const msg = await apiSend(id, text.trim(), null);
      if (msg) setMessages((prev) => mergeIncoming(prev, [msg]));
      setSending(false);
    },
    [],
  );

  const sendImage = useCallback(async (localUri: string) => {
    const id = tidRef.current;
    if (!id) return;
    setSending(true);
    const path = await uploadImage(id, localUri);
    if (path) {
      const msg = await apiSend(id, null, path);
      if (msg) setMessages((prev) => mergeIncoming(prev, [msg]));
    }
    setSending(false);
  }, []);

  return { threadId, messages, loading, sending, send, sendImage };
}
```

- [ ] **Step 7: Typecheck + Commit**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit` → 0.
```bash
cd C:/Users/erick/MITRA && git add mitra-app/src/lib/messaging.ts mitra-app/src/hooks/useThreads.ts mitra-app/src/hooks/useChat.ts mitra-app/src/__tests__/messaging.test.ts && git commit -m "feat(app): lib de mensageria + hooks useThreads/useChat (realtime)"
```

---

## Task 5: mitra-app — tela de chat `app/chat/[kind].tsx` + rota no _layout

**Files:**
- Create: `mitra-app/app/chat/[kind].tsx`
- Modify: `mitra-app/app/_layout.tsx`

- [ ] **Step 1: Escrever a tela de chat**

Create `mitra-app/app/chat/[kind].tsx`:

```tsx
// ============================================================================
// MITRA App — Tela: Chat (coach | support) — modelo pool da unidade
// ============================================================================
import { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useChat } from "@/hooks/useChat";
import { signedImageUrl, type ChatMessage, type ThreadKind } from "@/lib/messaging";

function Bubble({ m }: { m: ChatMessage }) {
  const mine = m.sender_role === "student";
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  useEffect(() => {
    if (m.attachment_path) signedImageUrl(m.attachment_path).then(setImgUrl);
  }, [m.attachment_path]);
  return (
    <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}>
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
        {imgUrl && <Image source={{ uri: imgUrl }} style={styles.bubbleImg} />}
        {m.body ? (
          <Typography variant="body" color={mine ? colors.white : colors.ink}>
            {m.body}
          </Typography>
        ) : null}
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const params = useLocalSearchParams<{ kind: string }>();
  const kind: ThreadKind = params.kind === "support" ? "support" : "coach";
  const { messages, loading, sending, send, sendImage } = useChat(kind);
  const [text, setText] = useState("");

  const title = kind === "coach" ? "Seu coach" : "Suporte";

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) sendImage(res.assets[0].uri);
  };

  const onSend = () => {
    if (!text.trim()) return;
    send(text);
    setText("");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Icon name="arrowLeft" size={24} color={colors.ink} />
        </Pressable>
        <Typography variant="h2" color={colors.ink} style={styles.headerTitle}>
          {title}
        </Typography>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <FlatList
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={({ item }) => <Bubble m={item} />}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.center}>
                <Typography variant="body" color={colors.ink50} align="center">
                  Envie sua primeira mensagem. O time responde em breve.
                </Typography>
              </View>
            }
          />
          <View style={styles.inputBar}>
            <Pressable
              onPress={pickImage}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Anexar imagem"
            >
              <Icon name="plus" size={24} color={colors.ink50} />
            </Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Mensagem"
              placeholderTextColor={colors.ink30}
              style={styles.input}
              multiline
            />
            <Pressable
              onPress={onSend}
              disabled={sending || !text.trim()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Enviar"
            >
              <Icon
                name="arrow"
                size={24}
                color={sending || !text.trim() ? colors.ink30 : colors.ink}
              />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink10,
  },
  headerTitle: { flex: 1, textAlign: "center" },
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  bubbleRow: { flexDirection: "row" },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  bubble: { maxWidth: "78%", padding: spacing.md },
  bubbleMine: { backgroundColor: colors.ink },
  bubbleTheirs: { backgroundColor: colors.ink10 },
  bubbleImg: { width: 200, height: 200, marginBottom: spacing.xs },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.ink10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: colors.ink,
    maxHeight: 100,
    padding: 0,
  },
});
```

- [ ] **Step 2: Registrar a rota no Stack**

Modify `mitra-app/app/_layout.tsx`. No `<Stack>`, junto às outras `<Stack.Screen>`, adicionar (seguindo o padrão das telas empilhadas existentes — header oculto):
```tsx
        <Stack.Screen name="chat/[kind]" options={{ headerShown: false }} />
```

- [ ] **Step 3: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit` → 0.
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-f2 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-f2`
Expected: "Exported", sem erro de módulo.

- [ ] **Step 4: Commit**

```bash
cd C:/Users/erick/MITRA && git add "mitra-app/app/chat/[kind].tsx" mitra-app/app/_layout.tsx && git commit -m "feat(app): tela de chat coach/support (realtime + imagem)"
```

---

## Task 6: mitra-app — card do coach funcional na Home

**Files:**
- Modify: `mitra-app/app/(tabs)/index.tsx` (bloco do coach card, ~linhas 214-228 + estilos `coachCard`/`coachHeading`/`coachBody`/`coachBtn`)

- [ ] **Step 1: Importar o hook e navegação**

No topo de `mitra-app/app/(tabs)/index.tsx`, junto aos imports de hooks (`import { useClasses } from "@/hooks/useClasses";`), adicionar:
```tsx
import { useThreads } from "@/hooks/useThreads";
import { router } from "expo-router";
```
(Se `router` já estiver importado de `expo-router`, não duplicar — usar o existente.)

No corpo do componente, junto aos outros hooks (após `const { schedules, ... } = useClasses();`), adicionar:
```tsx
  const { coach: coachThread } = useThreads();
```

- [ ] **Step 2: Substituir o card estático por funcional**

Substituir o bloco do coach card (atualmente):
```tsx
        {/* ── Coach card ──────────────────────────────────────── */}
        <View style={styles.coachCard}>
          <Typography variant="h2" color={colors.ink} style={styles.coachHeading}>
            Seu coach
          </Typography>
          <Typography variant="body" color={colors.ink70} style={styles.coachBody}>
            {/* ...texto atual... */}
          </Typography>
          <Button
            title="Falar com o coach"
            variant="primary"
            disabled
            onPress={() => Alert.alert("Coach", "Em breve")}
            accessibilityLabel="Falar com o coach"
            style={styles.coachBtn}
          />
        </View>
```
por:
```tsx
        {/* ── Coach card ──────────────────────────────────────── */}
        <Pressable
          style={styles.coachCard}
          onPress={() => router.push("/chat/coach")}
          accessibilityRole="button"
          accessibilityLabel="Abrir conversa com o coach"
        >
          <View style={styles.coachHeaderRow}>
            <Typography variant="h2" color={colors.ink} style={styles.coachHeading}>
              Seu coach
            </Typography>
            {coachThread && coachThread.unread > 0 && (
              <View style={styles.coachBadge}>
                <Typography variant="label" color={colors.white}>
                  {coachThread.unread}
                </Typography>
              </View>
            )}
          </View>
          <Typography
            variant="body"
            color={colors.ink70}
            style={styles.coachBody}
            numberOfLines={1}
          >
            {coachThread?.last_message_preview || "Fale com seu coach quando quiser."}
          </Typography>
          <View style={styles.coachCta}>
            <Typography variant="label" color={colors.ink}>
              ABRIR CONVERSA
            </Typography>
            <Icon name="arrow" size={16} color={colors.ink} />
          </View>
        </Pressable>
```

- [ ] **Step 3: Ajustar estilos**

No `StyleSheet.create`, no bloco `// Coach card`, manter `coachCard`/`coachHeading`/`coachBody` e substituir `coachBtn` por:
```tsx
  coachHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  coachBadge: {
    backgroundColor: colors.ink,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  coachCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
```
Se `Alert`/`Button` ficarem sem uso no arquivo após a substituição, removê-los do import (`react-native` / `@mitra/ui`). Confirmar `Icon` e `Pressable` importados (Pressable já é usado no arquivo; garantir `Icon` de `@mitra/ui`).

- [ ] **Step 4: Typecheck + bundle smoke**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx tsc --noEmit` → 0.
Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-f2 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-f2`
Expected: "Exported".

- [ ] **Step 5: Commit**

```bash
cd C:/Users/erick/MITRA && git add "mitra-app/app/(tabs)/index.tsx" && git commit -m "feat(app): card do coach funcional na Home (preview + badge + abrir chat)"
```

---

## Task 7: mitra-admin — página WebMessages + nav

**Files:**
- Create: `mitra-admin/src/lib/messaging.ts`
- Create: `mitra-admin/src/app/(admin)/messages/page.tsx`
- Modify: `mitra-admin/src/components/layout/Sidebar.tsx`
- Test: `mitra-admin/src/__tests__/messaging.test.ts`

- [ ] **Step 1: Escrever o teste (falha primeiro)**

Create `mitra-admin/src/__tests__/messaging.test.ts`:

```ts
import { previewOf, mergeIncoming, type ChatMessage } from "../lib/messaging";

describe("admin messaging lib", () => {
  it("previewOf", () => {
    expect(previewOf({ body: "x", attachment_path: null })).toBe("x");
    expect(previewOf({ body: null, attachment_path: "t/a.png" })).toBe("📎 imagem");
  });
  it("mergeIncoming dedup + ordena", () => {
    const a: ChatMessage = { id: "1", sender_id: "s", sender_role: "staff", body: "a", attachment_path: null, attachment_type: null, created_at: "2026-01-01T00:00:00Z" };
    const b: ChatMessage = { id: "2", sender_id: "u", sender_role: "student", body: "b", attachment_path: null, attachment_type: null, created_at: "2026-01-02T00:00:00Z" };
    expect(mergeIncoming([a], [b, { ...a, body: "z" }]).map((m) => m.id)).toEqual(["1", "2"]);
  });
});
```

- [ ] **Step 2: Rodar o teste — deve falhar**

Run: `cd C:/Users/erick/MITRA/mitra-admin && npx jest src/__tests__/messaging.test.ts`
Expected: FAIL — `Cannot find module '../lib/messaging'`.

- [ ] **Step 3: Implementar a lib admin**

Create `mitra-admin/src/lib/messaging.ts`:

```ts
// ============================================================================
// MITRA Admin — Mensageria: tipos + chamadas à admin-api
// ============================================================================
import { adminApi } from "./admin-api";
import { createClient } from "./supabase";

export interface ChatMessage {
  id: string;
  sender_id: string;
  sender_role: "student" | "staff";
  body: string | null;
  attachment_path: string | null;
  attachment_type: "image" | null;
  created_at: string;
}

export interface AdminThread {
  id: string;
  kind: "coach" | "support";
  student: { id: string; full_name: string; avatar_url: string | null } | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread: number;
}

export function previewOf(m: { body: string | null; attachment_path: string | null }): string {
  return m.body ? m.body : "📎 imagem";
}

export function mergeIncoming(existing: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const m of existing) byId.set(m.id, m);
  for (const m of incoming) if (!byId.has(m.id)) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function listThreads(q?: string): Promise<AdminThread[]> {
  const params: Record<string, string> = {};
  if (q) params.q = q;
  const { data } = await adminApi<{ threads: AdminThread[] }>("messages/threads", { params });
  return data?.threads ?? [];
}

export async function listMessages(threadId: string): Promise<ChatMessage[]> {
  const { data } = await adminApi<{ messages: ChatMessage[] }>("messages/list", {
    params: { thread_id: threadId },
  });
  return data?.messages ?? [];
}

export async function reply(threadId: string, body: string): Promise<ChatMessage | null> {
  const { data } = await adminApi<{ message: ChatMessage }>("messages/send", {
    method: "POST",
    body: { thread_id: threadId, body },
  });
  return data?.message ?? null;
}

export async function markRead(threadId: string): Promise<void> {
  await adminApi("messages/read", { method: "POST", body: { thread_id: threadId } });
}

export async function signedImageUrl(path: string): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase.storage
    .from("message-attachments")
    .createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export function subscribeThread(threadId: string, onInsert: (m: ChatMessage) => void) {
  const supabase = createClient();
  const channel = supabase
    .channel(`admin-thread:${threadId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `thread_id=eq.${threadId}` },
      (payload) => onInsert(payload.new as ChatMessage),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
```

- [ ] **Step 4: Rodar o teste — deve passar**

Run: `cd C:/Users/erick/MITRA/mitra-admin && npx jest src/__tests__/messaging.test.ts`
Expected: PASS (2 testes).

- [ ] **Step 5: Implementar a página WebMessages**

Create `mitra-admin/src/app/(admin)/messages/page.tsx`:

```tsx
// ============================================================================
// MITRA Admin — WebMessages (pool da unidade)
// ============================================================================
"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  listThreads,
  listMessages,
  reply,
  markRead,
  subscribeThread,
  mergeIncoming,
  type AdminThread,
  type ChatMessage,
} from "@/lib/messaging";
import { Search, Send } from "lucide-react";

export default function MessagesPage() {
  const [threads, setThreads] = useState<AdminThread[]>([]);
  const [q, setQ] = useState("");
  const [active, setActive] = useState<AdminThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const refreshThreads = useCallback(async () => {
    setThreads(await listThreads(q));
  }, [q]);

  useEffect(() => {
    refreshThreads();
  }, [refreshThreads]);

  const openThread = useCallback(async (t: AdminThread) => {
    setActive(t);
    setMessages(await listMessages(t.id));
    await markRead(t.id);
    refreshThreads();
  }, [refreshThreads]);

  useEffect(() => {
    if (!active) return;
    const unsub = subscribeThread(active.id, (m) => {
      setMessages((prev) => mergeIncoming(prev, [m]));
      markRead(active.id);
    });
    return unsub;
  }, [active]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const onSend = async () => {
    if (!active || !text.trim()) return;
    setSending(true);
    const m = await reply(active.id, text.trim());
    if (m) setMessages((prev) => mergeIncoming(prev, [m]));
    setText("");
    setSending(false);
    refreshThreads();
  };

  return (
    <div>
      <PageHeader title="Mensagens" subtitle="Conversas do seu pool (coach ou suporte)" />
      <div className="flex h-[calc(100vh-180px)] gap-4">
        {/* Lista de threads */}
        <div className="w-80 shrink-0 border rounded-lg overflow-hidden flex flex-col">
          <div className="flex items-center gap-2 p-3 border-b">
            <Search size={16} className="text-gray-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar aluno"
              className="w-full text-sm outline-none"
            />
          </div>
          <div className="flex-1 overflow-y-auto">
            {threads.map((t) => (
              <button
                key={t.id}
                onClick={() => openThread(t)}
                className={`w-full text-left p-3 border-b hover:bg-gray-50 ${
                  active?.id === t.id ? "bg-gray-100" : ""
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="font-medium text-sm">
                    {t.student?.full_name || "Aluno"}
                  </span>
                  {t.unread > 0 && (
                    <span className="bg-black text-white text-xs rounded-full px-2 py-0.5">
                      {t.unread}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 truncate">
                  {t.last_message_preview || "—"}
                </p>
              </button>
            ))}
            {threads.length === 0 && (
              <p className="p-4 text-sm text-gray-400">Nenhuma conversa.</p>
            )}
          </div>
        </div>

        {/* Conversa */}
        <div className="flex-1 border rounded-lg flex flex-col">
          {!active ? (
            <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
              Selecione uma conversa
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${
                      m.sender_role === "staff" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[70%] px-3 py-2 text-sm ${
                        m.sender_role === "staff"
                          ? "bg-black text-white"
                          : "bg-gray-100 text-black"
                      }`}
                    >
                      {m.body}
                    </div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>
              <div className="flex items-center gap-2 p-3 border-t">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && onSend()}
                  placeholder="Responder…"
                  className="flex-1 text-sm outline-none"
                />
                <button
                  onClick={onSend}
                  disabled={sending || !text.trim()}
                  className="text-black disabled:text-gray-300"
                  aria-label="Enviar"
                >
                  <Send size={18} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Adicionar item na navegação**

Modify `mitra-admin/src/components/layout/Sidebar.tsx`:
- No import de ícones do `lucide-react`, adicionar `MessageSquare`.
- No array `navItems`, após `{ href: "/training-plans", label: "Planos de Treino", icon: ClipboardList },` adicionar:
```tsx
  { href: "/messages", label: "Mensagens", icon: MessageSquare },
```

- [ ] **Step 7: Typecheck + Commit**

Run: `cd C:/Users/erick/MITRA/mitra-admin && npx tsc --noEmit` → 0.
```bash
cd C:/Users/erick/MITRA && git add mitra-admin/src/lib/messaging.ts "mitra-admin/src/app/(admin)/messages/page.tsx" mitra-admin/src/components/layout/Sidebar.tsx mitra-admin/src/__tests__/messaging.test.ts && git commit -m "feat(admin): WebMessages (pool) + nav"
```

---

## Task 8: Regressão, deploy e verificação E2E

**Files:** —

- [ ] **Step 1: Regressão do monorepo**

Run: `cd C:/Users/erick/MITRA && npm run typecheck 2>&1 | tail -6`
Expected: 4/4 workspaces passam (mitra-types, mitra-ui, mitra-app, mitra-admin).
Run: `cd C:/Users/erick/MITRA && npm run test 2>&1 | grep -E "Tests:|Suites:|PASS|FAIL" | tail -15`
Expected: tudo verde, incluindo os novos `messaging.test.ts` (app: +2, admin: +2). Se algum teste existente quebrar por mudança no `(tabs)/index.tsx`, ajustar o teste ao novo card (sem remover asserções de comportamento).

- [ ] **Step 2: Bundle final do app**

Run: `cd C:/Users/erick/MITRA/mitra-app && npx expo export --platform ios --output-dir C:/Users/erick/MITRA/.tmp-f2 2>&1 | tail -3 && rm -rf C:/Users/erick/MITRA/.tmp-f2`
Expected: "Exported", sem erro de módulo/asset.

- [ ] **Step 3: Deploy das functions e re-verificação**

Garantir `app-api` e `admin-api` deployados (Tasks 2/3). Re-rodar a verificação de RLS (`mitra-backend/supabase/tests/messaging_rls.sql` via MCP `execute_sql`) → `TODAS as asserções passaram`.

- [ ] **Step 4: Checklist E2E manual (registrar resultado no commit/PR)**

Com 2 contas (aluno do seed + um instrutor do seed):
1. App aluno → Home → card do coach → abre `/chat/coach` → envia "oi". → mensagem aparece (echo).
2. Admin (logado como instrutor) → Mensagens → thread do aluno aparece com badge 1 → abre → "oi" visível → responde "olá". 
3. App aluno (com a tela aberta) → a resposta "olá" aparece em tempo real (Realtime) → badge zera após ler.
4. Aluno envia imagem (anexo) → admin vê a imagem (URL assinada).
5. Instrutor tenta `?kind=support` → 403 "Fora do seu pool". Recepcionista vê Suporte e não Coach.
6. Aluno B (outra org) não enxerga threads da org A (isolamento).
Registrar quais passaram. Qualquer falha de comportamento → corrigir o código responsável (não relaxar teste/escopo).

- [ ] **Step 5: Commit (se houve ajuste)**

```bash
cd C:/Users/erick/MITRA && git add -A -- mitra-app mitra-admin mitra-backend && git commit -m "test(f2): regressão + ajustes de verificação E2E" || echo "nada a commitar"
```

---

## Self-Review (autor do plano)

- **Cobertura da spec:** §1 esquema → T1; §2 RLS/função/Storage → T1; §3 Realtime → T1 (publication) + T4/T5/T7 (assinaturas); §4 endpoints app → T2, admin → T3 (+ exceção de gate p/ instrutor, detalhe de integração descoberto: `STAFF_ROLES` exclui `instructor`); §5 telas app (chat + card Home + hooks) → T4/T5/T6, admin WebMessages → T7; §6 fluxo imagem → T2/T3 `sign` + T4 `uploadImage` + T5 picker; §7 erros (vazio, sem staff, RLS 403, paginação `before`, idempotência `ensure`) → T2/T3/T4/T5; §8 testes → T1 (RLS script), T4/T7 (jest libs), T8 (E2E). Sem lacunas.
- **Placeholders:** nenhum "TBD"/"depois"; código completo em todos os steps; comandos com saída esperada. A numeração da migration tem decisão concreta (T1S1) com default fixo `00015`.
- **Consistência de tipos:** `ChatMessage`/`ThreadSummary`/`AdminThread` definidos em T4/T7 e usados consistentemente; `previewOf`/`mergeIncoming` mesma assinatura em app e admin; nomes de ação (`threads/ensure/list/send/read/sign`) idênticos entre T2 (app), T3 (admin) e libs T4/T7; rota chat `/chat/coach` (T6) casa com `app/chat/[kind].tsx` + `params.kind` (T5); função SQL `messaging_can_access_thread(uid, thread_id)` referenciada igual nas 3 policies (T1).

---

## Execution Handoff

Plano salvo em `docs/superpowers/plans/2026-05-17-f2-mensageria.md`.
