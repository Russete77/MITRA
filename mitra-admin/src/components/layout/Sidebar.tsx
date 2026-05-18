// ============================================================================
// MITRA Admin — Sidebar Navigation
// ============================================================================
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  DollarSign,
  BarChart3,
  AlertTriangle,
  Cpu,
  Dumbbell,
  ClipboardList,
  Brain,
  Bell,
  LogOut,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/members", label: "Membros", icon: Users },
  { href: "/financial", label: "Financeiro", icon: DollarSign },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/churn", label: "Retenção", icon: AlertTriangle },
  { href: "/devices", label: "Dispositivos", icon: Cpu },
  { href: "/workouts", label: "Templates", icon: Dumbbell },
  { href: "/training-plans", label: "Planos de Treino", icon: ClipboardList },
  { href: "/messages", label: "Mensagens", icon: MessageSquare },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, role, signOut } = useAuth();

  const ROLE_LABELS: Record<string, string> = {
    receptionist: "Recepcionista",
    manager: "Gerente",
    owner: "Proprietário",
    admin: "Administrador",
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-mitra-dark text-white">
      {/* Logo */}
      <div className="flex h-16 items-center px-6 border-b border-white/10">
        <span className="text-xl font-extrabold tracking-widest text-mitra-primary">
          MITRA
        </span>
        <span className="ml-2 text-xs text-white/50 font-medium">ADMIN</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-mitra-primary/15 text-mitra-primary"
                      : "text-white/70 hover:text-white hover:bg-white/5"
                  )}
                >
                  <item.icon size={18} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* User */}
      <div className="border-t border-white/10 p-4">
        <div className="mb-3">
          <p className="text-sm font-medium text-white/90 truncate">
            {user?.email}
          </p>
          <p className="text-xs text-white/40">
            {role ? ROLE_LABELS[role] ?? role : "..."}
          </p>
        </div>
        <button
          onClick={signOut}
          className="flex items-center gap-2 text-sm text-white/50 hover:text-red-400 transition-colors"
        >
          <LogOut size={16} />
          Sair
        </button>
      </div>
    </aside>
  );
}
