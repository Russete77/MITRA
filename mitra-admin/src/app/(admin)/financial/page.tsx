// ============================================================================
// MITRA Admin — Financial Page
// ============================================================================
"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { KpiCard } from "@/components/ui/KpiCard";
import { PAYMENT_STATUS_BADGE } from "@/lib/constants";
import { RevenueChart } from "@/components/charts/RevenueChart";
import { PaymentMethodChart } from "@/components/charts/PaymentMethodChart";
import { adminApi } from "@/lib/admin-api";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  DollarSign,
  TrendingUp,
  Clock,
  AlertTriangle,
  UserMinus,
  BarChart3,
  RefreshCw,
} from "lucide-react";
import type { FinancialOverview, Payment } from "@/types";

export default function FinancialPage() {
  const [overview, setOverview] = useState<FinancialOverview | null>(null);
  const [pendingPayments, setPendingPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchData() {
    setLoading(true);
    const [ovRes, payRes] = await Promise.all([
      adminApi<FinancialOverview>("financial"),
      adminApi<Payment[]>("financial/pending"),
    ]);
    if (ovRes.data) setOverview(ovRes.data);
    if (payRes.data) setPendingPayments(payRes.data);
    setLoading(false);
  }

  useEffect(() => {
    fetchData();
  }, []);

  const STATUS_BADGE = PAYMENT_STATUS_BADGE;

  if (loading || !overview) {
    return (
      <div>
        <PageHeader title="Financeiro" />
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

  return (
    <div>
      <PageHeader
        title="Financeiro"
        description="Receita, pagamentos e métricas financeiras"
        actions={
          <button onClick={fetchData} className="btn-outline flex items-center gap-2">
            <RefreshCw size={16} />
            Atualizar
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        <KpiCard
          title="MRR"
          value={formatCurrency(overview.mrr)}
          icon={DollarSign}
          variant="success"
        />
        <KpiCard
          title="Variação MRR"
          value={`${overview.mrr_change > 0 ? "+" : ""}${overview.mrr_change.toFixed(1)}%`}
          icon={TrendingUp}
          variant={overview.mrr_change >= 0 ? "success" : "error"}
        />
        <KpiCard
          title="Recebido (90d)"
          value={formatCurrency(overview.total_received_90d)}
          icon={DollarSign}
        />
        <KpiCard
          title="Pendentes"
          value={formatCurrency(overview.total_pending)}
          icon={Clock}
          variant={overview.total_pending > 0 ? "warning" : "default"}
        />
        <KpiCard
          title="Em Atraso"
          value={formatCurrency(overview.total_overdue)}
          icon={AlertTriangle}
          variant={overview.total_overdue > 0 ? "error" : "default"}
        />
        <KpiCard
          title="ARPU"
          value={formatCurrency(overview.arpu)}
          icon={BarChart3}
        />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="card lg:col-span-2">
          <h3 className="font-bold text-gray-900 mb-4">Receita Diária (90 dias)</h3>
          <RevenueChart dailyRevenue={overview.daily_revenue} />
        </div>
        <div className="card">
          <h3 className="font-bold text-gray-900 mb-4">Por Método de Pagamento</h3>
          <PaymentMethodChart byMethod={overview.by_method} />
        </div>
      </div>

      {/* Pagamentos Pendentes / Em Atraso */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-900">Pagamentos Pendentes e em Atraso</h3>
          <span className="text-sm text-gray-500">
            {pendingPayments.length} pagamento{pendingPayments.length !== 1 ? "s" : ""}
          </span>
        </div>

        {pendingPayments.length === 0 ? (
          <p className="text-gray-400 text-center py-8">Nenhum pagamento pendente.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="pb-2 font-medium">Descrição</th>
                  <th className="pb-2 font-medium">Vencimento</th>
                  <th className="pb-2 font-medium">Valor</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pendingPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="py-3">{p.description ?? "Mensalidade"}</td>
                    <td className="py-3 text-gray-500">{formatDate(p.due_date)}</td>
                    <td className="py-3 font-semibold">{formatCurrency(p.amount)}</td>
                    <td className="py-3">
                      <span className={STATUS_BADGE[p.status] ?? "badge-default"}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
