// ============================================================================
// MITRA Admin — Analytics Page
// ============================================================================
"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { KpiCard } from "@/components/ui/KpiCard";
import { CheckinsByHourChart } from "@/components/charts/CheckinsByHourChart";
import { DailyMetricsChart } from "@/components/charts/DailyMetricsChart";
import { MonthlyMetricsChart } from "@/components/charts/MonthlyMetricsChart";
import { adminApi } from "@/lib/admin-api";
import {
  ScanLine,
  Users,
  Clock,
  TrendingUp,
  RefreshCw,
} from "lucide-react";
import type {
  AnalyticsCheckinsByHour,
  AnalyticsDailyMetrics,
  AnalyticsMonthlyMetrics,
  Gym,
} from "@/types";

interface AnalyticsData {
  checkins_by_hour: AnalyticsCheckinsByHour[];
  daily_metrics: AnalyticsDailyMetrics[];
  monthly_metrics: AnalyticsMonthlyMetrics[];
  summary: {
    total_checkins_30d: number;
    unique_users_30d: number;
    avg_duration_30d: number;
    peak_hour: number;
  };
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [selectedGym, setSelectedGym] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  async function fetchData(gymId?: string) {
    setLoading(true);
    const params: Record<string, string> = {};
    if (gymId && gymId !== "all") params.gym_id = gymId;

    const [analyticsRes, gymsRes] = await Promise.all([
      adminApi<AnalyticsData>("analytics", { params }),
      gyms.length === 0
        ? adminApi<Gym[]>("analytics/gyms")
        : Promise.resolve({ data: gyms, error: null }),
    ]);

    if (analyticsRes.data) setData(analyticsRes.data);
    if (gymsRes.data && gyms.length === 0) setGyms(gymsRes.data);
    setLoading(false);
  }

  useEffect(() => {
    fetchData(selectedGym);
  }, [selectedGym]);

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Analytics" />
        <div className="grid grid-cols-4 gap-4 mb-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="kpi-card animate-pulse">
              <div className="h-4 bg-gray-100 rounded w-24 mb-2" />
              <div className="h-8 bg-gray-100 rounded w-16" />
            </div>
          ))}
        </div>
        <div className="card animate-pulse h-80 mb-6" />
      </div>
    );
  }

  const { summary } = data;

  return (
    <div>
      <PageHeader
        title="Analytics"
        description="Métricas de check-ins e engajamento"
        actions={
          <div className="flex items-center gap-3">
            <select
              value={selectedGym}
              onChange={(e) => setSelectedGym(e.target.value)}
              className="input text-sm py-2"
            >
              <option value="all">Todas as unidades</option>
              {gyms.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => fetchData(selectedGym)}
              className="btn-outline flex items-center gap-2"
            >
              <RefreshCw size={16} />
              Atualizar
            </button>
          </div>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <KpiCard
          title="Check-ins (30d)"
          value={summary.total_checkins_30d}
          icon={ScanLine}
          variant="primary"
        />
        <KpiCard
          title="Usuários Únicos (30d)"
          value={summary.unique_users_30d}
          icon={Users}
        />
        <KpiCard
          title="Duração Média"
          value={`${Math.round(summary.avg_duration_30d)}min`}
          icon={Clock}
        />
        <KpiCard
          title="Horário de Pico"
          value={`${String(summary.peak_hour).padStart(2, "0")}:00`}
          icon={TrendingUp}
        />
      </div>

      {/* Check-ins por Hora */}
      <div className="card mb-6">
        <h3 className="font-bold text-gray-900 mb-4">Check-ins por Horário</h3>
        <CheckinsByHourChart byHour={data.checkins_by_hour} />
      </div>

      {/* Métricas Diárias + Mensais */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-bold text-gray-900 mb-4">Métricas Diárias (30 dias)</h3>
          <DailyMetricsChart dailyMetrics={data.daily_metrics} />
        </div>
        <div className="card">
          <h3 className="font-bold text-gray-900 mb-4">Métricas Mensais (12 meses)</h3>
          <MonthlyMetricsChart monthlyMetrics={data.monthly_metrics} />
        </div>
      </div>
    </div>
  );
}
