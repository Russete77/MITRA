"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Plus,
  Search,
  ArrowLeft,
  Save,
  Send,
  Archive,
  Users,
  Calendar,
  Dumbbell,
  Clock,
  ChevronRight,
  Trash2,
  GripVertical,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { adminApi } from "@/lib/admin-api";
import {
  PeriodizationType,
  WorkoutPlanStatus,
  DayLabel,
  ExerciseTechnique,
  Exercise,
  WorkoutDay,
  Student,
  TrainingPlan,
  PERIODIZATION_LABELS,
  PERIODIZATION_DAYS,
  STATUS_COLORS,
  STATUS_LABELS,
  EXERCISE_TECHNIQUE_LABELS,
  GOAL_OPTIONS,
} from "./components/types";

// ============================================================================
// LIST VIEW COMPONENT
// ============================================================================
function TrainingPlansListView({
  onCreateNew,
  onSelectPlan,
}: {
  onCreateNew: () => void;
  onSelectPlan: (plan: TrainingPlan) => void;
}) {
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<WorkoutPlanStatus | "all">(
    "all"
  );
  const [studentFilter, setStudentFilter] = useState("");
  const [students, setStudents] = useState<Student[]>([]);

  useEffect(() => {
    fetchPlans();
    fetchStudents();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const response = await adminApi.get<typeof plans>("training-plans");
      setPlans(response || []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao carregar planos"
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const response = await adminApi.get<typeof students>("students");
      setStudents(response || []);
    } catch (err) {
      console.error("Erro ao carregar estudantes:", err);
    }
  };

  const filteredPlans = useMemo(() => {
    return plans.filter((plan) => {
      const matchesSearch =
        plan.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        plan.student?.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus =
        statusFilter === "all" || plan.status === statusFilter;
      const matchesStudent =
        !studentFilter || plan.student_id === studentFilter;
      return matchesSearch && matchesStatus && matchesStudent;
    });
  }, [plans, searchTerm, statusFilter, studentFilter]);

  const handleDeletePlan = async (id: string) => {
    if (!window.confirm("Tem certeza que deseja deletar este plano?")) return;
    try {
      await adminApi.delete(`/training-plans/${id}`);
      setPlans(plans.filter((p) => p.id !== id));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao deletar plano de treino"
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planos de Treino"
        actions={
          <button
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={18} />
            Novo Plano
          </button>
        }
      />

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3 top-3 text-gray-400"
          />
          <input
            type="text"
            placeholder="Buscar plano..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as WorkoutPlanStatus | "all")
          }
          className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">Todos os Status</option>
          <option value="draft">Rascunho</option>
          <option value="active">Ativo</option>
          <option value="completed">Completo</option>
          <option value="archived">Arquivado</option>
        </select>

        <select
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todos os Alunos</option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {student.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="text-gray-600 mt-2">Carregando planos...</p>
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      ) : (
        <div className="overflow-x-auto bg-white rounded-lg border border-gray-200">
          <table className="min-w-full">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Título
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Aluno
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Periodização
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Semana / Ciclo
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Data Criação
                </th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredPlans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <p className="text-gray-500">
                      Nenhum plano encontrado. Crie um novo para começar.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPlans.map((plan) => (
                  <tr
                    key={plan.id}
                    className="border-b border-gray-200 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => onSelectPlan(plan)}
                  >
                    <td className="px-6 py-4">
                      <p className="font-medium text-gray-900">{plan.title}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {plan.student?.avatar && (
                          <img
                            src={plan.student.avatar}
                            alt={plan.student.name}
                            className="w-8 h-8 rounded-full"
                          />
                        )}
                        <span className="text-sm text-gray-700">
                          {plan.student?.name || "N/A"}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-block px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-medium">
                        {PERIODIZATION_LABELS[plan.periodization]}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {plan.current_week} / {plan.cycle_weeks}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[plan.status]}`}
                      >
                        {STATUS_LABELS[plan.status]}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {new Date(plan.created_at).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePlan(plan.id);
                        }}
                        className="text-red-600 hover:text-red-800 transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// CREATE/EDIT VIEW - STEP 1: BASIC INFO
// ============================================================================
function CreateStep1({
  formData,
  setFormData,
  students,
  onNext,
  onCancel,
}: {
  formData: Partial<TrainingPlan>;
  setFormData: (data: Partial<TrainingPlan>) => void;
  students: Student[];
  onNext: () => void;
  onCancel: () => void;
}) {
  const periodizationType = (
    formData.periodization || "single"
  ) as PeriodizationType;

  const handlePeriodizationChange = (value: PeriodizationType) => {
    setFormData({
      ...formData,
      periodization: value,
      days: Array.from({ length: PERIODIZATION_DAYS[value] }, (_, i) => ({
        label: ["A", "B", "C", "D"][i] as DayLabel,
        focus: "",
        warmup: "",
        cooldown: "",
        exercises: [],
      })),
    });
  };

  const isValid =
    formData.student_id && formData.title && formData.goal && formData.cycle_weeks;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Informações Básicas</h2>
        <p className="text-gray-600 mt-1">
          Começamos com os detalhes fundamentais do plano de treino.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white p-6 rounded-lg border border-gray-200">
        {/* Student Dropdown */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Aluno *
          </label>
          <select
            value={formData.student_id || ""}
            onChange={(e) =>
              setFormData({ ...formData, student_id: e.target.value })
            }
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Selecionar aluno</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.name}
              </option>
            ))}
          </select>
        </div>

        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Título do Plano *
          </label>
          <input
            type="text"
            value={formData.title || ""}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            placeholder="Ex: Programa Hipertrofia Q1"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Goal */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Objetivo *
          </label>
          <select
            value={formData.goal || ""}
            onChange={(e) => setFormData({ ...formData, goal: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Selecionar objetivo</option>
            {GOAL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Cycle Weeks */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Semanas do Ciclo *
          </label>
          <input
            type="number"
            min="1"
            max="52"
            value={formData.cycle_weeks || ""}
            onChange={(e) =>
              setFormData({
                ...formData,
                cycle_weeks: parseInt(e.target.value) || 0,
              })
            }
            placeholder="Ex: 4"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Periodization Type */}
      <div className="bg-white p-6 rounded-lg border border-gray-200">
        <label className="block text-sm font-medium text-gray-700 mb-4">
          Tipo de Periodização *
        </label>
        <div className="space-y-3">
          {Object.entries(PERIODIZATION_LABELS).map(([key, label]) => (
            <label key={key} className="flex items-center">
              <input
                type="radio"
                name="periodization"
                value={key}
                checked={periodizationType === key}
                onChange={(e) =>
                  handlePeriodizationChange(e.target.value as PeriodizationType)
                }
                className="w-4 h-4 text-blue-600"
              />
              <span className="ml-3 text-gray-700">{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-4 justify-end">
        <button
          onClick={onCancel}
          className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Cancelar
        </button>
        <button
          onClick={onNext}
          disabled={!isValid}
          className="inline-flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Próximo
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// CREATE/EDIT VIEW - STEP 2: DAY EDITOR
// ============================================================================
function ExerciseLibraryModal({
  isOpen,
  onClose,
  onSelectExercise,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelectExercise: (exercise: Exercise) => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [exercises, setExercises] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchExercises();
    }
  }, [isOpen]);

  const fetchExercises = async () => {
    try {
      setLoading(true);
      // Backend: GET /workouts/exercises (não existe rota /exercises)
      const response = await adminApi.get<typeof exercises>(
        "workouts/exercises"
      );
      setExercises(response || []);
    } catch (err) {
      console.error("Erro ao carregar exercícios:", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredExercises = exercises.filter((exercise) =>
    exercise.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
          <h3 className="text-lg font-bold">Selecionar Exercício</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-3 text-gray-400"
            />
            <input
              type="text"
              placeholder="Buscar exercício..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {loading ? (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : filteredExercises.length === 0 ? (
            <p className="text-center text-gray-500 py-8">
              Nenhum exercício encontrado.
            </p>
          ) : (
            <div className="space-y-2">
              {filteredExercises.map((exercise) => (
                <button
                  key={exercise.id}
                  onClick={() => {
                    onSelectExercise({
                      id: exercise.id,
                      name: exercise.name,
                      sets: 3,
                      reps: 10,
                      load_kg: 20,
                      rest_seconds: 60,
                      tempo: "2-0-2-0",
                      technique: "normal",
                    });
                    onClose();
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-blue-50 rounded-lg border border-gray-200 transition-colors"
                >
                  <p className="font-medium text-gray-900">{exercise.name}</p>
                  <p className="text-sm text-gray-500">
                    {exercise.muscle_group || "Grupo muscular"}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CreateStep2({
  formData,
  setFormData,
  onBack,
  onNext,
  onCancel,
}: {
  formData: Partial<TrainingPlan>;
  setFormData: (data: Partial<TrainingPlan>) => void;
  onBack: () => void;
  onNext: () => void;
  onCancel: () => void;
}) {
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [draggedExerciseIndex, setDraggedExerciseIndex] = useState<
    number | null
  >(null);

  const days = formData.days || [];
  const currentDay = days[selectedDayIndex];

  const updateDay = (updates: Partial<WorkoutDay>) => {
    const newDays = [...days];
    newDays[selectedDayIndex] = {
      ...newDays[selectedDayIndex],
      ...updates,
    };
    setFormData({ ...formData, days: newDays });
  };

  const addExercise = (exercise: Exercise) => {
    updateDay({
      exercises: [...(currentDay?.exercises || []), exercise],
    });
  };

  const removeExercise = (index: number) => {
    updateDay({
      exercises: currentDay.exercises.filter((_, i) => i !== index),
    });
  };

  const updateExercise = (index: number, updates: Partial<Exercise>) => {
    const newExercises = [...currentDay.exercises];
    newExercises[index] = { ...newExercises[index], ...updates };
    updateDay({ exercises: newExercises });
  };

  const handleDragStart = (index: number) => {
    setDraggedExerciseIndex(index);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (dropIndex: number) => {
    if (draggedExerciseIndex === null || draggedExerciseIndex === dropIndex)
      return;

    const newExercises = [...currentDay.exercises];
    const [draggedExercise] = newExercises.splice(draggedExerciseIndex, 1);
    newExercises.splice(dropIndex, 0, draggedExercise);

    updateDay({ exercises: newExercises });
    setDraggedExerciseIndex(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Editor de Dias</h2>
        <p className="text-gray-600 mt-1">
          Configure os exercícios para cada dia da semana.
        </p>
      </div>

      {/* Day Tabs */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="flex border-b border-gray-200">
          {days.map((day, index) => (
            <button
              key={day.label}
              onClick={() => setSelectedDayIndex(index)}
              className={`flex-1 px-4 py-3 font-medium transition-colors ${
                index === selectedDayIndex
                  ? "bg-blue-50 text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              Dia {day.label}
            </button>
          ))}
        </div>

        {/* Day Content */}
        {currentDay && (
          <div className="p-6 space-y-6">
            {/* Focus */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Foco do Dia
              </label>
              <input
                type="text"
                value={currentDay.focus}
                onChange={(e) => updateDay({ focus: e.target.value })}
                placeholder="Ex: Peito e Costas"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Warmup */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Aquecimento
              </label>
              <textarea
                value={currentDay.warmup}
                onChange={(e) => updateDay({ warmup: e.target.value })}
                placeholder="Ex: 5 min esteira + alongamento dinâmico"
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Exercises List */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Exercícios</h3>
                <button
                  onClick={() => setShowExerciseModal(true)}
                  className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  <Plus size={16} />
                  Adicionar
                </button>
              </div>

              {currentDay.exercises.length === 0 ? (
                <p className="text-gray-500 text-sm">
                  Nenhum exercício adicionado. Clique em "Adicionar" para começar.
                </p>
              ) : (
                <div className="space-y-3">
                  {currentDay.exercises.map((exercise, index) => (
                    <div
                      key={index}
                      draggable
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={handleDragOver}
                      onDrop={() => handleDrop(index)}
                      className="p-4 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex gap-4 items-start">
                        <GripVertical
                          size={18}
                          className="text-gray-400 mt-1 flex-shrink-0"
                        />
                        <div className="flex-grow space-y-3">
                          <div>
                            <p className="font-medium text-gray-900">
                              {exercise.name}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {/* Sets */}
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Séries
                              </label>
                              <input
                                type="number"
                                min="1"
                                value={exercise.sets}
                                onChange={(e) =>
                                  updateExercise(index, {
                                    sets: parseInt(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                              />
                            </div>

                            {/* Reps */}
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Reps
                              </label>
                              <input
                                type="number"
                                min="1"
                                value={exercise.reps}
                                onChange={(e) =>
                                  updateExercise(index, {
                                    reps: parseInt(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                              />
                            </div>

                            {/* Load KG */}
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Carga (kg)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={exercise.load_kg}
                                onChange={(e) =>
                                  updateExercise(index, {
                                    load_kg: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                              />
                            </div>

                            {/* Rest Seconds */}
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Descanso (s)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="5"
                                value={exercise.rest_seconds}
                                onChange={(e) =>
                                  updateExercise(index, {
                                    rest_seconds: parseInt(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {/* Tempo */}
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Tempo (excêntrico-pausa-concêntrico-pausa)
                              </label>
                              <input
                                type="text"
                                value={exercise.tempo}
                                onChange={(e) =>
                                  updateExercise(index, { tempo: e.target.value })
                                }
                                placeholder="2-0-2-0"
                                className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                              />
                            </div>

                            {/* Technique */}
                            <div className="md:col-span-2">
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Técnica
                              </label>
                              <select
                                value={exercise.technique}
                                onChange={(e) =>
                                  updateExercise(index, {
                                    technique: e.target.value as ExerciseTechnique,
                                  })
                                }
                                className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                              >
                                {Object.entries(EXERCISE_TECHNIQUE_LABELS).map(
                                  ([key, label]) => (
                                    <option key={key} value={key}>
                                      {label}
                                    </option>
                                  )
                                )}
                              </select>
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => removeExercise(index)}
                          className="text-red-600 hover:text-red-800 transition-colors flex-shrink-0"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cooldown */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Volta à Calma
              </label>
              <textarea
                value={currentDay.cooldown}
                onChange={(e) => updateDay({ cooldown: e.target.value })}
                placeholder="Ex: 5 min caminhada + alongamento estático"
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-4 justify-end">
        <button
          onClick={onCancel}
          className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Cancelar
        </button>
        <button
          onClick={onBack}
          className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Voltar
        </button>
        <button
          onClick={onNext}
          className="inline-flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Próximo
          <ChevronRight size={18} />
        </button>
      </div>

      <ExerciseLibraryModal
        isOpen={showExerciseModal}
        onClose={() => setShowExerciseModal(false)}
        onSelectExercise={addExercise}
      />
    </div>
  );
}

// ============================================================================
// CREATE/EDIT VIEW - STEP 3: REVIEW & SAVE
// ============================================================================
function CreateStep3({
  formData,
  onBack,
  onSave,
  onCancel,
  saving,
}: {
  formData: Partial<TrainingPlan>;
  onBack: () => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const goal =
    GOAL_OPTIONS.find((g) => g.value === formData.goal)?.label || formData.goal;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">
          Revisar e Salvar Plano
        </h2>
        <p className="text-gray-600 mt-1">
          Confira todos os detalhes antes de salvar o plano de treino.
        </p>
      </div>

      {/* Summary */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-6">
        {/* Basic Info */}
        <div>
          <h3 className="font-semibold text-gray-900 mb-4">Informações Gerais</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Título</p>
              <p className="font-medium text-gray-900">{formData.title}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Aluno</p>
              <p className="font-medium text-gray-900">
                {formData.student?.name}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Objetivo</p>
              <p className="font-medium text-gray-900">{goal}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Periodização</p>
              <p className="font-medium text-gray-900">
                {PERIODIZATION_LABELS[formData.periodization || "single"]}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Semanas do Ciclo</p>
              <p className="font-medium text-gray-900">{formData.cycle_weeks}</p>
            </div>
          </div>
        </div>

        <hr className="border-gray-200" />

        {/* Days Summary */}
        <div>
          <h3 className="font-semibold text-gray-900 mb-4">Plano de Treino</h3>
          <div className="space-y-4">
            {formData.days?.map((day) => (
              <div key={day.label} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="font-bold text-blue-600">{day.label}</span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{day.focus}</p>
                    <p className="text-sm text-gray-600">
                      {day.exercises.length} exercício
                      {day.exercises.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                </div>

                {day.exercises.length > 0 && (
                  <div className="space-y-2 mt-3 pl-12">
                    {day.exercises.map((exercise, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Dumbbell size={14} className="text-gray-400" />
                        <span className="text-sm text-gray-700">
                          {exercise.name} - {exercise.sets}x{exercise.reps} @
                          {exercise.load_kg}kg
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-4 justify-end">
        <button
          onClick={onCancel}
          disabled={saving}
          className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          onClick={onBack}
          disabled={saving}
          className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          Voltar
        </button>
        <button
          onClick={onSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Salvando...
            </>
          ) : (
            <>
              <Save size={18} />
              Salvar Plano
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// DETAIL VIEW
// ============================================================================
function TrainingPlanDetailView({
  plan,
  onBack,
  onEdit,
  onPublish,
  onArchive,
}: {
  plan: TrainingPlan;
  onBack: () => void;
  onEdit: () => void;
  onPublish: () => void;
  onArchive: () => void;
}) {
  const goal =
    GOAL_OPTIONS.find((g) => g.value === plan.goal)?.label || plan.goal;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft size={24} className="text-gray-600" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{plan.title}</h1>
            <div className="flex items-center gap-4 mt-2">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-gray-500" />
                <span className="text-gray-600">{plan.student?.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-gray-500" />
                <span className="text-gray-600">Semana {plan.current_week}/{plan.cycle_weeks}</span>
              </div>
            </div>
          </div>
        </div>
        <span
          className={`inline-block px-4 py-2 rounded-full text-sm font-medium ${STATUS_COLORS[plan.status]}`}
        >
          {STATUS_LABELS[plan.status]}
        </span>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <p className="text-xs font-medium text-gray-600 uppercase">Objetivo</p>
          <p className="text-lg font-semibold text-gray-900 mt-1">{goal}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <p className="text-xs font-medium text-gray-600 uppercase">Periodização</p>
          <p className="text-lg font-semibold text-gray-900 mt-1">
            {PERIODIZATION_LABELS[plan.periodization]}
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <p className="text-xs font-medium text-gray-600 uppercase">
            Ciclo
          </p>
          <p className="text-lg font-semibold text-gray-900 mt-1">
            {plan.cycle_weeks} semanas
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <p className="text-xs font-medium text-gray-600 uppercase">
            Instrutor
          </p>
          <p className="text-lg font-semibold text-gray-900 mt-1">
            {plan.instructor_name || "N/A"}
          </p>
        </div>
      </div>

      {/* Days */}
      <div className="space-y-4">
        {plan.days.map((day) => (
          <div key={day.label} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-50 to-blue-100 border-b border-gray-200 px-6 py-4 flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center">
                <span className="text-xl font-bold text-white">{day.label}</span>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{day.focus}</h3>
                <p className="text-sm text-gray-600">
                  {day.exercises.length} exercício
                  {day.exercises.length !== 1 ? "s" : ""}
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {day.warmup && (
                <div>
                  <p className="text-xs font-medium text-gray-600 uppercase mb-1">
                    Aquecimento
                  </p>
                  <p className="text-gray-900">{day.warmup}</p>
                </div>
              )}

              {day.exercises.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-gray-600 uppercase mb-3">
                    Exercícios
                  </p>
                  <div className="space-y-3">
                    {day.exercises.map((exercise, idx) => (
                      <div
                        key={idx}
                        className="bg-gray-50 rounded-lg p-4 border border-gray-200"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-semibold text-gray-900">
                              {exercise.name}
                            </h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {exercise.sets}x{exercise.reps} @ {exercise.load_kg}
                              kg
                            </p>
                          </div>
                          <span className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded">
                            {EXERCISE_TECHNIQUE_LABELS[exercise.technique]}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-4 mt-3 text-sm">
                          <div>
                            <p className="text-gray-600">Tempo</p>
                            <p className="font-medium text-gray-900">
                              {exercise.tempo}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-600">Descanso</p>
                            <p className="font-medium text-gray-900">
                              {exercise.rest_seconds}s
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {day.cooldown && (
                <div>
                  <p className="text-xs font-medium text-gray-600 uppercase mb-1">
                    Volta à Calma
                  </p>
                  <p className="text-gray-900">{day.cooldown}</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex gap-4 justify-end pt-4 border-t border-gray-200">
        <button
          onClick={onBack}
          className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Voltar
        </button>
        {plan.status === "draft" && (
          <button
            onClick={onPublish}
            className="inline-flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Send size={18} />
            Publicar
          </button>
        )}
        {plan.status !== "archived" && (
          <button
            onClick={onArchive}
            className="inline-flex items-center gap-2 px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
          >
            <Archive size={18} />
            Arquivar
          </button>
        )}
        <button
          onClick={onEdit}
          className="inline-flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Editar
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================
export default function TrainingPlansPage() {
  const [view, setView] = useState<"list" | "create" | "detail">("list");
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedPlan, setSelectedPlan] = useState<TrainingPlan | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<TrainingPlan>>({
    periodization: "single",
    current_week: 1,
    days: [
      {
        label: "A",
        focus: "",
        warmup: "",
        cooldown: "",
        exercises: [],
      },
    ],
  });

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const response = await adminApi.get<typeof students>("students");
      setStudents(response || []);
    } catch (err) {
      console.error("Erro ao carregar estudantes:", err);
    }
  };

  const handleCreateNew = () => {
    setFormData({
      periodization: "single",
      current_week: 1,
      status: "draft",
      days: [
        {
          label: "A",
          focus: "",
          warmup: "",
          cooldown: "",
          exercises: [],
        },
      ],
    });
    setCurrentStep(1);
    setView("create");
  };

  const handleSelectPlan = (plan: TrainingPlan) => {
    setSelectedPlan(plan);
    setView("detail");
  };

  const handleSavePlan = async () => {
    try {
      setSaving(true);
      setError(null);

      const payload = {
        student_id: formData.student_id,
        title: formData.title,
        goal: formData.goal,
        periodization: formData.periodization,
        cycle_weeks: formData.cycle_weeks,
        current_week: formData.current_week || 1,
        status: formData.status || "draft",
        days: formData.days,
      };

      await adminApi.post("/training-plans", payload);

      setView("list");
      setCurrentStep(1);
      setFormData({
        periodization: "single",
        current_week: 1,
        days: [
          {
            label: "A",
            focus: "",
            warmup: "",
            cooldown: "",
            exercises: [],
          },
        ],
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar plano de treino"
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePublishPlan = async () => {
    if (!selectedPlan) return;
    try {
      await adminApi.patch(`/training-plans/${selectedPlan.id}`, {
        status: "active",
      });
      setSelectedPlan({ ...selectedPlan, status: "active" });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao publicar plano de treino"
      );
    }
  };

  const handleArchivePlan = async () => {
    if (!selectedPlan) return;
    try {
      await adminApi.patch(`/training-plans/${selectedPlan.id}`, {
        status: "archived",
      });
      setSelectedPlan({ ...selectedPlan, status: "archived" });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao arquivar plano de treino"
      );
    }
  };

  // Map student ID to full student object in formData
  const enrichedFormData: Partial<TrainingPlan> = useMemo(() => {
    if (!formData.student_id) return formData;
    const student = students.find((s) => s.id === formData.student_id);
    return { ...formData, student };
  }, [formData, students]);

  return (
    <div>
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {view === "list" && (
        <TrainingPlansListView
          onCreateNew={handleCreateNew}
          onSelectPlan={handleSelectPlan}
        />
      )}

      {view === "create" && currentStep === 1 && (
        <CreateStep1
          formData={formData}
          setFormData={setFormData}
          students={students}
          onNext={() => setCurrentStep(2)}
          onCancel={() => setView("list")}
        />
      )}

      {view === "create" && currentStep === 2 && (
        <CreateStep2
          formData={formData}
          setFormData={setFormData}
          onBack={() => setCurrentStep(1)}
          onNext={() => setCurrentStep(3)}
          onCancel={() => setView("list")}
        />
      )}

      {view === "create" && currentStep === 3 && (
        <CreateStep3
          formData={enrichedFormData}
          onBack={() => setCurrentStep(2)}
          onSave={handleSavePlan}
          onCancel={() => setView("list")}
          saving={saving}
        />
      )}

      {view === "detail" && selectedPlan && (
        <TrainingPlanDetailView
          plan={selectedPlan}
          onBack={() => setView("list")}
          onEdit={() => {
            setFormData(selectedPlan);
            setCurrentStep(1);
            setView("create");
          }}
          onPublish={handlePublishPlan}
          onArchive={handleArchivePlan}
        />
      )}
    </div>
  );
}
