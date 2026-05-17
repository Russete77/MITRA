// ============================================================================
// MITRA Admin — Monthly Metrics Bar Chart (new vs cancelled + revenue line)
// ============================================================================
"use client";

import "./ChartSetup";
import { Bar } from "react-chartjs-2";
import type { ChartOptions, ChartData } from "chart.js";
import { formatCurrency } from "@/lib/utils";

interface MonthlyMetric {
  month: string;
  new_members: number;
  cancelled: number;
  revenue: number;
  checkins: number;
}

interface Props {
  monthlyMetrics: MonthlyMetric[];
}

export function MonthlyMetricsChart({ monthlyMetrics }: Props) {
  const labels = monthlyMetrics.map((d) => d.month);

  const data = {
    labels,
    datasets: [
      {
        type: "bar" as const,
        label: "Novos Membros",
        data: monthlyMetrics.map((d) => d.new_members),
        backgroundColor: "rgba(0, 200, 150, 0.7)",
        borderRadius: 4,
        yAxisID: "y",
      },
      {
        type: "bar" as const,
        label: "Cancelados",
        data: monthlyMetrics.map((d) => d.cancelled),
        backgroundColor: "rgba(239, 68, 68, 0.7)",
        borderRadius: 4,
        yAxisID: "y",
      },
      {
        type: "line" as const,
        label: "Receita",
        data: monthlyMetrics.map((d) => d.revenue),
        borderColor: "#3B82F6",
        tension: 0.3,
        pointRadius: 3,
        yAxisID: "y1",
      },
    ],
  };

  const options: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: { usePointStyle: true, pointStyle: "circle", font: { size: 12 } },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            if (ctx.dataset.label === "Receita") {
              return `Receita: ${formatCurrency(ctx.parsed.y ?? 0)}`;
            }
            return `${ctx.dataset.label}: ${ctx.parsed.y}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 } },
      },
      y: {
        position: "left",
        grid: { color: "rgba(0,0,0,0.05)" },
        ticks: { font: { size: 11 } },
        beginAtZero: true,
        title: { display: true, text: "Membros", font: { size: 12 } },
      },
      y1: {
        position: "right",
        grid: { display: false },
        ticks: {
          callback: (v) => formatCurrency(Number(v)),
          font: { size: 11 },
        },
        title: { display: true, text: "Receita", font: { size: 12 } },
      },
    },
  };

  return (
    <div className="h-80">
      <Bar
        data={data as unknown as ChartData<"bar", number[], string>}
        options={options}
      />
    </div>
  );
}
