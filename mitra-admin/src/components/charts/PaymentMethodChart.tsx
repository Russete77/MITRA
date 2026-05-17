// ============================================================================
// MITRA Admin — Payment Method Doughnut Chart
// ============================================================================
"use client";

import "./ChartSetup";
import { Doughnut } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";
import { formatCurrency } from "@/lib/utils";

interface Props {
  byMethod: { method: string; total: number; count: number }[];
}

const METHOD_COLORS: Record<string, string> = {
  pix: "#00C896",
  boleto: "#3B82F6",
  credit_card: "#F59E0B",
  cartao: "#F59E0B",
  debit: "#8B5CF6",
};

const METHOD_LABELS: Record<string, string> = {
  pix: "PIX",
  boleto: "Boleto",
  credit_card: "Cartão de Crédito",
  cartao: "Cartão",
  debit: "Débito",
};

export function PaymentMethodChart({ byMethod }: Props) {
  const labels = byMethod.map((d) => METHOD_LABELS[d.method] ?? d.method);
  const values = byMethod.map((d) => d.total);
  const colors = byMethod.map((d) => METHOD_COLORS[d.method] ?? "#9CA3AF");

  const data = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: colors,
        borderWidth: 0,
        hoverOffset: 6,
      },
    ],
  };

  const options: ChartOptions<"doughnut"> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "65%",
    plugins: {
      legend: {
        position: "bottom",
        labels: { usePointStyle: true, pointStyle: "circle", font: { size: 12 }, padding: 16 },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const item = byMethod[ctx.dataIndex];
            return `${ctx.label}: ${formatCurrency(item.total)} (${item.count} pgtos)`;
          },
        },
      },
    },
  };

  return (
    <div className="h-64">
      <Doughnut data={data} options={options} />
    </div>
  );
}
