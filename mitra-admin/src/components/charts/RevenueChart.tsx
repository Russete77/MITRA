// ============================================================================
// MITRA Admin — Revenue Line Chart
// ============================================================================
"use client";

import "./ChartSetup";
import { Line } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";
import { formatCurrency } from "@/lib/utils";

interface Props {
  dailyRevenue: { date: string; amount: number }[];
}

export function RevenueChart({ dailyRevenue }: Props) {
  const labels = dailyRevenue.map((d) =>
    new Date(d.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
  );
  const values = dailyRevenue.map((d) => d.amount);

  const data = {
    labels,
    datasets: [
      {
        label: "Receita",
        data: values,
        borderColor: "#00C896",
        backgroundColor: "rgba(0, 200, 150, 0.1)",
        tension: 0.3,
        fill: true,
        pointRadius: 2,
        pointHoverRadius: 5,
      },
    ],
  };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => formatCurrency(ctx.parsed.y ?? 0),
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { maxTicksLimit: 10, font: { size: 11 } },
      },
      y: {
        grid: { color: "rgba(0,0,0,0.05)" },
        ticks: {
          callback: (v) => formatCurrency(Number(v)),
          font: { size: 11 },
        },
      },
    },
  };

  return (
    <div className="h-72">
      <Line data={data} options={options} />
    </div>
  );
}
