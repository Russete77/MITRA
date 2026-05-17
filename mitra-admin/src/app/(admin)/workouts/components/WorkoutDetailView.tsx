"use client";

import { PageHeader } from "@/components/layout/PageHeader";
import { Dumbbell, ArrowLeft } from "lucide-react";
import { TemplateDetail, DIFFICULTY_BADGE, DIFFICULTY_LABEL } from "./types";

interface WorkoutDetailViewProps {
  template: TemplateDetail;
  onBack: () => void;
}

export function WorkoutDetailView({ template, onBack }: WorkoutDetailViewProps) {
  return (
    <div>
      <PageHeader
        title={template.name}
        description={template.description}
        actions={
          <button onClick={onBack} className="btn-outline flex items-center gap-2">
            <ArrowLeft size={16} />
            Voltar
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="card text-center">
          <p className="text-sm text-gray-500 mb-1">Dificuldade</p>
          <span className={DIFFICULTY_BADGE[template.difficulty]}>
            {DIFFICULTY_LABEL[template.difficulty]}
          </span>
        </div>
        <div className="card text-center">
          <p className="text-sm text-gray-500 mb-1">Exercícios</p>
          <p className="text-2xl font-bold">{template.exercises_count}</p>
        </div>
        <div className="card text-center">
          <p className="text-sm text-gray-500 mb-1">Alunos Atribuídos</p>
          <p className="text-2xl font-bold">{template.assigned_count}</p>
        </div>
      </div>

      <div className="card">
        <h3 className="font-bold text-gray-900 mb-4">Exercícios</h3>
        <div className="space-y-3">
          {template.exercises
            .sort((a, b) => a.order - b.order)
            .map((item, idx) => (
              <div key={item.id} className="flex items-center gap-4 p-3 rounded-lg bg-gray-50">
                <span className="text-sm text-gray-400 w-6 text-center font-mono">{idx + 1}</span>
                {item.exercise.gif_url ? (
                  <img
                    src={item.exercise.gif_url}
                    alt={item.exercise.name}
                    className="w-12 h-12 rounded-lg object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-gray-200 flex items-center justify-center">
                    <Dumbbell size={20} className="text-gray-400" />
                  </div>
                )}
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{item.exercise.name}</p>
                  <p className="text-xs text-gray-500">
                    {item.exercise.muscle_group} • {item.exercise.equipment}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold">
                    {item.sets}×{item.reps}
                  </p>
                  <p className="text-xs text-gray-500">{item.rest_seconds}s descanso</p>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
