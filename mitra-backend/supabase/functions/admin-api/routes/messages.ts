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
    const { data: threads } = await supabase
      .from("message_threads")
      .select(
        "id, kind, last_message_at, last_message_preview, staff_last_read_at, student:profiles!message_threads_student_id_fkey(id, full_name, avatar_url)",
      )
      .eq("organization_id", profile.organization_id)
      .eq("kind", kind)
      .order("last_message_at", { ascending: false, nullsFirst: false });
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
    const rawLimit = parseInt(url.searchParams.get("limit") || "30");
    const limit = Math.min(isNaN(rawLimit) ? 30 : rawLimit, 50);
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
