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
    // máx. 2 threads por aluno (UNIQUE student_id,kind) → loop limitado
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
    const rawLimit = parseInt(url.searchParams.get("limit") || "30");
    const limit = Math.min(isNaN(rawLimit) ? 30 : rawLimit, 50);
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
