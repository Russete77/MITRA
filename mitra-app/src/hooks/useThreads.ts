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
