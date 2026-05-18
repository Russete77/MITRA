// ============================================================================
// MITRA App — Tela: Detalhe de PR (design-ref #57)
// ============================================================================
import { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, LineChart, colors, spacing } from "@mitra/ui";
import { usePrDetail } from "@/hooks/usePrDetail";
import { formatLoad, prDelta } from "@/lib/workout";

export default function PrDetailScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const { pr, loading, error, isOffline } = usePrDetail(String(exerciseId));

  const chartData = useMemo(
    () => (pr?.progression ?? []).map((p) => p.load_kg ?? 0),
    [pr],
  );
  const markers = useMemo(
    () => (pr?.progression ?? []).map((p, i) => (p.is_pr ? i : -1)).filter((i) => i >= 0),
    [pr],
  );
  const delta = pr ? prDelta(pr.current, pr.previous) : null;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
          <Icon name="arrowLeft" size={24} color={colors.white} />
        </Pressable>
      </View>
      {loading && !pr ? (
        <View style={styles.center}><ActivityIndicator color={colors.white} /></View>
      ) : !pr || pr.current == null ? (
        <View style={styles.center}>
          <Icon name="trophy" size={36} color={colors.ink30} />
          <Typography variant="body" color={colors.ink30} align="center" style={{ marginTop: spacing.md }}>
            {error ? (isOffline ? "Sem conexão." : "Não foi possível carregar.") : "Sem PR registrado para este exercício."}
          </Typography>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Typography variant="label" color={colors.ink30}>RECORDE PESSOAL</Typography>
          <Typography variant="body" color={colors.ink30} style={styles.exName}>
            {pr.exercise?.name ?? "Exercício"}
          </Typography>
          <Typography variant="h1" color={colors.yellow} style={styles.bigPr}>
            {formatLoad(pr.current)}
          </Typography>

          <View style={styles.chartWrap}>
            <LineChart data={chartData} width={300} height={140} color={colors.white} markers={markers} />
            <Typography variant="label" color={colors.ink30} align="center" style={{ marginTop: spacing.sm }}>
              ÚLTIMOS 12 MESES
            </Typography>
          </View>

          <View style={styles.row3}>
            <View style={styles.cell}>
              <Typography variant="label" color={colors.ink30}>ATUAL</Typography>
              <Typography variant="body" color={colors.white}>{formatLoad(pr.current)}</Typography>
            </View>
            <View style={styles.cell}>
              <Typography variant="label" color={colors.ink30}>ANTERIOR</Typography>
              <Typography variant="body" color={colors.white}>{formatLoad(pr.previous)}</Typography>
            </View>
            <View style={styles.cell}>
              <Typography variant="label" color={colors.ink30}>EVOLUÇÃO</Typography>
              <Typography variant="body" color={delta != null && delta >= 0 ? colors.success : colors.white}>
                {delta == null ? "—" : `${delta >= 0 ? "+" : ""}${delta} kg`}
              </Typography>
            </View>
          </View>
          <View style={{ height: spacing.xl }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 240 },
  exName: { marginTop: spacing.xs },
  bigPr: { fontSize: 56, lineHeight: 58, marginTop: spacing.sm },
  chartWrap: { marginTop: spacing.xl, alignItems: "center" },
  row3: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xl },
  cell: { flex: 1, backgroundColor: colors.ink70, padding: spacing.lg, gap: spacing.xs },
});
