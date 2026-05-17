// ============================================================================
// MITRA Admin — Dashboard Page
// ============================================================================
"use client";

import { PageHeader } from "@/components/layout/PageHeader";
import { KpiCard } from "@/components/ui/KpiCard";
import { OccupancyCard } from "@/components/ui/OccupancyCard";
import { useDashboard } from "@/hooks/useDashboard";
import { formatCurrency } from "@/lib/utils";
import {
  Users,
  DollarSign,
  ScanLine,
  UserMinus,
  CreditCard,
  ScanFace,
  RefreshCw,
  Cpu,
  Wifi,
  WifiOff,
} from "lucide-react";

export default function DashboardPage() {
  const { data, isLoading, refresh } = useDashboard();

  if (isLoading || !data) {
    return (
      <div>
        <PageHeader title="Dashboard" />
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="kpi-card animate-pulse">
              <div className="h-4 bg-gray-100 rounded w-24 mb-2" />
              <div className="h-8 bg-gray-100 rounded w-16" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const { kpis, gyms, devices } = data;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Visão geral da MITRA Academia"
        actions={
          <button onClick={refresh} className="btn-outline flex items-center gap-2">
            <RefreshCw size={16} />
            Atualizar
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        <KpiCard
          title="Membros Ativos"
          value={kpis.active_members}
          icon={Users}
          variant="primary"
        />
        <KpiCard
          title="MRR"
          value={formatCurrency(kpis.mrr)}
          icon={DollarSign}
          variant="success"
        />
        <KpiCard
          title="Check-ins Hoje"
          value={kpis.today_checkins}
          icon={ScanLine}
        />
        <KpiCard
          title="Churn (mês)"
          value={kpis.churn_this_month}
          icon={UserMinus}
          variant={kpis.churn_this_month > 10 ? "error" : "default"}
        />
        <KpiCard
          title="Pgtos Pendentes"
          value={kpis.pending_payments}
          icon={CreditCard}
          variant={kpis.pending_payments > 5 ? "warning" : "default"}
        />
        <KpiCard
          title="Facial Ativo"
          value={`${kpis.enrollment_rate}%`}
          icon={ScanFace}
        />
      </div>

      {/* Ocupação por Unidade */}
      <h2 className="text-lg font-bold text-gray-900 mb-4">
        Ocupação em Tempo Real
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {gyms.map((gym) => (
          <OccupancyCard key={gym.id} gym={gym} />
        ))}
      </div>

      {/* Dispositivos Control iD */}
      <h2 className="text-lg font-bold text-gray-900 mb-4">
        Dispositivos Control iD
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {devices.map((device) => {
          const gym = gyms.find((g) => g.id === device.gym_id);
          const isOnline = device.status === "online";
          return (
            <div key={device.id} className="card">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Cpu size={16} className="text-gray-400" />
                  <span className="font-medium text-gray-900">
                    {gym?.name ?? device.gym_id}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {isOnline ? (
                    <Wifi size={14} className="text-emerald-500" />
                  ) : (
                    <WifiOff size={14} className="text-red-500" />
                  )}
                  <span
                    className={
                      isOnline
                        ? "badge-success"
                        : "badge-error"
                    }
                  >
                    {device.status}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs text-gray-500">
                <div>
                  <p className="font-semibold text-gray-900">{device.users_count}</p>
                  <p>Usuários</p>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">
                    {device.firmware_version || "—"}
                  </p>
                  <p>Firmware</p>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">
                    {device.last_heartbeat
                      ? new Date(device.last_heartbeat).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </p>
                  <p>Heartbeat</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
