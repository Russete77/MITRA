// ============================================================================
// MITRA Admin — WebMessages (pool da unidade)
// ============================================================================
"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  listThreads,
  listMessages,
  reply,
  markRead,
  subscribeThread,
  mergeIncoming,
  signedImageUrl,
  type AdminThread,
  type ChatMessage,
} from "@/lib/messaging";
import { Search, Send } from "lucide-react";

function MessageImage({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    signedImageUrl(path).then((u) => {
      if (active) setUrl(u);
    });
    return () => {
      active = false;
    };
  }, [path]);
  if (!url) return <span className="text-xs opacity-60">carregando imagem…</span>;
  return <img src={url} alt="imagem" className="max-w-full rounded" />;
}

export default function MessagesPage() {
  const [threads, setThreads] = useState<AdminThread[]>([]);
  const [q, setQ] = useState("");
  const [active, setActive] = useState<AdminThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const refreshThreads = useCallback(async () => {
    setThreads(await listThreads());
  }, []);

  const visibleThreads = useMemo(
    () =>
      threads.filter((t) =>
        (t.student?.full_name || "").toLowerCase().includes(q.toLowerCase()),
      ),
    [threads, q],
  );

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
      if (m.sender_role !== "staff") markRead(active.id);
    });
    return unsub;
  }, [active?.id]);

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
      <PageHeader title="Mensagens" description="Conversas do seu pool (coach ou suporte)" />
      <div className="flex h-[calc(100vh-180px)] gap-4">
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
            {visibleThreads.map((t) => (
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
            {visibleThreads.length === 0 && (
              <p className="p-4 text-sm text-gray-400">Nenhuma conversa.</p>
            )}
          </div>
        </div>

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
                      {m.attachment_path && m.attachment_type === "image" ? (
                        <MessageImage path={m.attachment_path} />
                      ) : (
                        m.body
                      )}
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
