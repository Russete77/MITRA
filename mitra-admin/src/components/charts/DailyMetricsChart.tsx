// ============================================================================
// MITRA Admin — Daily Metrics Line Chart (check-ins + unique users)
// ============================================================================
"use client";

import "./ChartSetup";
import { Line } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";

interface DailyMetric {
  date: string;
  checkins: number;
  unique_users: number;
  avg_duration: number;
}

interface Props {
  dailyMetrics: DailyMetric[];
}

export function DailyMetricsChart({ dailyMetrics }: Props) {
  const labels = dailyMetrics.map((d) =>
    new Date(d.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
  );

  const data = {
    labels,
    datasets: [
      {
        label: "Check-ins",
        data: dailyMetrics.map((d) => d.checkins),
        borderColor: "#00C896",
        backgroundColor: "rgba(0, 200, 150, 0.1)",
        tension: 0.3,
        fill: false,
        pointRadius: 2,
      },
      {
        label: "Usuários Únicos",
        data: dailyMetrics.map((d) => d.unique_users),
        borderColor: "#3B82F6",
        backgroundColor: "rgba(59, 130, 246, 0.1)",
        tension: 0.3,
        fill: false,
        pointRadius: 2,
      },
    ],
  };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: { usePointStyle: true, pointStyle: "circle", font: { size: 12 } },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { maxTicksLimit: 10, font: { size: 11 } },
      },
      y: {
        grid: { color: "rgba(0,0,0,0.05)" },
        ticks: { font: { size: 11 } },
        beginAtZero: true,
      },
    },
  };

  return (
    <div className="h-72">
      <Line data={data} options={options} />
    </div>
  );
}
