'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Star,
  Flame,
  Clock,
  Dumbbell,
  Plus,
  Pin,
  PinOff,
} from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import {
  StudentTrainingOverview,
  TrainingSession,
  TrainingLoadResponse,
  VolumeChartData,
  TrainingNote,
  NoteCategory,
} from './StudentTrainingTypes';

interface StudentTrainingProfileProps {
  studentId: string;
  onBack: () => void;
}

type TabType = 'historico' | 'carga' | 'volume' | 'notas';

export default function StudentTrainingProfile({
  studentId,
  onBack,
}: StudentTrainingProfileProps) {
  const [overview, setOverview] = useState<StudentTrainingOverview | null>(null);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loadData, setLoadData] = useState<TrainingLoadResponse | null>(null);
  const [volumeData, setVolumeData] = useState<VolumeChartData[]>([]);
  const [notes, setNotes] = useState<TrainingNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('historico');

  // Form states
  const [selectedExercise, setSelectedExercise] = useState<string>('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState<NoteCategory>('progresso');
  const [notePinned, setNotePinned] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);

  // Fetch all data
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // NOTA: o backend (admin-api/routes/students.ts) expõe
        // training-overview, load-history, volume-chart e notes.
        // Não existe rota sessions-history — as sessões vêm de
        // recent_sessions dentro de training-overview.
        const [overviewRes, loadRes, volumeRes, notesRes] =
          await Promise.all([
            adminApi.get<StudentTrainingOverview>(
              `students/${studentId}/training-overview`
            ),
            adminApi.get<TrainingLoadResponse>(
              `students/${studentId}/load-history`
            ),
            adminApi.get<VolumeChartData[]>(
              `students/${studentId}/volume-chart`
            ),
            adminApi.get<TrainingNote[]>(`students/${studentId}/notes`),
          ]);

        setOverview(overviewRes);
        setSessions(
          ((overviewRes as unknown as { recent_sessions?: TrainingSession[] })
            ?.recent_sessions) ?? []
        );
        setLoadData(loadRes);
        setVolumeData(volumeRes || []);
        setNotes(notesRes || []);

        // Set initial exercise selection
        if (loadRes?.exerciseName) {
          setSelectedExercise(loadRes.exerciseName);
        }
      } catch (err) {
        console.error('Error fetching training data:', err);
        setError('Erro ao carregar dados de treinamento');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [studentId]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!noteContent.trim()) {
      return;
    }

    try {
      setSubmittingNote(true);
      // Backend (students.ts) espera { note, category, is_pinned }
      const payload = {
        note: noteContent,
        category: noteCategory,
        is_pinned: notePinned,
      };

      const newNote = await adminApi.post<TrainingNote>(
        `students/${studentId}/notes`,
        payload
      );

      setNotes([newNote, ...notes]);
      setNoteContent('');
      setNoteCategory('progresso');
      setNotePinned(false);
    } catch (err) {
      console.error('Error adding note:', err);
      setError('Erro ao adicionar nota');
    } finally {
      setSubmittingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
          <p className="text-gray-600">Carregando perfil de treinamento...</p>
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600">Nenhum dado de treinamento encontrado</p>
          <button
            onClick={onBack}
            className="mt-4 text-blue-600 hover:text-blue-700 font-medium"
          >
            Voltar
          </button>
        </div>
      </div>
    );
  }

  const getCategoryColor = (
    category: NoteCategory
  ): { bg: string; text: string } => {
    switch (category) {
      case 'progresso':
        return { bg: 'bg-green-100', text: 'text-green-800' };
      case 'lesão':
        return { bg: 'bg-red-100', text: 'text-red-800' };
      case 'preferência':
        return { bg: 'bg-blue-100', text: 'text-blue-800' };
      case 'comportamento':
        return { bg: 'bg-purple-100', text: 'text-purple-800' };
      case 'atualização de objetivo':
        return { bg: 'bg-orange-100', text: 'text-orange-800' };
      default:
        return { bg: 'bg-gray-100', text: 'text-gray-800' };
    }
  };

  const getCategoryLabel = (category: NoteCategory): string => {
    const labels: Record<NoteCategory, string> = {
      progresso: 'Progresso',
      lesão: 'Lesão',
      preferência: 'Preferência',
      comportamento: 'Comportamento',
      'atualização de objetivo': 'Objetivo',
    };
    return labels[category];
  };

  const getPeriodizationLabel = (type: string): string => {
    const labels: Record<string, string> = {
      linear: 'Linear',
      undulating: 'Ondulatória',
      daily: 'Diária',
      block: 'Bloco',
    };
    return labels[type] || type;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 font-medium"
          >
            <ArrowLeft className="w-5 h-5" />
            Voltar
          </button>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {overview.avatar ? (
                <img
                  src={overview.avatar}
                  alt={overview.name}
                  className="w-16 h-16 rounded-full object-cover"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
                  <span className="text-2xl font-bold text-blue-600">
                    {overview.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <div>
                <h1 className="text-3xl font-bold text-gray-900">
                  {overview.name}
                </h1>
                {overview.lastCheckIn && (
                  <p className="text-sm text-gray-500 mt-1">
                    Último check-in:{' '}
                    {new Date(overview.lastCheckIn).toLocaleDateString('pt-BR')}
                  </p>
                )}
              </div>
            </div>

            {overview.currentStreak > 0 && (
              <div className="bg-orange-50 border border-orange-200 rounded-lg px-4 py-3 flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-500" />
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    Sequência atual
                  </p>
                  <p className="text-2xl font-bold text-orange-600">
                    {overview.currentStreak}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-red-800">
            {error}
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-4 gap-6 mb-8">
          {/* Sessions Last 30d */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-gray-600">
                Sessões (30d)
              </p>
              {overview.sessionsLast30dTrend >= 0 ? (
                <TrendingUp className="w-5 h-5 text-green-500" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-500" />
              )}
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {overview.sessionsLast30d}
            </p>
            <p
              className={`text-xs mt-2 ${
                overview.sessionsLast30dTrend >= 0
                  ? 'text-green-600'
                  : 'text-red-600'
              }`}
            >
              {overview.sessionsLast30dTrend > 0 ? '+' : ''}
              {overview.sessionsLast30dTrend}% vs período anterior
            </p>
          </div>

          {/* Average Duration */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-gray-600">
                Duração média
              </p>
              <Clock className="w-5 h-5 text-blue-500" />
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {overview.averageDuration}
            </p>
            <p className="text-xs text-gray-500 mt-2">minutos</p>
          </div>

          {/* Average Rating */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-gray-600">
                Avaliação média
              </p>
              <Star className="w-5 h-5 text-yellow-500" />
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {overview.averageRating.toFixed(1)}
            </p>
            <p className="text-xs text-gray-500 mt-2">de 5 estrelas</p>
          </div>

          {/* Active Plan */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-gray-600">Plano ativo</p>
              <Dumbbell className="w-5 h-5 text-indigo-500" />
            </div>
            <p className="text-lg font-bold text-gray-900 truncate">
              {overview.activePlan?.title || 'Sem plano'}
            </p>
            <p className="text-xs text-gray-500 mt-2 truncate">
              {overview.activePlan?.goal || '-'}
            </p>
          </div>
        </div>

        {/* Active Plan Card */}
        {overview.activePlan && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  {overview.activePlan.title}
                </h2>
                <p className="text-gray-600 mt-1">{overview.activePlan.goal}</p>
                <div className="flex gap-2 mt-3">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    {getPeriodizationLabel(
                      overview.activePlan.periodizationType
                    )}
                  </span>
                </div>
              </div>
              <div className="flex gap-3">
                <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg font-medium transition">
                  Ver Plano Completo
                </button>
                <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition">
                  Novo Plano
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <p className="text-sm font-medium text-gray-700">
                  Semana {overview.activePlan.currentWeek} de{' '}
                  {overview.activePlan.totalWeeks}
                </p>
                <p className="text-sm text-gray-500">
                  {Math.round(
                    (overview.activePlan.currentWeek /
                      overview.activePlan.totalWeeks) *
                      100
                  )}
                  %
                </p>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all"
                  style={{
                    width: `${(overview.activePlan.currentWeek / overview.activePlan.totalWeeks) * 100}%`,
                  }}
                />
              </div>
            </div>

            {/* Day Tabs Preview */}
            <div className="flex gap-3">
              {overview.activePlan.weeklyDays.map((day) => (
                <div
                  key={day.day}
                  className={`flex-1 rounded-lg p-4 text-center border ${
                    day.completed
                      ? 'bg-green-50 border-green-200'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <p className="font-bold text-lg text-gray-900">Dia {day.day}</p>
                  <p className="text-xs text-gray-600 mt-1">{day.focusArea}</p>
                  <p className="text-xs text-gray-500 mt-2">
                    {day.sessionCount} sessão
                    {day.sessionCount !== 1 ? 'ões' : ''}
                  </p>
                  {day.completed && (
                    <p className="text-xs text-green-600 font-medium mt-2">
                      ✓ Concluído
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="border-b border-gray-200 flex">
            {(['historico', 'carga', 'volume', 'notas'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 px-6 py-4 font-medium text-center transition ${
                  activeTab === tab
                    ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab === 'historico' && 'Histórico'}
                {tab === 'carga' && 'Evolução de Carga'}
                {tab === 'volume' && 'Volume'}
                {tab === 'notas' && 'Notas'}
              </button>
            ))}
          </div>

          <div className="p-6">
            {/* Histórico Tab */}
            {activeTab === 'historico' && (
              <div>
                {sessions.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">
                    Nenhuma sessão registrada
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left px-4 py-3 font-semibold text-gray-700">
                            Data
                          </th>
                          <th className="text-left px-4 py-3 font-semibold text-gray-700">
                            Dia
                          </th>
                          <th className="text-left px-4 py-3 font-semibold text-gray-700">
                            Duração
                          </th>
                          <th className="text-left px-4 py-3 font-semibold text-gray-700">
                            Exercícios
                          </th>
                          <th className="text-left px-4 py-3 font-semibold text-gray-700">
                            Avaliação
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {sessions.map((session) => (
                          <tr
                            key={session.id}
                            className="border-b border-gray-100 hover:bg-gray-50"
                          >
                            <td className="px-4 py-3 text-gray-900">
                              {new Date(session.date).toLocaleDateString(
                                'pt-BR'
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-semibold text-sm">
                                {session.dayLabel}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-700">
                              {session.duration} min
                            </td>
                            <td className="px-4 py-3 text-gray-700">
                              {session.exercises}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1">
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`w-4 h-4 ${
                                      i < Math.floor(session.rating)
                                        ? 'fill-yellow-400 text-yellow-400'
                                        : 'text-gray-300'
                                    }`}
                                  />
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Evolução de Carga Tab */}
            {activeTab === 'carga' && (
              <div>
                {loadData ? (
                  <div>
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Selecionar Exercício
                      </label>
                      <select
                        value={selectedExercise}
                        onChange={(e) => setSelectedExercise(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value={loadData.exerciseName}>
                          {loadData.exerciseName}
                        </option>
                      </select>
                    </div>

                    {/* Load Chart - CSS bars */}
                    {loadData.history.length > 0 && (
                      <div>
                        <div className="mb-4">
                          <h3 className="text-sm font-semibold text-gray-900 mb-4">
                            Evolução de Carga
                          </h3>

                          {/* Chart */}
                          <div className="bg-gray-50 p-6 rounded-lg">
                            <div className="flex flex-col gap-4">
                              {loadData.history
                                .slice(-8)
                                .reverse()
                                .map((entry, idx) => {
                                  const percentage =
                                    (entry.load / loadData.maxLoad) * 100;
                                  return (
                                    <div key={idx}>
                                      <div className="flex justify-between items-center mb-2">
                                        <span className="text-xs text-gray-600">
                                          {new Date(entry.date).toLocaleDateString(
                                            'pt-BR'
                                          )}
                                          {entry.reps && ` x${entry.reps}`}
                                        </span>
                                        <span className="text-sm font-semibold text-gray-900">
                                          {entry.load} kg
                                          {entry.isPR && (
                                            <span className="ml-2 inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                                              PR
                                            </span>
                                          )}
                                        </span>
                                      </div>
                                      <div className="w-full bg-gray-200 rounded h-2 overflow-hidden">
                                        <div
                                          className={`h-full transition-all ${
                                            entry.isPR
                                              ? 'bg-yellow-400'
                                              : 'bg-blue-500'
                                          }`}
                                          style={{ width: `${percentage}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>

                          {/* Stats */}
                          <div className="grid grid-cols-3 gap-4 mt-6">
                            <div className="bg-gray-50 rounded-lg p-4">
                              <p className="text-xs text-gray-600 mb-1">
                                Máximo
                              </p>
                              <p className="text-2xl font-bold text-gray-900">
                                {loadData.maxLoad} kg
                              </p>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-4">
                              <p className="text-xs text-gray-600 mb-1">
                                Atual
                              </p>
                              <p className="text-2xl font-bold text-gray-900">
                                {loadData.currentLoad} kg
                              </p>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-4">
                              <p className="text-xs text-gray-600 mb-1">PRs</p>
                              <p className="text-2xl font-bold text-yellow-600">
                                {loadData.prCount}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-center text-gray-500 py-8">
                    Nenhum dado de carga disponível
                  </p>
                )}
              </div>
            )}

            {/* Volume Tab */}
            {activeTab === 'volume' && (
              <div>
                {volumeData.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">
                    Nenhum dado de volume disponível
                  </p>
                ) : (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-4">
                      Volume semanal
                    </h3>

                    {/* Volume Chart */}
                    <div className="bg-gray-50 p-6 rounded-lg">
                      <div className="flex items-end gap-4 h-64">
                        {volumeData.map((item, idx) => {
                          const maxSessions = Math.max(
                            ...volumeData.map((v) => v.sessionCount)
                          );
                          const sessionHeight =
                            (item.sessionCount / maxSessions) * 200;

                          return (
                            <div key={idx} className="flex-1 flex flex-col">
                              {/* Stacked bars */}
                              <div className="flex items-end justify-center gap-1 flex-1">
                                <div
                                  className="w-6 bg-blue-500 rounded-t transition-all"
                                  style={{
                                    height: `${sessionHeight}px`,
                                  }}
                                  title={`${item.sessionCount} sessões`}
                                />
                                <div
                                  className="w-6 bg-blue-300 rounded-t transition-all"
                                  style={{
                                    height: `${Math.min(sessionHeight, 80)}px`,
                                  }}
                                  title={`${item.totalDuration} min`}
                                />
                              </div>

                              {/* Labels */}
                              <div className="text-center mt-3">
                                <p className="text-xs font-semibold text-gray-900">
                                  {item.week}
                                </p>
                                <p className="text-xs text-gray-600 mt-1">
                                  {item.sessionCount}s • {item.totalDuration}m
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Legend */}
                    <div className="flex gap-6 mt-6">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-blue-500" />
                        <span className="text-sm text-gray-600">
                          Sessões
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-blue-300" />
                        <span className="text-sm text-gray-600">
                          Duração (min)
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Notas Tab */}
            {activeTab === 'notas' && (
              <div>
                {/* Add Note Form */}
                <form onSubmit={handleAddNote} className="mb-8 pb-8 border-b border-gray-200">
                  <h3 className="text-sm font-semibold text-gray-900 mb-4">
                    Adicionar Nota
                  </h3>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Conteúdo
                      </label>
                      <textarea
                        value={noteContent}
                        onChange={(e) => setNoteContent(e.target.value)}
                        placeholder="Escreva sua nota aqui..."
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                        rows={3}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Categoria
                        </label>
                        <select
                          value={noteCategory}
                          onChange={(e) =>
                            setNoteCategory(e.target.value as NoteCategory)
                          }
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value="progresso">Progresso</option>
                          <option value="lesão">Lesão</option>
                          <option value="preferência">Preferência</option>
                          <option value="comportamento">Comportamento</option>
                          <option value="atualização de objetivo">
                            Atualização de Objetivo
                          </option>
                        </select>
                      </div>

                      <div className="flex items-end">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={notePinned}
                            onChange={(e) => setNotePinned(e.target.checked)}
                            className="w-4 h-4 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                          />
                          <span className="text-sm text-gray-700">
                            Fixar nota
                          </span>
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={!noteContent.trim() || submittingNote}
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-medium py-2 px-4 rounded-lg transition flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      {submittingNote ? 'Salvando...' : 'Adicionar Nota'}
                    </button>
                  </div>
                </form>

                {/* Notes List */}
                {notes.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">
                    Nenhuma nota registrada
                  </p>
                ) : (
                  <div className="space-y-4">
                    {notes
                      .sort((a, b) => {
                        if (a.pinned === b.pinned) {
                          return (
                            new Date(b.createdAt).getTime() -
                            new Date(a.createdAt).getTime()
                          );
                        }
                        return a.pinned ? -1 : 1;
                      })
                      .map((note) => {
                        const colors = getCategoryColor(note.category);
                        return (
                          <div
                            key={note.id}
                            className={`border-l-4 border-gray-200 pl-4 py-3 ${
                              note.pinned ? 'bg-yellow-50' : 'bg-gray-50'
                            } rounded`}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${colors.bg} ${colors.text}`}
                                >
                                  {getCategoryLabel(note.category)}
                                </span>
                                {note.pinned && (
                                  <Pin className="w-4 h-4 text-yellow-600" />
                                )}
                              </div>
                              <span className="text-xs text-gray-500">
                                {new Date(note.createdAt).toLocaleDateString(
                                  'pt-BR'
                                )}
                              </span>
                            </div>
                            <p className="text-gray-700 mb-2">{note.content}</p>
                            <p className="text-xs text-gray-500">
                              Por {note.createdBy}
                            </p>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
