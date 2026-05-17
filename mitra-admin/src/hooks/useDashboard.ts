// ============================================================================
// MITRA Admin — Dashboard Data Hook
// ============================================================================
"use client";

import { useEffect, useState, useCallback } from "react";
import { adminApi } from "@/lib/admin-api";
import type { DashboardData } from "@/types";

export function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    const { data: result, error: err } = await adminApi<DashboardData>("dashboard");
    if (err) setError(err);
    else setData(result);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetch();
    // Auto-refresh a cada 30s
    const interval = setInterval(fetch, 30_000);
    return () => clearInterval(interval);
  }, [fetch]);

  return { data, isLoading, error, refresh: fetch };
}
