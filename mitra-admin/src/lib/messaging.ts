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
