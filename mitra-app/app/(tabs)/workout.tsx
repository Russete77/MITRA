// ============================================================================
// MITRA App — Tela: Treinos (Atualizada)
// ============================================================================
// Suporte para periodização (dias A/B/C/D), logging de séries individual,
// feedback de dificuldade, superset grouping, descanso com timer
// ============================================================================
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  RefreshControl,
  Animated,
  TextInput,
} from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  useWorkout,
  type WorkoutPlan,
  type Exercise,
  type PlanDayExercise,
  type WorkoutPlanDay,
} from "@/hooks/useWorkout";
import {
  Card,
  Badge,
  Button,
  Divider,
  Header,
  Skeleton,
  Stack,
  colors,
  spacing,
} from "@mitra/ui";

// ── Componente: Timer de Descanso ──────────────────────────────────────────

function RestTimer({
  seconds,
  onFinish,
}: {
  seconds: number;
  onFinish: () => void;
}) {
  const [remaining, setRemaining] = useState(seconds);
  const progress = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 0,
      duration: seconds * 1000,
      useNativeDriver: false,
    }).start();

    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  const widthPercent = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={timerStyles.container}>
      <Text style={timerStyles.label}>Descanso</Text>
      <Text style={timerStyles.time}>
        {mins}:{secs.toString().padStart(2, "0")}
      </Text>
      <View style={timerStyles.barBg}>
        <Animated.View style={[timerStyles.barFill, { width: widthPercent }]} />
      </View>
      <Pressable style={timerStyles.skipBtn} onPress={onFinish}>
        <Text style={timerStyles.skipText}>Pular</Text>
      </Pressable>
    </View>
  );
}

const timerStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.dark,
    borderRadius: 12,
    padding: spacing.md,
    alignItems: "center",
    marginVertical: spacing.sm,
  },
  label: { color: colors.whiteAlpha80, fontSize: 13, marginBottom: 4 },
  time: {
    color: colors.primary,
    fontSize: 48,
    fontWeight: "800",
    letterSpacing: 2,
  },
  barBg: {
    width: "100%",
    height: 6,
    backgroundColor: colors.blackAlpha20,
    borderRadius: 3,
    marginTop: spacing.sm,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  skipBtn: { marginTop: spacing.sm },
  skipText: { color: colors.whiteAlpha80, fontSize: 14, fontWeight: "600" },
});

// ── Componente: Set Logger ─────────────────────────────────────────────────

interface SetLoggerProps {
  exercise: PlanDayExercise | Exercise;
  setNumber: number;
  onLog: (reps: number, weight: number, difficulty: "fácil" | "ideal" | "difícil") => void;
  previousLoad?: number;
}

