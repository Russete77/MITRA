// ============================================================================
// MITRA App — Tela: AI Coach (Gerador de Planos Personalizados)
// ============================================================================

import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useAiCoach } from "@/hooks";
import { Card, Button, Header, colors, spacing } from "@mitra/ui";
import type { AiCoachRequest, AiCoachPlan } from "@mitra/types";

type Goal = "muscle_gain" | "fat_loss" | "endurance" | "general_fitness";
type Equipment = "full_gym" | "limited" | "bodyweight";

const GOAL_OPTIONS: { label: string; value: Goal; description: string }[] = [
  { label: "Ganho de Massa", value: "muscle_gain", description: "Hipertrofia" },
  { label: "Perda de Gordura", value: "fat_loss", description: "Definição" },
  { label: "Resistência", value: "endurance", description: "Cardio e stamina" },
  { label: "Fitness Geral", value: "general_fitness", description: "Saúde geral" },
];

const DAYS_OPTIONS = [2, 3, 4, 5, 6];
const DURATION_OPTIONS = [30, 45, 60, 90] as const;
const EQUIPMENT_OPTIONS: { label: string; value: Equipment; description: string }[] = [
  { label: "Academia Completa", value: "full_gym", description: "Todos os aparelhos" },
  { label: "Equipamento Limitado", value: "limited", description: "Halteres, barras" },
  { label: "Peso Corporal", value: "bodyweight", description: "Sem equipamento" },
];

type Screen = "preferences" | "history" | "plan-detail" | "feedback";

