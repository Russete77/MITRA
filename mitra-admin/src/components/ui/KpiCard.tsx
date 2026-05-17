// ============================================================================
// MITRA Admin — KPI Card Component
// ============================================================================
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, type LucideIcon } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: { value: number; label: string };
  variant?: "default" | "primary" | "success" | "warning" | "error";
}

const VARIANT_STYLES = {
  default: "text-gray-900",
  primary: "text-mitra-primary",
  success: "text-emerald-600",
  warning: "text-amber-600",
  error: "text-red-600",
};

export function KpiCard({
  title,
  value,
  icon: Icon,
  trend,
  variant = "default",
}: KpiCardProps) {
  return (
    <div className="kpi-card">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-500">{title}</span>
        <div className="rounded-lg bg-gray-50 p-2">
          <Icon size={18} className="text-gray-400" />
        </div>
      </div>
      <p className={cn("text-2xl font-bold", VARIANT_STYLES[variant])}>
        {value}
      </p>
      {trend && (
        <div className="flex items-center gap-1 text-xs">
          {trend.value >= 0 ? (
            <TrendingUp size={14} className="text-emerald-500" />
          ) : (
            <TrendingDown size={14} className="text-red-500" />
          )}
          <span
            className={cn(
              "font-medium",
              trend.value >= 0 ? "text-emerald-600" : "text-red-600"
            )}
          >
            {trend.value >= 0 ? "+" : ""}
            {trend.value}%
          </span>
          <span className="text-gray-400">{trend.label}</span>
        </div>
      )}
    </div>
  );
}
