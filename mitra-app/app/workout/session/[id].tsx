// ============================================================================
// MITRA App — Tela: Sessão de treino executada (read-only) — design-ref #75
// ============================================================================
import { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useWorkoutSession, type SessionSet } from "@/hooks/useWorkoutSession";
import { formatLoad } from "@/lib/workout";

const DIFF_PT: Record<string, string> = { fácil: "Fácil", ideal: "No ponto", difícil: "Pesado" };

export default function WorkoutSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading, error, isOffline } = useWorkoutSession(String(id));

  const groups = useMemo(() => {
    if (!session) return [];
    const map = new Map<string, SessionSet[]>();
    for (const s of session.sets || []) {
      const k = s.exercise_id;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(s);
    }
    return Array.from(map.values()).map((sets) => ({
      name: sets[0].exercise?.name ?? "Exercício",
      diff: sets.find((x) => x.difficulty)?.difficulty ?? null,
      sets: [...sets].sort((a, b) => a.set_number - b.set_number),
    }));
  }, [session]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
          <Icon name="arrowLeft" size={24} color={colors.ink} />
        </Pressable>
      </View>
      {loading && !session ? (
        <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
      ) : !session ? (
        <View style={styles.center}>
          <Typography variant="body" color={colors.ink50} align="center">
            {error ? (isOffline ? "Sem conexão." : "Sessão não encontrada.") : "Sessão não encontrada."}
          </Typography>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Typography variant="label" color={colors.ink50}>SESSÃO</Typography>
          <Typography variant="h1" color={colors.ink} style={styles.title}>
            {session.plan_day?.day_label || session.template?.name || "Treino"}
          </Typography>
          <Typography variant="body" color={colors.ink50} style={styles.sub}>
            {new Date(session.started_at).toLocaleDateString("pt-BR")}
            {session.duration_minutes != null ? ` · ${session.duration_minutes} min` : ""}
          </Typography>

          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <Typography variant="h2" color={colors.ink}>
                {session.exercises_completed != null && session.exercises_total != null
                  ? `${session.exercises_completed}/${session.exercises_total}`
                  : groups.length || "—"}
              </Typography>
              <Typography variant="label" color={colors.ink50}>EXERCÍCIOS</Typography>
            </View>
            <View style={styles.statCard}>
              <Typography variant="h2" color={colors.ink}>
                {session.duration_minutes != null ? `${session.duration_minutes}min` : "—"}
              </Typography>
              <Typography variant="label" color={colors.ink50}>DURAÇÃO</Typography>
            </View>
          </View>

          {groups.length === 0 ? (
            <View style={styles.center}>
              <Typography variant="body" color={colors.ink50} align="center">
                Nenhuma série registrada nesta sessão.
              </Typography>
            </View>
          ) : (
            groups.map((g, gi) => (
              <View key={gi} style={styles.exBlock}>
                <View style={styles.exHead}>
                  <Typography variant="body" color={colors.ink} style={styles.exName}>{g.name}</Typography>
                  {g.diff && (
                    <View style={styles.diffBadge}>
                      <Typography variant="label" color={colors.ink}>{DIFF_PT[g.diff] || g.diff}</Typography>
                    </View>
                  )}
                </View>
                <View style={styles.grid}>
                  {g.sets.map((s) => (
                    <View key={s.id} style={styles.cell}>
                      <Typography variant="label" color={colors.ink30}>{String(s.set_number).padStart(2, "0")}</Typography>
                      <Typography variant="body" color={colors.ink}>{s.reps ?? "—"}</Typography>
                      <Typography variant="label" color={colors.ink50}>{formatLoad(s.weight_kg)}</Typography>
                    </View>
                  ))}
                </View>
              </View>
            ))
          )}
          <View style={{ height: spacing.xl }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, flexGrow: 1 },
  title: { fontSize: 32, lineHeight: 34, marginTop: spacing.xs },
  sub: { marginTop: spacing.xs },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 220 },
  statGrid: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xl },
  statCard: { flex: 1, backgroundColor: colors.ink10, padding: spacing.lg, gap: spacing.xs },
  exBlock: { marginTop: spacing.xl, gap: spacing.sm },
  exHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  exName: { fontWeight: "700" },
  diffBadge: { backgroundColor: colors.yellow, paddingHorizontal: 6, paddingVertical: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  cell: { width: 64, padding: spacing.sm, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ink10, alignItems: "center", gap: 2 },
});
