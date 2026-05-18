// ============================================================================
// MITRA App — Mensageria: tipos + chamadas ao app-api
// ============================================================================
import * as FileSystem from "expo-file-system/legacy";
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

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = globalThis.atob
    ? globalThis.atob(base64)
    : Buffer.from(base64, "base64").toString("binary");
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** Faz sign + upload do arquivo local; retorna attachment_path ou null. */
export async function uploadImage(threadId: string, localUri: string): Promise<string | null> {
  const ext = (localUri.split(".").pop() || "jpg").toLowerCase();
  const { data: signed } = await api<{ upload_url: string; token: string; attachment_path: string }>(
    "messages/sign",
    { method: "POST", body: { thread_id: threadId, ext } },
  );
  if (!signed) return null;
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const bytes = base64ToUint8Array(base64);
  const up = await supabase.storage
    .from("message-attachments")
    .uploadToSignedUrl(signed.attachment_path, signed.token, bytes, {
      contentType: MIME[ext] || "image/jpeg",
    });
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
