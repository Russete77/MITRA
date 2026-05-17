"use client";

import { useState, useEffect, useMemo } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { adminApi } from "@/lib/admin-api";
import { Search, Plus, GripVertical, ArrowLeft, Dumbbell } from "lucide-react";
import toast from "react-hot-toast";
import type { Exercise, SelectedExercise } from "./types";

interface WorkoutCreateViewProps {
  onBack: () => void;
  onCreated: () => void;
}

export function WorkoutCreateView({ onBack, onCreated }: WorkoutCreateViewProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("musculação");
  const [difficulty, setDifficulty] = useState("beginner");
  const [exerciseLibrary, setExerciseLibrary] = useState<Exercise[]>([]);
  const [selectedExercises, setSelectedExercises] = useState<SelectedExercise[]>([]);
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const { data } = await adminApi<Exercise[]>("workouts/exercises");
      if (data) setExerciseLibrary(data);
    }
    load();
  }, []);

  const filteredLibrary = useMemo(
    () =>
      exerciseLibrary.filter(
        (e) =>
          e.name.toLowerCase().includes(exerciseSearch.toLowerCase()) ||
          e.muscle_group.toLowerCase().includes(exerciseSearch.toLowerCase())
      ),
    [exerciseLibrary, exerciseSearch]
  );

  function addExercise(exercise: Exercise) {
    if (selectedExercises.find((e) => e.exercise_id === exercise.id)) return;
    setSelectedExercises((prev) => [
      ...prev,
      { exercise_id: exercise.id, sets: 3, reps: "12", rest_seconds: 60 },
    ]);
  }

  function removeExercise(exerciseId: string) {
    setSelectedExercises((prev) => prev.filter((e) => e.exercise_id !== exerciseId));
  }

  function updateExercise(index: number, field: keyof SelectedExercise, value: string | number) {
    setSelectedExercises((prev) => prev.map((x, i) => (i === index ? { ...x, [field]: value } : x)));
  }

  async function handleCreate() {
    if (!name.trim()) {
      toast.error("Nome obrigatório");
      return;
    }
    if (selectedExercises.length === 0) {
      toast.error("Adicione pelo menos 1 exercício");
      return;
    }

    setSaving(true);
    const { error } = await adminApi("workouts", {
      method: "POST",
      body: {
        name,
        description,
        category,
        difficulty,
        exercises: selectedExercises.map((e, i) => ({ ...e, order: i + 1 })),
      },
    });
    setSaving(false);

    if (error) {
      toast.error(error);
    } else {
      toast.success("Template criado com sucesso");
      onCreated();
    }
  }

  return (
    <div>
      <PageHeader
        title="Novo Template de Treino"
        actions={
          <button onClick={onBack} className="btn-outline flex items-center gap-2">
            <ArrowLeft size={16} />
            Cancelar
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Info */}
        <div className="card">
          <h3 className="font-bold text-gray-900 mb-4">Informações</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
              <input
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Treino A — Peito e Tríceps"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
              <textarea
                className="input min-h-[80px]"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrição do treino..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
                <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="musculação">Musculação</option>
                  <option value="cardio">Cardio</option>
                  <option value="funcional">Funcional</option>
                  <option value="hiit">HIIT</option>
                  <option value="yoga">Yoga</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dificuldade</label>
                <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="beginner">Iniciante</option>
                  <option value="intermediate">Intermediário</option>
                  <option value="advanced">Avançado</option>
                </select>
              </div>
            </div>
          </div>

          {/* Selected Exercises */}
          <h3 className="font-bold text-gray-900 mt-6 mb-3">
            Exercícios Selecionados ({selectedExercises.length})
          </h3>
          {selectedExercises.length === 0 ? (
            <p className="text-gray-400 text-sm py-4 text-center">
              Selecione exercícios da biblioteca ao lado.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedExercises.map((se, idx) => {
                const ex = exerciseLibrary.find((e) => e.id === se.exercise_id);
                return (
                  <div key={se.exercise_id} className="flex items-center gap-3 p-2 rounded bg-gray-50">
                    <GripVertical size={14} className="text-gray-300" />
                    <span className="text-xs text-gray-400 w-4">{idx + 1}</span>
                    <span className="flex-1 text-sm font-medium truncate">{ex?.name ?? se.exercise_id}</span>
                    <input
                      type="number"
                      min={1}
                      className="input w-14 text-center text-sm py-1"
                      value={se.sets}
                      onChange={(e) => updateExercise(idx, "sets", parseInt(e.target.value) || 1)}
                      title="Séries"
                    />
                    <span className="text-gray-400">×</span>
                    <input
                      type="text"
                      className="input w-16 text-center text-sm py-1"
                      value={se.reps}
                      onChange={(e) => updateExercise(idx, "reps", e.target.value)}
                      title="Repetições"
                    />
                    <button
                      onClick={() => removeExercise(se.exercise_id)}
                      className="text-red-400 hover:text-red-600 text-xs"
                    >
                      Remover
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <button onClick={handleCreate} disabled={saving} className="btn-primary w-full mt-6">
            {saving ? "Salvando..." : "Criar Template"}
          </button>
        </div>

        {/* Exercise Library */}
        <div className="card">
          <h3 className="font-bold text-gray-900 mb-4">Biblioteca de Exercícios</h3>
          <div className="relative mb-4">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              className="input pl-10"
              placeholder="Buscar exercício ou grupo muscular..."
              value={exerciseSearch}
              onChange={(e) => setExerciseSearch(e.target.value)}
            />
          </div>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {filteredLibrary.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-6">
                {exerciseLibrary.length === 0 ? "Carregando exercícios..." : "Nenhum exercício encontrado."}
              </p>
            ) : (
              filteredLibrary.map((ex) => {
                const isSelected = selectedExercises.some((s) => s.exercise_id === ex.id);
                return (
                  <button
                    key={ex.id}
                    onClick={() => addExercise(ex)}
                    disabled={isSelected}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors ${
                      isSelected ? "bg-mitra-primary/5 opacity-50 cursor-not-allowed" : "hover:bg-gray-50"
                    }`}
                  >
                    {ex.gif_url ? (
                      <img src={ex.gif_url} alt={ex.name} className="w-10 h-10 rounded object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded bg-gray-100 flex items-center justify-center">
                        <Dumbbell size={16} className="text-gray-400" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{ex.name}</p>
                      <p className="text-xs text-gray-500">
                        {ex.muscle_group} • {ex.equipment}
                      </p>
                    </div>
                    {isSelected ? (
                      <span className="text-xs text-mitra-primary">Adicionado</span>
                    ) : (
                      <Plus size={16} className="text-gray-400" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
