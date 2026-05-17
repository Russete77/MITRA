// ============================================================================
// MITRA Admin — Occupancy Card (por unidade)
// ============================================================================
import { cn } from "@/lib/utils";
import type { Gym } from "@/types";
import { MapPin, Wifi, WifiOff } from "lucide-react";

interface OccupancyCardProps {
  gym: Gym;
}

export function OccupancyCard({ gym }: OccupancyCardProps) {
  const level =
    gym.occupancy_pct < 50 ? "low" : gym.occupancy_pct < 80 ? "medium" : "high";

  const barColor = {
    low: "bg-emerald-500",
    medium: "bg-amber-500",
    high: "bg-red-500",
  }[level];

  const statusColor = gym.controlid_status === "online" ? "text-emerald-500" : "text-red-500";

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <MapPin size={16} className="text-gray-400" />
          <span className="font-semibold text-gray-900">{gym.name}</span>
        </div>
        <div className="flex items-center gap-1">
          {gym.controlid_status === "online" ? (
            <Wifi size={14} className={statusColor} />
          ) : (
            <WifiOff size={14} className={statusColor} />
          )}
          <span className={cn("text-xs font-medium", statusColor)}>
            {gym.controlid_status}
          </span>
        </div>
      </div>

      <div className="flex items-end justify-between mb-2">
        <span className="text-3xl font-bold text-gray-900">
          {gym.current_occupancy}
        </span>
        <span className="text-sm text-gray-500">
          / {gym.capacity} ({gym.occupancy_pct}%)
        </span>
      </div>

      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-500", barColor)}
          style={{ width: `${Math.min(gym.occupancy_pct, 100)}%` }}
        />
      </div>
    </div>
  );
}
