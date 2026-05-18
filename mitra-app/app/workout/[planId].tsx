// ============================================================================
// MITRA App — Tela: Detalhe da Ficha (design-ref #26)
// ============================================================================
import { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, Button, colors, spacing } from "@mitra/ui";
import { useWorkout } from "@/hooks/useWorkout";
import { planExercises, estimateMinutes, formatLoad, type WorkoutPlanShape } from "@/lib/workout";

export default function WorkoutDetailScreen() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  const { plans, loading, startWorkout } = useWorkout();

  const plan = useMemo(
    () => (plans as unknown as WorkoutPlanShape[]).find((p) => p.id === planId) || null,
    [plans, planId],
  );
  const exercises = useMemo(() => planExercises(plan), [plan]);
  const minutes = useMemo(() => estimateMinutes(exercises), [exercises]);

  const onStart = async () => {
    if (!plan) return;
    const dayId = plan.days && plan.days.length > 0 ? plan.days[0].id : undefined;
    const sessionId = await startWorkout(plan.id, dayId);
    if (sessionId) {
      // TODO(AA1a-T3): remover o cast quando a rota /workout/live for registrada
      router.push({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        pathname: "/workout/live" as any,
        params: { sessionId, planId: plan.id },
      });
    }
  };

  if (loading && !plan) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
      </SafeAreaView>
    );
  }
  if (!plan) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
            <Icon name="arrowLeft" size={24} color={colors.ink} />
          </Pressable>
        </View>
        <View style={styles.center}>
          <Typography variant="body" color={colors.ink50} align="center">
            Ficha não encontrada.
          </Typography>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero escuro */}
        <View style={styles.hero}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar" style={styles.heroBack}>
            <Icon name="close" size={22} color={colors.white} />
          </Pressable>
          <View style={styles.tag}>
            <Typography variant="label" color={colors.ink}>{plan.name?.toUpperCase()}</Typography>
          </View>
          <Typography variant="h1" color={colors.white} style={styles.heroTitle}>
            {exercises.length} exercícios.{"\n"}~{minutes} min.
          </Typography>
          <View style={styles.statRow}>
            <View style={styles.statCell}>
              <Typography variant="label" color={colors.ink30}>FOCO</Typography>
              <Typography variant="body" color={colors.white}>{plan.goal || plan.periodization || "Geral"}</Typography>
            </View>
            <View style={styles.statCell}>
              <Typography variant="label" color={colors.ink30}>EXERCÍCIOS</Typography>
              <Typography variant="body" color={colors.white}>{exercises.length}</Typography>
            </View>
            <View style={styles.statCell}>
              <Typography variant="label" color={colors.ink30}>DESCANSO</Typography>
              <Typography variant="body" color={colors.white}>
                {exercises[0]?.rest_seconds ? `${exercises[0].rest_seconds}s` : "—"}
              </Typography>
            </View>
          </View>
        </View>

        {/* Lista */}
        <View style={styles.listHeaderRow}>
          <Typography variant="label" color={colors.ink50}>EXERCÍCIOS</Typography>
          <Pressable
            onPress={() => router.push({ pathname: "/chat/[kind]", params: { kind: "coach" } })}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Pedir ajuste ao coach"
          >
            <Typography variant="bodySmall" color={colors.ink} style={styles.underline}>Pedir ajuste</Typography>
          </Pressable>
        </View>

        {exercises.map((e, i) => (
          <View key={e.id} style={styles.exRow}>
            <Typography variant="label" color={colors.ink30} style={styles.exNum}>
              {String(i + 1).padStart(2, "0")}
            </Typography>
            <View style={styles.exInfo}>
              <Typography variant="body" color={colors.ink}>{e.exercise.name}</Typography>
              <Typography variant="bodySmall" color={colors.ink50}>
                {e.sets} × {e.reps} · {formatLoad(e.load_kg ?? e.previous_load?.load_kg ?? null)}
              </Typography>
            </View>
            <Icon name="play" size={18} color={colors.ink30} />
          </View>
        ))}
        <View style={{ height: spacing["2xl"] }} />
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="INICIAR TREINO"
          onPress={onStart}
          variant="secondary"
          fullWidth
          rightIcon={<Icon name="arrow" size={18} color={colors.white} />}
          accessibilityLabel="Iniciar treino"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  scroll: { paddingBottom: spacing.xl },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  hero: { backgroundColor: colors.ink, padding: spacing.lg, paddingTop: spacing.xl },
  heroBack: { alignSelf: "flex-start", marginBottom: spacing.md },
  tag: { alignSelf: "flex-start", backgroundColor: colors.yellow, paddingHorizontal: spacing.sm, paddingVertical: 2, marginBottom: spacing.md },
  heroTitle: { fontSize: 34, lineHeight: 38 },
  statRow: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.xl },
  statCell: { gap: 2 },
  listHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: spacing.lg },
  underline: { textDecorationLine: "underline", fontWeight: "700" },
  exRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.ink10 },
  exNum: { width: 24 },
  exInfo: { flex: 1, gap: 2 },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.ink10 },
});
