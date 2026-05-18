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
