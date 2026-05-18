// ============================================================================
// MITRA App — Tela: Treino em Execução (design-ref #11)
// ============================================================================
import { useMemo, useState, useEffect, useRef } from "react";
import { View, StyleSheet, Pressable, ScrollView, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Typography, Icon, Button, colors, spacing } from "@mitra/ui";
import { useWorkout } from "@/hooks/useWorkout";
import { planExercises, parseRepsTarget, type WorkoutPlanShape, type PlanExercise } from "@/lib/workout";

interface SetEntry { reps: number; kg: number; done: boolean }

export default function WorkoutLiveScreen() {
  const { sessionId, planId } = useLocalSearchParams<{ sessionId: string; planId: string }>();
  const { plans, loading, logSet, finishWorkout } = useWorkout();

  const plan = useMemo(
    () => (plans as unknown as WorkoutPlanShape[]).find((p) => p.id === planId) || null,
    [plans, planId],
  );
  const exercises = useMemo<PlanExercise[]>(() => planExercises(plan), [plan]);

  const [exIdx, setExIdx] = useState(0);
  const [sets, setSets] = useState<Record<number, SetEntry[]>>({});
  const [restLeft, setRestLeft] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const concludingRef = useRef(false);
  const [concluding, setConcluding] = useState(false);

  const current = exercises[exIdx];

  useEffect(() => {
    if (!current) return;
    setSets((prev) => {
      if (prev[exIdx]) return prev;
      const target = parseRepsTarget(current.reps) || 0;
      const baseKg = current.load_kg ?? current.previous_load?.load_kg ?? 0;
      const arr: SetEntry[] = Array.from({ length: Math.max(1, current.sets || 1) }, () => ({
        reps: target,
        kg: baseKg,
        done: false,
      }));
      return { ...prev, [exIdx]: arr };
    });
  }, [exIdx, current]);

  useEffect(() => {
    if (restLeft <= 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => setRestLeft((s) => Math.max(0, s - 1)), 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [restLeft]);

  // Cache da ficha ainda carregando (deep-link frio / cache evicted): não
  // mostrar o dead-end "sem exercícios" numa sessão que já foi iniciada.
  if (!current && loading && !plan) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.white} />
        </View>
      </SafeAreaView>
    );
  }

  if (!current) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.center}>
          <Typography variant="body" color={colors.ink30} align="center">
            Sem exercícios nesta ficha.
          </Typography>
          <View style={{ height: spacing.lg }} />
          <Button title="VOLTAR" onPress={() => router.back()} variant="ghost" />
        </View>
      </SafeAreaView>
    );
  }

  const exSets = sets[exIdx] || [];
  const nextUndone = exSets.findIndex((s) => !s.done);
  const activeSet = nextUndone === -1 ? exSets.length - 1 : nextUndone;

  const patchSet = (i: number, patch: Partial<SetEntry>) =>
    setSets((prev) => ({
      ...prev,
      [exIdx]: (prev[exIdx] || []).map((s, idx) => (idx === i ? { ...s, ...patch } : s)),
    }));

  const concludeSet = async () => {
    if (concludingRef.current) return;
    const i = activeSet;
    const s = exSets[i];
    if (!s || s.done) return;
    concludingRef.current = true;
    setConcluding(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      patchSet(i, { done: true });
      await logSet(
        String(sessionId),
        current.exercise_id,
        i + 1,
        s.reps,
        s.kg,
        "ideal",
      );
      const allDone = exSets.every((x, idx) => (idx === i ? true : x.done));
      if (allDone) {
        if (exIdx < exercises.length - 1) {
          setExIdx((n) => n + 1);
          setRestLeft(0);
        } else {
          const total = exercises.length;
          await finishWorkout(String(sessionId), total);
          router.replace({
            pathname: "/workout/complete",
            params: { sessionId: String(sessionId), planName: plan?.name ?? "", total: String(total) },
          });
        }
      } else {
        setRestLeft(current.rest_seconds || 60);
      }
    } finally {
      concludingRef.current = false;
      setConcluding(false);
    }
  };

  const goPrevExercise = () => {
    if (exIdx > 0) {
      setExIdx((n) => n - 1);
      setRestLeft(0);
    }
  };

  const focusLabel = (plan?.days?.[0]?.focus || current.exercise.muscle_group || "").toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Sair do treino">
          <Icon name="close" size={22} color={colors.white} />
        </Pressable>
        <Typography variant="label" color={colors.ink30}>
          {exIdx + 1} / {exercises.length} · {focusLabel}
        </Typography>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.progressRow}>
        {exercises.map((_, i) => (
          <View
            key={i}
            style={[styles.progressSeg, { backgroundColor: i <= exIdx ? colors.yellow : colors.ink70 }]}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Typography variant="label" color={colors.ink30}>
          EXERCÍCIO {String(exIdx + 1).padStart(2, "0")}
        </Typography>
        <Typography variant="h1" color={colors.white} style={styles.exTitle}>
          {current.exercise.name}
        </Typography>
        <Typography variant="bodySmall" color={colors.ink30} style={styles.meta}>
          Séries {current.sets}×{parseRepsTarget(current.reps) || current.reps} · Carga{" "}
          {current.load_kg ?? current.previous_load?.load_kg ?? "—"} kg · Descanso {current.rest_seconds || 60}s
        </Typography>

        <View style={styles.media}>
          {current.exercise.gif_url ? (
            <Image source={{ uri: current.exercise.gif_url }} style={styles.mediaImg} contentFit="cover" />
          ) : (
            <View style={styles.mediaPlaceholder}>
              <Icon name="dumbbell" size={40} color={colors.ink30} />
              <Typography variant="label" color={colors.ink30}>SEM VÍDEO</Typography>
            </View>
          )}
          {restLeft > 0 && (
            <View style={styles.restOverlay}>
              <Typography variant="label" color={colors.ink}>DESCANSO</Typography>
              <Typography variant="h1" color={colors.ink}>{restLeft}s</Typography>
              <Pressable onPress={() => setRestLeft(0)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Pular descanso">
                <Typography variant="bodySmall" color={colors.ink} style={styles.underline}>Pular</Typography>
              </Pressable>
            </View>
          )}
        </View>

        <Typography variant="label" color={colors.ink30} style={styles.seriesLabel}>SÉRIES</Typography>
        <View style={styles.grid}>
          {exSets.map((s, i) => {
            const active = i === activeSet && !s.done;
            return (
              <View
                key={i}
                style={[styles.cell, s.done && styles.cellDone, active && styles.cellActive]}
              >
                <Typography variant="label" color={active ? colors.ink : colors.ink30}>
                  {String(i + 1).padStart(2, "0")}
                </Typography>
                <TextInput
                  value={String(s.reps)}
                  onChangeText={(t) => patchSet(i, { reps: parseInt(t || "0", 10) || 0 })}
                  keyboardType="number-pad"
                  editable={!s.done}
                  style={[styles.cellInput, { color: active ? colors.ink : colors.white }]}
                  accessibilityLabel={`Repetições série ${i + 1}`}
                />
                <View style={styles.kgRow}>
                  <TextInput
                    value={String(s.kg)}
                    onChangeText={(t) => patchSet(i, { kg: parseInt(t || "0", 10) || 0 })}
                    keyboardType="number-pad"
                    editable={!s.done}
                    style={[styles.cellKg, { color: active ? colors.ink : colors.ink30 }]}
                    accessibilityLabel={`Carga série ${i + 1}`}
                  />
                  <Typography variant="label" color={active ? colors.ink : colors.ink30}>kg</Typography>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.actions}>
        <Pressable
          onPress={goPrevExercise}
          disabled={exIdx === 0}
          style={[styles.prevBtn, exIdx === 0 && { opacity: 0.4 }]}
          accessibilityRole="button"
          accessibilityLabel="Exercício anterior"
          hitSlop={8}
        >
          <Icon name="arrowLeft" size={20} color={colors.white} />
        </Pressable>
        <Button
          title="CONCLUIR SÉRIE"
          onPress={concludeSet}
          variant="primary"
          fullWidth
          rightIcon={<Icon name="check" size={18} color={colors.ink} />}
          accessibilityLabel="Concluir série"
          style={styles.concludeBtn}
          disabled={concluding}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  progressRow: { flexDirection: "row", gap: 4, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  progressSeg: { flex: 1, height: 4 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  exTitle: { fontSize: 38, lineHeight: 40, marginTop: spacing.xs },
  meta: { marginTop: spacing.sm },
  media: { height: 200, backgroundColor: colors.ink70, marginTop: spacing.lg, overflow: "hidden", justifyContent: "center" },
  mediaImg: { width: "100%", height: "100%" },
  mediaPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  restOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.yellow, alignItems: "center", justifyContent: "center", gap: spacing.xs },
  seriesLabel: { marginTop: spacing.xl, marginBottom: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  cell: { width: 72, padding: spacing.sm, backgroundColor: colors.ink70, alignItems: "center", gap: 4 },
  cellDone: { backgroundColor: colors.ink70, opacity: 0.5 },
  cellActive: { backgroundColor: colors.yellow },
  cellInput: { fontSize: 18, fontWeight: "700", padding: 0, textAlign: "center", minWidth: 36 },
  kgRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  cellKg: { fontSize: 13, padding: 0, textAlign: "center", minWidth: 24 },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.lg },
  prevBtn: { width: 52, height: 52, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink70 },
  concludeBtn: { flex: 1 },
  underline: { textDecorationLine: "underline" },
});