function SetLogger({ exercise, setNumber, onLog, previousLoad }: SetLoggerProps) {
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState(previousLoad ? String(previousLoad) : "");
  const [difficulty, setDifficulty] = useState<"fácil" | "ideal" | "difícil" | null>(null);

  const handleLog = () => {
    if (!reps || !weight || !difficulty) {
      Alert.alert("Campos obrigatórios", "Preencha reps, peso e dificuldade");
      return;
    }
    onLog(parseInt(reps, 10), parseFloat(weight), difficulty);
    setReps("");
    setDifficulty(null);
  };

  return (
    <Card style={setLoggerStyles.container}>
      <Text style={setLoggerStyles.label}>Série {setNumber}</Text>

      {previousLoad && (
        <Text style={setLoggerStyles.previous}>
          Anterior: {previousLoad}kg × {exercise.reps || "?"}
        </Text>
      )}

      <View style={setLoggerStyles.row}>
        <View style={setLoggerStyles.inputGroup}>
          <Text style={setLoggerStyles.inputLabel}>Reps</Text>
          <TextInput
            style={setLoggerStyles.input}
            placeholder="12"
            keyboardType="number-pad"
            value={reps}
            onChangeText={setReps}
          />
        </View>
        <View style={setLoggerStyles.inputGroup}>
          <Text style={setLoggerStyles.inputLabel}>Peso (kg)</Text>
          <TextInput
            style={setLoggerStyles.input}
            placeholder="40"
            keyboardType="decimal-pad"
            value={weight}
            onChangeText={setWeight}
          />
        </View>
      </View>

      <Text style={setLoggerStyles.difficultyLabel}>Dificuldade</Text>
      <View style={setLoggerStyles.difficultyRow}>
        {(["fácil", "ideal", "difícil"] as const).map((diff) => (
          <Pressable
            key={diff}
            onPress={() => setDifficulty(diff)}
            style={[
              setLoggerStyles.diffBtn,
              difficulty === diff && setLoggerStyles.diffBtnActive,
            ]}
          >
            <Text
              style={[
                setLoggerStyles.diffBtnText,
                difficulty === diff && setLoggerStyles.diffBtnTextActive,
              ]}
            >
              {diff === "fácil" ? "😌" : diff === "ideal" ? "🎯" : "😤"}
            </Text>
            <Text
              style={[
                setLoggerStyles.diffBtnLabel,
                difficulty === diff && setLoggerStyles.diffBtnLabelActive,
              ]}
            >
              {diff.charAt(0).toUpperCase() + diff.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      <Button
        title="Registrar"
        onPress={handleLog}
        variant="primary"
        size="sm"
        style={setLoggerStyles.logBtn}
      />
    </Card>
  );
}

const setLoggerStyles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.white,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  previous: {
    fontSize: 12,
    color: colors.gray,
    fontStyle: "italic",
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  inputGroup: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.dark,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.grayLight,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    fontSize: 14,
    color: colors.dark,
  },
  difficultyLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  difficultyRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  diffBtn: {
    flex: 1,
    borderWidth: 2,
    borderColor: colors.grayLight,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  diffBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  diffBtnText: {
    fontSize: 20,
    marginBottom: 2,
  },
  diffBtnTextActive: {
    fontSize: 20,
  },
  diffBtnLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.gray,
  },
  diffBtnLabelActive: {
    color: colors.primaryDark,
  },
  logBtn: {
    marginTop: spacing.sm,
  },
});

// ── Componente: Card de Exercício com Logging ──────────────────────────────

interface ExerciseCardProps {
  exercise: PlanDayExercise | Exercise;
  index: number;
  isActive: boolean;
  onSetLog: (
    setNumber: number,
    reps: number,
    weight: number,
    difficulty: "fácil" | "ideal" | "difícil"
  ) => void;
  onExerciseDifficulty: (difficulty: "fácil" | "ideal" | "difícil") => void;
  isSupersetGrouped?: boolean;
}

function ExerciseCard({
  exercise,
  index,
  isActive,
  onSetLog,
  onExerciseDifficulty,
  isSupersetGrouped,
}: ExerciseCardProps) {
  const [showLogger, setShowLogger] = useState(false);
  const [completedSets, setCompletedSets] = useState<number[]>([]);
  const [exerciseDifficulty, setExerciseDifficulty] = useState<
    "fácil" | "ideal" | "difícil" | null
  >(null);

  const handleSetLogged = (setNum: number, reps: number, weight: number, difficulty: "fácil" | "ideal" | "difícil") => {
    setCompletedSets([...completedSets, setNum]);
    onSetLog(setNum, reps, weight, difficulty);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (setNum === exercise.sets) {
      setShowLogger(false);
      Alert.alert("Exercício concluído!", "Todas as séries foram registradas.");
    }
  };

  const handleLogExerciseDifficulty = (diff: "fácil" | "ideal" | "difícil") => {
    setExerciseDifficulty(diff);
    onExerciseDifficulty(diff);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  return (
    <View>
      <Pressable onPress={() => setShowLogger(!showLogger)}>
        <Card
          style={[
            exStyles.card,
            isActive && exStyles.cardActive,
            isSupersetGrouped && exStyles.cardSuperset,
          ]}
        >
          <View style={exStyles.row}>
            {/* Número */}
            <View style={exStyles.numberBadge}>
              <Text style={exStyles.numberText}>{index + 1}</Text>
            </View>

            {/* GIF */}
            {exercise.gif_url && (
              <Image
                source={{ uri: exercise.gif_url }}
                style={exStyles.gif}
                contentFit="cover"
                transition={200}
              />
            )}

            {/* Info */}
            <View style={exStyles.info}>
              <Text style={exStyles.name}>{exercise.name}</Text>
              <Text style={exStyles.muscleGroup}>{exercise.muscle_group}</Text>
              <View style={exStyles.detailsRow}>
                <Text style={exStyles.detail}>
                  {exercise.sets}x{exercise.reps}
                </Text>
                {exercise.load_kg && (
                  <Text style={exStyles.detail}>{exercise.load_kg}kg</Text>
                )}
                {exercise.rest_seconds && (
                  <Text style={exStyles.detail}>{exercise.rest_seconds}s desc.</Text>
                )}
              </View>
              {exercise.notes && (
                <Text style={exStyles.notes}>{exercise.notes}</Text>
              )}
            </View>

            {/* Status */}
            <View style={exStyles.statusBadge}>
              <Text style={exStyles.statusText}>
                {completedSets.length}/{exercise.sets}
              </Text>
            </View>
          </View>
        </Card>
      </Pressable>

      {/* Logger de séries */}
      {showLogger && (
        <View style={setLoggerStyles.container}>
          {Array.from({ length: exercise.sets }, (_, i) => i + 1).map((setNum) => {
            const isSetDone = completedSets.includes(setNum);
            if (isSetDone) return null;

            return (
              <SetLogger
                key={setNum}
                exercise={exercise}
                setNumber={setNum}
                onLog={(reps, weight, difficulty) =>
                  handleSetLogged(setNum, reps, weight, difficulty)
                }
                previousLoad={exercise.previous_load_kg}
              />
            );
          })}

          {/* Dificuldade geral do exercício */}
          <View style={difficultyFeedbackStyles.container}>
            <Text style={difficultyFeedbackStyles.label}>
              Como foi o exercício?
            </Text>
            <View style={difficultyFeedbackStyles.row}>
              {(["fácil", "ideal", "difícil"] as const).map((diff) => (
                <Pressable
                  key={diff}
                  onPress={() => handleLogExerciseDifficulty(diff)}
                  style={[
                    difficultyFeedbackStyles.btn,
                    exerciseDifficulty === diff &&
                      difficultyFeedbackStyles.btnActive,
                  ]}
                >
                  <Text style={difficultyFeedbackStyles.emoji}>
                    {diff === "fácil" ? "😌" : diff === "ideal" ? "🎯" : "😤"}
                  </Text>
                  <Text
                    style={[
                      difficultyFeedbackStyles.btnLabel,
                      exerciseDifficulty === diff &&
                        difficultyFeedbackStyles.btnLabelActive,
                    ]}
                  >
                    {diff.charAt(0).toUpperCase() + diff.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const exStyles = StyleSheet.create({
  card: {
    marginBottom: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.white,
  },
  cardActive: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  cardSuperset: {
    backgroundColor: colors.primaryLight,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  numberBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.grayLight,
    justifyContent: "center",
    alignItems: "center",
  },
  numberText: {
    fontWeight: "700",
    fontSize: 14,
    color: colors.dark,
  },
  gif: { width: 56, height: 56, borderRadius: 8 },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: "700", color: colors.dark },
  muscleGroup: { fontSize: 12, color: colors.gray, marginTop: 1 },
  detailsRow: { flexDirection: "row", gap: spacing.xs, marginTop: 4 },
  detail: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: "600",
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  notes: {
    fontSize: 12,
    color: colors.gray,
    fontStyle: "italic",
    marginTop: 4,
  },
  statusBadge: {
    backgroundColor: colors.successLight,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.success,
  },
});

const difficultyFeedbackStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  btn: {
    flex: 1,
    borderWidth: 2,
    borderColor: colors.grayLight,
    borderRadius: 8,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  btnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  emoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  btnLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.gray,
  },
  btnLabelActive: {
    color: colors.primaryDark,
  },
});

// ── Componente: Day Tabs para Periodização ─────────────────────────────────

function DayTabs({
  days,
  selectedDay,
  onSelectDay,
}: {
  days: WorkoutPlanDay[];
  selectedDay: "A" | "B" | "C" | "D" | null;
  onSelectDay: (day: "A" | "B" | "C" | "D") => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.sm }}
      style={{ marginBottom: spacing.md }}
    >
      {days.map((day) => {
        const isSelected = day.day === selectedDay;
        return (
          <Pressable
            key={day.id}
            onPress={() => onSelectDay(day.day)}
            style={[
              dayTabStyles.tab,
              isSelected && dayTabStyles.tabActive,
            ]}
          >
            <Text
              style={[
                dayTabStyles.tabText,
                isSelected && dayTabStyles.tabTextActive,
              ]}
            >
              Dia {day.day}
            </Text>
            <Text style={dayTabStyles.tabSub}>
              {day.exercises.length} exerc.
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const dayTabStyles = StyleSheet.create({
  tab: {
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 2,
    borderColor: colors.grayLight,
    alignItems: "center",
    minWidth: 100,
  },
  tabActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  tabText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.dark,
  },
  tabTextActive: {
    color: colors.primaryDark,
  },
  tabSub: {
    fontSize: 11,
    color: colors.gray,
    marginTop: 2,
  },
});

// ── Componente: Seletor de Plano de Treino ─────────────────────────────────

function PlanSelector({
  plans,
  selectedId,
  onSelect,
}: {
  plans: WorkoutPlan[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.sm }}
      style={{ marginBottom: spacing.md }}
    >
      {plans.map((plan) => {
        const isSelected = plan.id === selectedId;
        return (
          <Pressable
            key={plan.id}
            onPress={() => onSelect(plan.id)}
            style={[
              selectorStyles.chip,
              isSelected && selectorStyles.chipActive,
            ]}
          >
            <Text
              style={[
                selectorStyles.chipText,
                isSelected && selectorStyles.chipTextActive,
              ]}
            >
              {plan.name}
            </Text>
            <Text style={selectorStyles.chipSub}>
              {plan.total_exercises} exerc.
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const selectorStyles = StyleSheet.create({
  chip: {
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 2,
    borderColor: colors.grayLight,
    alignItems: "center",
    minWidth: 100,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  chipText: { fontSize: 15, fontWeight: "700", color: colors.dark },
  chipTextActive: { color: colors.primaryDark },
  chipSub: { fontSize: 11, color: colors.gray, marginTop: 2 },
});

// ── Tela Principal ─────────────────────────────────────────────────────────

export default function WorkoutScreen() {
  const {
    plans,
    recentWorkouts,
    loading,
    refresh,
    startWorkout,
    logSet,
    logExerciseDifficulty,
    finishWorkout,
  } = useWorkout();

  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<"A" | "B" | "C" | "D" | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showTimer, setShowTimer] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(60);
  const [refreshing, setRefreshing] = useState(false);
  const [overallDifficulty, setOverallDifficulty] = useState<
    "fácil" | "ideal" | "difícil" | null
  >(null);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? null;
  const isPeriodized = selectedPlan?.is_periodized ?? false;
  const planDays = selectedPlan?.plan_days ?? [];

  // Get exercícios para o dia selecionado ou todos se não periodizado
  const selectedDayData = isPeriodized
    ? planDays.find((pd) => pd.day === selectedDay)
    : null;

  const exercises = selectedDayData
    ? selectedDayData.exercises
    : selectedPlan?.exercises ?? [];

  const isWorkoutActive = sessionId !== null;

  // Auto-selecionar primeiro plano
  useEffect(() => {
    if (plans.length > 0 && !selectedPlanId) {
      setSelectedPlanId(plans[0].id);
    }
  }, [plans]);

  // Auto-selecionar primeiro dia se periodizado
  useEffect(() => {
    if (isPeriodized && planDays.length > 0 && !selectedDay) {
      setSelectedDay(planDays[0].day);
    }
  }, [isPeriodized, planDays]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  // ── Ações ──────────────────────────────────────────────────────────────

  const handleStartWorkout = async () => {
    if (!selectedPlanId) return;

    const planDayId = selectedDayData?.id;
    const id = await startWorkout(selectedPlanId, planDayId);

    if (id) {
      setSessionId(id);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const handleSetLogged = (
    exerciseId: string,
    setNumber: number,
    reps: number,
    weight: number,
    difficulty: "fácil" | "ideal" | "difícil"
  ) => {
    if (sessionId) {
      logSet(sessionId, exerciseId, setNumber, reps, weight, difficulty);
    }
  };

  const handleExerciseDifficulty = (
    exerciseId: string,
    difficulty: "fácil" | "ideal" | "difícil"
  ) => {
    if (sessionId) {
      logExerciseDifficulty(sessionId, exerciseId, difficulty);
    }
  };

  const handleFinishWorkout = () => {
    if (!sessionId) return;

    const doFinish = async () => {
      await finishWorkout(sessionId, exercises.length, overallDifficulty || undefined);
      const sid = sessionId;
      setSessionId(null);
      setShowTimer(false);
      setOverallDifficulty(null);

      // Navegar para resumo (se existir a rota)
      router.push({
        pathname: "/workout-summary",
        params: {
          sessionId: sid,
          planName: selectedPlan?.name ?? "Treino",
          exercisesTotal: String(exercises.length),
          durationMinutes: "0",
        },
      });
    };

    Alert.alert(
      "Finalizar treino?",
      "Tem certeza que deseja finalizar a sessão?",
      [
        { text: "Continuar", style: "cancel" },
        { text: "Finalizar", onPress: doFinish },
      ]
    );
  };

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      <Header
        title="Treinos"
        subtitle={
          isWorkoutActive
            ? "Sessão em andamento"
            : selectedPlan
              ? `Por ${selectedPlan.created_by_name}`
              : undefined
        }
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {loading ? (
          <Stack spacing="md">
            <Skeleton height={60} />
            <Skeleton height={80} />
            <Skeleton height={80} />
            <Skeleton height={80} />
          </Stack>
        ) : plans.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🏋️</Text>
            <Text style={styles.emptyTitle}>Nenhum treino cadastrado</Text>
            <Text style={styles.emptyText}>
              Peça ao seu professor para montar seu plano de treino. Ele
              aparecerá aqui automaticamente.
            </Text>
          </View>
        ) : (
          <>
            {/* Seletor de plano */}
            <PlanSelector
              plans={plans}
              selectedId={selectedPlanId}
              onSelect={setSelectedPlanId}
            />

            {/* Day tabs (se periodizado) */}
            {isPeriodized && planDays.length > 0 && (
              <DayTabs
                days={planDays}
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
              />
            )}

            {/* Timer de descanso */}
            {showTimer && (
              <RestTimer
                seconds={timerSeconds}
                onFinish={() => setShowTimer(false)}
              />
            )}

            {/* Lista de exercícios */}
            {selectedPlan && exercises.length > 0 && (
              <View style={styles.exerciseList}>
                <View style={styles.exerciseHeader}>
                  <Text style={styles.sectionTitle}>
                    {isPeriodized && selectedDay
                      ? `${selectedPlan.name} - Dia ${selectedDay}`
                      : selectedPlan.name}
                  </Text>
                  {selectedPlan.description && (
                    <Text style={styles.planDescription}>
                      {selectedPlan.description}
                    </Text>
                  )}
                </View>

                {exercises.map((exercise, index) => {
                  // Agrupar superset
                  const isSupersetGrouped =
                    exercise.superset_group !== null &&
                    exercise.superset_group !== undefined;

                  return (
                    <ExerciseCard
                      key={exercise.id}
                      exercise={exercise}
                      index={index}
                      isActive={isWorkoutActive}
                      onSetLog={(setNum, reps, weight, difficulty) =>
                        handleSetLogged(
                          exercise.id,
                          setNum,
                          reps,
                          weight,
                          difficulty
                        )
                      }
                      onExerciseDifficulty={(difficulty) =>
                        handleExerciseDifficulty(exercise.id, difficulty)
                      }
                      isSupersetGrouped={isSupersetGrouped}
                    />
                  );
                })}

                {/* Feedback geral se sessão ativa */}
                {isWorkoutActive && (
                  <View style={overallFeedbackStyles.container}>
                    <Text style={overallFeedbackStyles.label}>
                      Como foi o treino?
                    </Text>
                    <View style={overallFeedbackStyles.row}>
                      {(["fácil", "ideal", "difícil"] as const).map((diff) => (
                        <Pressable
                          key={diff}
                          onPress={() => setOverallDifficulty(diff)}
                          style={[
                            overallFeedbackStyles.btn,
                            overallDifficulty === diff &&
                              overallFeedbackStyles.btnActive,
                          ]}
                        >
                          <Text style={overallFeedbackStyles.emoji}>
                            {diff === "fácil"
                              ? "😌"
                              : diff === "ideal"
                                ? "🎯"
                                : "😤"}
                          </Text>
                          <Text
                            style={[
                              overallFeedbackStyles.btnLabel,
                              overallDifficulty === diff &&
                                overallFeedbackStyles.btnLabelActive,
                            ]}
                          >
                            {diff.charAt(0).toUpperCase() + diff.slice(1)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Botão de ação */}
            <View style={styles.actionButtons}>
              {isWorkoutActive ? (
                <Button
                  title="Finalizar Treino"
                  onPress={handleFinishWorkout}
                  variant="primary"
                  size="lg"
                />
              ) : selectedPlan ? (
                <Button
                  title="Iniciar Treino"
                  onPress={handleStartWorkout}
                  variant="primary"
                  size="lg"
                />
              ) : null}
            </View>

            {/* Últimos treinos */}
            {recentWorkouts.length > 0 && !isWorkoutActive && (
              <View style={styles.recentSection}>
                <Text style={styles.sectionTitle}>Últimos Treinos</Text>
                {recentWorkouts.slice(0, 5).map((w) => (
                  <Card key={w.id} style={styles.recentCard}>
                    <View style={styles.recentRow}>
                      <View>
                        <Text style={styles.recentName}>{w.plan_name}</Text>
                        <Text style={styles.recentDate}>
                          {new Date(w.started_at).toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Text>
                      </View>
                      <View style={styles.recentStats}>
                        <Text style={styles.recentDone}>
                          {w.exercises_done}/{w.exercises_total}
                        </Text>
                        <Badge
                          variant={w.completed_at ? "success" : "warning"}
                          label={w.completed_at ? "Completo" : "Parcial"}
                        />
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const overallFeedbackStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  btn: {
    flex: 1,
    borderWidth: 2,
    borderColor: colors.grayLight,
    borderRadius: 8,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  btnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  emoji: {
    fontSize: 28,
    marginBottom: 4,
  },
  btnLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.gray,
  },
  btnLabelActive: {
    color: colors.primaryDark,
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },
  exerciseList: { paddingHorizontal: spacing.md },
  exerciseHeader: { marginBottom: spacing.md },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  planDescription: { fontSize: 13, color: colors.gray },
  actionButtons: {
    padding: spacing.md,
    paddingTop: spacing.lg,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  emptyEmoji: { fontSize: 64, marginBottom: spacing.md },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    color: colors.gray,
    textAlign: "center",
    lineHeight: 20,
  },
  recentSection: { padding: spacing.md, marginTop: spacing.md },
  recentCard: { marginBottom: spacing.sm, padding: spacing.sm },
  recentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  recentName: { fontSize: 15, fontWeight: "600", color: colors.dark },
  recentDate: { fontSize: 12, color: colors.gray, marginTop: 2 },
  recentStats: { alignItems: "flex-end", gap: 4 },
  recentDone: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.primary,
  },
});
