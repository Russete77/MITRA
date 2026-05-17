// ============================================================================
// MITRA Admin — Check-ins by Hour Bar Chart
// ============================================================================
"use client";

import "./ChartSetup";
import { Bar } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";

interface Props {
  byHour: { hour: number; count: number }[];
}

export function CheckinsByHourChart({ byHour }: Props) {
  const labels = byHour.map((d) => `${String(d.hour).padStart(2, "0")}h`);
  const values = byHour.map((d) => d.count);

  const data = {
    labels,
    datasets: [
      {
        label: "Check-ins",
        data: values,
        backgroundColor: "rgba(0, 200, 150, 0.7)",
        borderRadius: 4,
        barThickness: 20,
      },
    ],
  };

  const options: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 } },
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
      <Bar data={data} options={options} />
    </div>
  );
}
