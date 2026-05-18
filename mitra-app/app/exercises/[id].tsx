// ============================================================================
// MITRA App — Tela: Histórico de carga de 1 exercício (design-ref #78)
// ============================================================================
import { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, LineChart, colors, spacing } from "@mitra/ui";
import { useExerciseHistory } from "@/hooks/useExerciseHistory";
import { formatLoad } from "@/lib/workout";

export default function ExerciseHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { points, name, loading, error, isOffline } = useExerciseHistory(String(id));

  const chartData = useMemo(
    () => points.map((p) => p.load_kg ?? 0),
    [points],
  );
  const markers = useMemo(
    () => points.map((p, i) => (p.is_pr ? i : -1)).filter((i) => i >= 0),
    [points],
  );
  const record = useMemo(
    () => points.reduce((m, p) => Math.max(m, p.load_kg ?? 0), 0),
    [points],
  );
  // Agrupa por sessão (mais recente primeiro)
  const sessions = useMemo(() => {
    const map = new Map<string, typeof points>();
    for (const p of points) {
      const k = p.session_id || p.performed_at;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(p);
    }
    return Array.from(map.entries())
      .map(([sid, ps]) => ({ sid, ps, when: ps[0].performed_at, pr: ps.some((x) => x.is_pr) }))
      .sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime());
  }, [points]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
          <Icon name="arrowLeft" size={24} color={colors.ink} />
        </Pressable>
      </View>
      {loading && points.length === 0 ? (
        <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Typography variant="label" color={colors.ink50}>HISTÓRICO DE CARGA</Typography>
          <Typography variant="h1" color={colors.ink} style={styles.title}>{name}</Typography>

          {points.length === 0 ? (
            <View style={styles.center}>
              <Icon name="chart" size={36} color={colors.ink30} />
              <Typography variant="body" color={colors.ink50} align="center" style={{ marginTop: spacing.md }}>
                {error ? (isOffline ? "Sem conexão." : "Não foi possível carregar.") : "Você ainda não treinou este exercício."}
              </Typography>
            </View>
          ) : (
            <>
              <View style={styles.recordCard}>
                <Typography variant="label" color={colors.ink50}>RECORDE</Typography>
                <Typography variant="h1" color={colors.ink}>{formatLoad(record)}</Typography>
              </View>

              <View style={styles.chartWrap}>
                <LineChart data={chartData} width={300} height={120} markers={markers} />
              </View>

              <Typography variant="label" color={colors.ink50} style={styles.sectionLabel}>
                ÚLTIMAS SESSÕES · {sessions.length}
              </Typography>
              {sessions.map((s) => (
                <Pressable
                  key={s.sid}
                  disabled={!s.ps[0].session_id}
                  onPress={() =>
                    s.ps[0].session_id &&
                    router.push({ pathname: "/workout/session/[id]", params: { id: s.ps[0].session_id } })
                  }
                  style={styles.sessionRow}
                  accessibilityRole="button"
                  accessibilityLabel={`Sessão de ${new Date(s.when).toLocaleDateString("pt-BR")}`}
                >
                  <View style={styles.sessionInfo}>
                    <View style={styles.sessionTop}>
                      <Typography variant="body" color={colors.ink}>
                        {new Date(s.when).toLocaleDateString("pt-BR")}
                      </Typography>
                      {s.pr && (
                        <View style={styles.prBadge}>
                          <Typography variant="label" color={colors.ink}>NOVO PR</Typography>
                        </View>
                      )}
                    </View>
                    <Typography variant="bodySmall" color={colors.ink50}>
                      {s.ps.map((p) => `${p.reps_completed ?? "—"}×${formatLoad(p.load_kg)}`).join("  ·  ")}
                    </Typography>
                  </View>
                  {s.ps[0].session_id && <Icon name="arrow" size={16} color={colors.ink30} />}
                </Pressable>
              ))}
            </>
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 220 },
  recordCard: { backgroundColor: colors.ink10, padding: spacing.lg, marginTop: spacing.lg, gap: spacing.xs },
  chartWrap: { marginTop: spacing.lg, alignItems: "center" },
  sectionLabel: { marginTop: spacing.xl, marginBottom: spacing.sm },
  sessionRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.ink10 },
  sessionInfo: { flex: 1, gap: 4 },
  sessionTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  prBadge: { backgroundColor: colors.yellow, paddingHorizontal: 6, paddingVertical: 1 },
});
