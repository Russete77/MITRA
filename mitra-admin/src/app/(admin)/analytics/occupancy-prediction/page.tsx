"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { adminApi } from "@/lib/admin-api";
import { RefreshCw } from "lucide-react";

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 5h to 22h

interface OccupancyPrediction {
  gym_id: string;
  gym_name: string;
  day_of_week: number;
  hour: number;
  avg_checkins: number;
  peak_checkins: number;
  p75_checkins: number;
  sample_days: number;
}

function HeatmapCell({ value, max }: { value: number; max: number }) {
  const intensity = max > 0 ? Math.min(value / max, 1) : 0;
  const bg = intensity === 0
    ? "bg-gray-50"
    : intensity < 0.25
    ? "bg-green-100"
    : intensity < 0.5
    ? "bg-yellow-100"
    : intensity < 0.75
    ? "bg-orange-200"
    : "bg-red-300";

  return (
    <td className={`text-center text-xs p-1 ${bg} rounded`} title={`Média: ${value}`}>
      {value > 0 ? value.toFixed(0) : ""}
    </td>
  );
}

export default function OccupancyPredictionPage() {
  const [predictions, setPredictions] = useState<OccupancyPrediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGym, setSelectedGym] = useState<string>("all");

  useEffect(() => {
    adminApi<OccupancyPrediction[]>("analytics/occupancy-predictions").then(({ data }) => {
      if (data) setPredictions(data);
      setLoading(false);
    });
  }, []);

  const gyms = [...new Set(predictions.map((p) => p.gym_name))];
  const filtered = selectedGym === "all" ? predictions : predictions.filter((p) => p.gym_name === selectedGym);

  // Build heatmap data: day x hour
  const heatmap: Record<string, Record<number, number>> = {};
  let maxVal = 0;
  for (const p of filtered) {
    const day = DAYS[p.day_of_week];
    if (!heatmap[day]) heatmap[day] = {};
    heatmap[day][p.hour] = (heatmap[day][p.hour] ?? 0) + p.avg_checkins;
    maxVal = Math.max(maxVal, heatmap[day][p.hour]);
  }

  if (loading) {
    return (
      <div>
        <PageHeader title="Previsão de Ocupação" />
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-100 rounded w-48" />
          <div className="h-64 bg-gray-100 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Previsão de Ocupação"
        description="Baseado nos últimos 90 dias de check-ins"
        actions={
          <select className="input w-auto" value={selectedGym} onChange={(e) => setSelectedGym(e.target.value)}>
            <option value="all">Todas as unidades</option>
            {gyms.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        }
      />

      {/* Heatmap */}
      <div className="card overflow-x-auto">
        <h3 className="font-bold text-gray-900 mb-4">Mapa de Calor — Média de Check-ins</h3>
        <table className="w-full">
          <thead>
            <tr>
              <th className="text-left text-xs text-gray-500 pb-2">Hora</th>
              {DAYS.map((d) => (
                <th key={d} className="text-center text-xs text-gray-500 pb-2 px-1">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HOURS.map((hour) => (
              <tr key={hour}>
                <td className="text-xs text-gray-500 pr-2 font-mono">{String(hour).padStart(2, "0")}:00</td>
                {DAYS.map((day) => (
                  <HeatmapCell key={day} value={heatmap[day]?.[hour] ?? 0} max={maxVal} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex items-center gap-2 mt-4 text-xs text-gray-500">
          <span>Baixo</span>
          <div className="flex gap-1">
            <div className="w-4 h-4 bg-gray-50 rounded" />
            <div className="w-4 h-4 bg-green-100 rounded" />
            <div className="w-4 h-4 bg-yellow-100 rounded" />
            <div className="w-4 h-4 bg-orange-200 rounded" />
            <div className="w-4 h-4 bg-red-300 rounded" />
          </div>
          <span>Alto</span>
        </div>
      </div>

      {/* Peak Times Summary */}
      <div className="card mt-6">
        <h3 className="font-bold text-gray-900 mb-4">Horários de Pico</h3>
        <div className="grid grid-cols-7 gap-2">
          {DAYS.map((day, dayIdx) => {
            const dayPredictions = filtered
              .filter((p) => p.day_of_week === dayIdx)
              .sort((a, b) => b.avg_checkins - a.avg_checkins);
            const peak = dayPredictions[0];
            return (
              <div key={day} className="text-center p-2 rounded-lg bg-gray-50">
                <p className="font-bold text-sm">{day}</p>
                {peak ? (
                  <>
                    <p className="text-lg font-bold text-mitra-primary">{String(peak.hour).padStart(2, "0")}h</p>
                    <p className="text-xs text-gray-500">~{peak.avg_checkins.toFixed(0)} pessoas</p>
                  </>
                ) : (
                  <p className="text-xs text-gray-400">Sem dados</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
