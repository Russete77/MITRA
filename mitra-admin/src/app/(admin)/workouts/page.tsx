// ============================================================================
// MITRA Admin — Workouts Page (Templates + Exercise Library)
// ============================================================================
// Refactored: Detail and Create views extracted into sub-components.
// ============================================================================
"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable } from "@/components/ui/DataTable";
import { adminApi } from "@/lib/admin-api";
import { Plus, Search, Users, RefreshCw } from "lucide-react";
import { WorkoutDetailView } from "./components/WorkoutDetailView";
import { WorkoutCreateView } from "./components/WorkoutCreateView";
import type { WorkoutTemplate, TemplateDetail } from "./components/types";
import { DIFFICULTY_BADGE, DIFFICULTY_LABEL } from "./components/types";

type View = "list" | "detail" | "create";

export default function WorkoutsPage() {
  const [view, setView] = useState<View>("list");
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateDetail | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  async function fetchTemplates() {
    setLoading(true);
    const params: Record<string, string> = {};
    if (search) params.search = search;
    const { data } = await adminApi<WorkoutTemplate[]>("workouts", { params });
    if (data) setTemplates(data);
    setLoading(false);
  }

  async function fetchTemplateDetail(id: string) {
    const { data } = await adminApi<TemplateDetail>(`workouts/${id}`);
    if (data) {
      setSelectedTemplate(data);
      setView("detail");
    }
  }

  useEffect(() => {
    fetchTemplates();
  }, []);

  // ── Detail View ───────────────────────────────────────────────
  if (view === "detail" && selectedTemplate) {
    return (
      <WorkoutDetailView
        template={selectedTemplate}
        onBack={() => {
          setView("list");
          setSelectedTemplate(null);
        }}
      />
    );
  }

  // ── Create View ───────────────────────────────────────────────
  if (view === "create") {
    return (
      <WorkoutCreateView
        onBack={() => setView("list")}
        onCreated={() => {
          setView("list");
          fetchTemplates();
        }}
      />
    );
  }

  // ── List View ─────────────────────────────────────────────────
  const columns = [
    {
      key: "name" as const,
      label: "Nome",
      render: (t: WorkoutTemplate) => (
        <div>
          <p className="font-medium text-gray-900">{t.name}</p>
          <p className="text-xs text-gray-500">{t.category}</p>
        </div>
      ),
    },
    {
      key: "difficulty" as const,
      label: "Dificuldade",
      render: (t: WorkoutTemplate) => (
        <span className={DIFFICULTY_BADGE[t.difficulty]}>{DIFFICULTY_LABEL[t.difficulty]}</span>
      ),
    },
    { key: "exercises_count" as const, label: "Exercícios" },
    {
      key: "assigned_count" as const,
      label: "Alunos",
      render: (t: WorkoutTemplate) => (
        <div className="flex items-center gap-1">
          <Users size={14} className="text-gray-400" />
          <span>{t.assigned_count}</span>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Treinos"
        description="Templates de treino e biblioteca de exercícios"
        actions={
          <div className="flex items-center gap-3">
            <button onClick={fetchTemplates} className="btn-outline flex items-center gap-2">
              <RefreshCw size={16} />
              Atualizar
            </button>
            <button onClick={() => setView("create")} className="btn-primary flex items-center gap-2">
              <Plus size={16} />
              Novo Template
            </button>
          </div>
        }
      />

      <div className="mb-6">
        <div className="relative max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            className="input pl-10"
            placeholder="Buscar template..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchTemplates()}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={templates}
        keyField="id"
        loading={loading}
        onRowClick={(t) => fetchTemplateDetail(t.id)}
        emptyMessage="Nenhum template de treino encontrado."
      />
    </div>
  );
}