export default function AiCoachScreen() {
  const { generateWorkout, plans, isGenerating, error, submitFeedback } = useAiCoach();
  const [screen, setScreen] = useState<Screen>("preferences");
  const [selectedPlan, setSelectedPlan] = useState<AiCoachPlan | null>(null);

  // Preferences form
  const [goal, setGoal] = useState<Goal>("muscle_gain");
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [duration, setDuration] = useState<30 | 45 | 60 | 90>(60);
  const [equipment, setEquipment] = useState<Equipment>("full_gym");
  const [injuries, setInjuries] = useState("");
  const [preferences, setPreferences] = useState("");

  // Feedback form
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState("");

  const handleGenerateWorkout = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const request: AiCoachRequest = {
      goal,
      days_per_week: daysPerWeek,
      session_duration: duration,
      equipment,
      injuries: injuries || undefined,
      preferences: preferences || undefined,
    };

    const plan = await generateWorkout(request);

    if (plan) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSelectedPlan(plan);
      setScreen("plan-detail");
    } else {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Erro",
        error || "Falha ao gerar plano. Tente novamente.",
        [{ text: "OK" }]
      );
    }
  };

  const handleSubmitFeedback = async () => {
    if (!selectedPlan || feedbackRating === 0) {
      Alert.alert("Aviso", "Por favor, selecione uma avaliação.", [{ text: "OK" }]);
      return;
    }

    const updated = await submitFeedback(selectedPlan.id, feedbackRating, feedbackComment);

    if (updated) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Sucesso", "Feedback enviado!", [{ text: "OK" }]);
      setFeedbackRating(0);
      setFeedbackComment("");
      setScreen("history");
    }
  };

  return (
    <View style={styles.container}>
      <Header title="AI Coach" subtitle="Planos de treino personalizados" />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {screen === "preferences" && (
          <>
            {/* Goal Selection */}
            <Text style={styles.sectionTitle}>Objetivo Principal</Text>
            {GOAL_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.optionCard,
                  goal === opt.value && styles.optionCardSelected,
                ]}
                onPress={() => setGoal(opt.value)}
              >
                <View>
                  <Text style={styles.optionLabel}>{opt.label}</Text>
                  <Text style={styles.optionDesc}>{opt.description}</Text>
                </View>
              </TouchableOpacity>
            ))}

            {/* Days Per Week */}
            <Text style={styles.sectionTitle}>Dias de Treino por Semana</Text>
            <View style={styles.buttonGroup}>
              {DAYS_OPTIONS.map((day) => (
                <TouchableOpacity
                  key={day}
                  style={[
                    styles.smallButton,
                    daysPerWeek === day && styles.smallButtonActive,
                  ]}
                  onPress={() => setDaysPerWeek(day)}
                >
                  <Text
                    style={[
                      styles.smallButtonText,
                      daysPerWeek === day && styles.smallButtonTextActive,
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Session Duration */}
            <Text style={styles.sectionTitle}>Duração da Sessão (minutos)</Text>
            <View style={styles.buttonGroup}>
              {DURATION_OPTIONS.map((dur) => (
                <TouchableOpacity
                  key={dur}
                  style={[
                    styles.smallButton,
                    duration === dur && styles.smallButtonActive,
                  ]}
                  onPress={() => setDuration(dur)}
                >
                  <Text
                    style={[
                      styles.smallButtonText,
                      duration === dur && styles.smallButtonTextActive,
                    ]}
                  >
                    {dur}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Equipment */}
            <Text style={styles.sectionTitle}>Equipamento Disponível</Text>
            {EQUIPMENT_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.optionCard,
                  equipment === opt.value && styles.optionCardSelected,
                ]}
                onPress={() => setEquipment(opt.value)}
              >
                <View>
                  <Text style={styles.optionLabel}>{opt.label}</Text>
                  <Text style={styles.optionDesc}>{opt.description}</Text>
                </View>
              </TouchableOpacity>
            ))}

            {/* Injuries/Limitations */}
            <Text style={styles.sectionTitle}>Lesões ou Limitações (opcional)</Text>
            <Card style={styles.textInputCard}>
              <Text style={styles.placeholder}>
                {injuries || "Ex: Tendinite no ombro, dor nas costas..."}
              </Text>
            </Card>

            {/* Additional Preferences */}
            <Text style={styles.sectionTitle}>Preferências Adicionais (opcional)</Text>
            <Card style={styles.textInputCard}>
              <Text style={styles.placeholder}>
                {preferences || "Ex: Prefiro exercícios com halteres..."}
              </Text>
            </Card>

            {/* Generate Button */}
            <Button
              title={isGenerating ? "Gerando Plano..." : "Gerar Meu Plano"}
              onPress={handleGenerateWorkout}
              disabled={isGenerating}
              style={styles.generateButton}
            />

            {isGenerating && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.loadingText}>
                  Gerando seu plano personalizado...
                </Text>
              </View>
            )}

            {/* Recent Plans */}
            {plans.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Planos Anteriores</Text>
                {plans.slice(0, 5).map((plan) => (
                  <TouchableOpacity
                    key={plan.id}
                    style={styles.planCard}
                    onPress={() => {
                      setSelectedPlan(plan);
                      setScreen("plan-detail");
                    }}
                  >
                    <Text style={styles.planName}>{plan.plan.name}</Text>
                    <Text style={styles.planDate}>
                      {new Date(plan.created_at).toLocaleDateString("pt-BR")}
                    </Text>
                    {plan.feedback_rating && (
                      <Text style={styles.planRating}>
                        ⭐ {plan.feedback_rating}/5
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              </>
            )}
          </>
        )}

        {screen === "plan-detail" && selectedPlan && (
          <>
            <Card style={styles.planDetailCard}>
              <Text style={styles.planDetailName}>{selectedPlan.plan.name}</Text>
              <Text style={styles.planDetailDesc}>
                {selectedPlan.plan.description}
              </Text>
            </Card>

            {/* Days */}
            {selectedPlan.plan.days.map((day) => (
              <Card key={day.day_number} style={styles.dayCard}>
                <Text style={styles.dayName}>{day.name}</Text>
                <Text style={styles.dayFocus}>{day.focus}</Text>

                <Text style={styles.daySubtitle}>Aquecimento</Text>
                <Text style={styles.dayText}>{day.warmup}</Text>

                <Text style={styles.daySubtitle}>Exercícios</Text>
                {day.exercises.map((ex, idx) => (
                  <View key={idx} style={styles.exerciseItem}>
                    <Text style={styles.exerciseName}>{ex.name}</Text>
                    <Text style={styles.exerciseDetails}>
                      {ex.sets}x{ex.reps} • {ex.rest_seconds}s descanso
                    </Text>
                    {ex.notes && (
                      <Text style={styles.exerciseNotes}>{ex.notes}</Text>
                    )}
                  </View>
                ))}

                <Text style={styles.daySubtitle}>Desaquecimento</Text>
                <Text style={styles.dayText}>{day.cooldown}</Text>

                <Text style={styles.dayDuration}>
                  ⏱️ ~{day.estimated_duration} minutos
                </Text>
              </Card>
            ))}

            {/* Additional Guidance */}
            <Card style={styles.guidanceCard}>
              <Text style={styles.guidanceTitle}>Recomendações</Text>
              <Text style={styles.guidanceSubtitle}>Cardio</Text>
              <Text style={styles.guidanceText}>
                {selectedPlan.plan.cardio_recommendation}
              </Text>
              <Text style={styles.guidanceSubtitle}>Nutrição</Text>
              <Text style={styles.guidanceText}>
                {selectedPlan.plan.nutrition_tips}
              </Text>
              <Text style={styles.guidanceSubtitle}>Progressão</Text>
              <Text style={styles.guidanceText}>
                {selectedPlan.plan.progression_notes}
              </Text>
            </Card>

            {/* Feedback Buttons */}
            {!selectedPlan.feedback_rating && (
              <View style={styles.feedbackPrompt}>
                <Text style={styles.feedbackTitle}>
                  Gostou deste plano?
                </Text>
                <Button
                  title="Deixar Feedback"
                  onPress={() => setScreen("feedback")}
                  style={styles.feedbackButton}
                />
              </View>
            )}

            <View style={styles.actionButtons}>
              <Button
                title="Voltar"
                onPress={() => setScreen("preferences")}
                style={styles.secondaryButton}
              />
              <Button
                title="Histórico"
                onPress={() => setScreen("history")}
                style={styles.secondaryButton}
              />
            </View>
          </>
        )}

        {screen === "history" && (
          <>
            <Text style={styles.sectionTitle}>Histórico de Planos</Text>
            {plans.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  Nenhum plano gerado ainda.
                </Text>
              </Card>
            ) : (
              plans.map((plan) => (
                <TouchableOpacity
                  key={plan.id}
                  style={styles.historyCard}
                  onPress={() => {
                    setSelectedPlan(plan);
                    setScreen("plan-detail");
                  }}
                >
                  <Text style={styles.historyPlanName}>
                    {plan.plan.name}
                  </Text>
                  <Text style={styles.historyDate}>
                    {new Date(plan.created_at).toLocaleDateString("pt-BR")} às{" "}
                    {new Date(plan.created_at).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                  <Text style={styles.historyGoal}>
                    Objetivo: {plan.request.goal.replace(/_/g, " ")}
                  </Text>
                  {plan.feedback_rating && (
                    <Text style={styles.historyRating}>
                      ⭐ Avaliação: {plan.feedback_rating}/5
                    </Text>
                  )}
                </TouchableOpacity>
              ))
            )}

            <Button
              title="Novo Plano"
              onPress={() => setScreen("preferences")}
              style={styles.generateButton}
            />
          </>
        )}

        {screen === "feedback" && selectedPlan && (
          <>
            <Card style={styles.feedbackCard}>
              <Text style={styles.feedbackTitle}>Avalie este Plano</Text>

              {/* Star Rating */}
              <View style={styles.starContainer}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setFeedbackRating(star)}
                    style={styles.starButton}
                  >
                    <Text
                      style={[
                        styles.star,
                        star <= feedbackRating && styles.starActive,
                      ]}
                    >
                      ★
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Comment */}
              <Text style={styles.commentLabel}>Comentário (opcional)</Text>
              <Card style={styles.textInputCard}>
                <Text style={styles.placeholder}>
                  {feedbackComment || "Diga-nos o que achou..."}
                </Text>
              </Card>

              <View style={styles.feedbackActions}>
                <Button
                  title="Cancelar"
                  onPress={() => setScreen("plan-detail")}
                  style={styles.cancelButton}
                />
                <Button
                  title="Enviar"
                  onPress={handleSubmitFeedback}
                  style={styles.submitButton}
                />
              </View>
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  optionCard: {
    backgroundColor: colors.card,
    padding: spacing.md,
    borderRadius: 8,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionCardSelected: {
    borderColor: colors.primary,
    backgroundColor: `${colors.primary}10`,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  optionDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  buttonGroup: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
  },
  smallButton: {
    flex: 1,
    paddingVertical: spacing.md,
    marginHorizontal: spacing.sm / 2,
    backgroundColor: colors.card,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  smallButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  smallButtonText: {
    fontWeight: "600",
    color: colors.textSecondary,
  },
  smallButtonTextActive: {
    color: "white",
  },
  textInputCard: {
    paddingVertical: spacing.lg,
    marginBottom: spacing.lg,
  },
  placeholder: {
    color: colors.textSecondary,
    fontStyle: "italic",
  },
  generateButton: {
    marginVertical: spacing.lg,
  },
  loadingContainer: {
    alignItems: "center",
    paddingVertical: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    color: colors.textSecondary,
    fontSize: 14,
  },
  planCard: {
    backgroundColor: colors.card,
    padding: spacing.md,
    borderRadius: 8,
    marginBottom: spacing.sm,
  },
  planName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  planDate: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  planRating: {
    fontSize: 13,
    color: colors.primary,
    marginTop: 4,
    fontWeight: "600",
  },
  planDetailCard: {
    marginBottom: spacing.lg,
  },
  planDetailName: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
  },
  planDetailDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.md,
    lineHeight: 20,
  },
  dayCard: {
    marginBottom: spacing.lg,
  },
  dayName: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.primary,
  },
  dayFocus: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  daySubtitle: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  dayText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  exerciseItem: {
    paddingVertical: spacing.sm,
  },
  exerciseName: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  exerciseDetails: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  exerciseNotes: {
    fontSize: 12,
    color: colors.textSecondary,
    fontStyle: "italic",
    marginTop: 2,
  },
  dayDuration: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    fontWeight: "600",
  },
  guidanceCard: {
    marginBottom: spacing.lg,
    backgroundColor: `${colors.primary}10`,
  },
  guidanceTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.primary,
    marginBottom: spacing.md,
  },
  guidanceSubtitle: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    marginTop: spacing.md,
  },
  guidanceText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    lineHeight: 18,
  },
  feedbackPrompt: {
    marginBottom: spacing.lg,
  },
  feedbackTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
    marginBottom: spacing.md,
  },
  feedbackButton: {
    marginBottom: spacing.md,
  },
  actionButtons: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  secondaryButton: {
    flex: 1,
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: spacing.xl,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  historyCard: {
    backgroundColor: colors.card,
    padding: spacing.md,
    borderRadius: 8,
    marginBottom: spacing.sm,
  },
  historyPlanName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  historyDate: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  historyGoal: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  historyRating: {
    fontSize: 13,
    color: colors.primary,
    marginTop: 4,
    fontWeight: "600",
  },
  feedbackCard: {
    marginBottom: spacing.lg,
  },
  starContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.md,
    marginVertical: spacing.lg,
  },
  starButton: {
    padding: spacing.sm,
  },
  star: {
    fontSize: 40,
    color: colors.textSecondary,
  },
  starActive: {
    color: "#FFD700",
  },
  commentLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    marginBottom: spacing.sm,
  },
  feedbackActions: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  cancelButton: {
    flex: 1,
  },
  submitButton: {
    flex: 1,
  },
});
