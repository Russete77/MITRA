// ============================================================================
// MITRA App — Tela: Evolução do Treino
// ============================================================================
// Mostra evolução de carga, PRs, estatísticas e frequência de treinos
// ============================================================================
import { useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from "react-native";
import { useEvolution, type PersonalRecord, type EvolutionData } from "@/hooks/useEvolution";
import {
  Card,
  Badge,
  Header,
  Skeleton,
  Stack,
  colors,
  spacing,
} from "@mitra/ui";

// ── Componente: Card de Métrica ────────────────────────────────────────────

function MetricCard({
  label,
  value,
  unit,
  emoji,
}: {
  label: string;
  value: number;
  unit: string;
  emoji: string;
}) {
  return (
    <Card style={metricStyles.container}>
      <View style={metricStyles.content}>
        <Text style={metricStyles.emoji}>{emoji}</Text>
        <View style={metricStyles.text}>
          <Text style={metricStyles.label}>{label}</Text>
          <Text style={metricStyles.value}>
            {value}
            <Text style={metricStyles.unit}> {unit}</Text>
          </Text>
        </View>
      </View>
    </Card>
  );
}

const metricStyles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.white,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  emoji: {
    fontSize: 36,
  },
  text: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    color: colors.gray,
    marginBottom: 2,
  },
  value: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.primary,
  },
  unit: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.gray,
  },
});

// ── Componente: Gráfico de Progressão de Carga ──────────────────────────────

function LoadProgressionChart({
  data,
}: {
  data: EvolutionData["load_progression"];
}) {
  const maxImprovement = Math.max(...data.map((d) => d.improvement_percent));

  return (
    <View style={progressionStyles.container}>
      <Text style={progressionStyles.title}>Progressão de Carga</Text>
      <View style={progressionStyles.list}>
        {data.slice(0, 5).map((item) => {
          const barWidth = (item.improvement_percent / (maxImprovement || 1)) * 100;

          return (
            <View key={item.exercise_id} style={progressionStyles.item}>
              <Text style={progressionStyles.exerciseName}>
                {item.exercise_name}
              </Text>
              <View style={progressionStyles.values}>
                <Text style={progressionStyles.load}>
                  {item.previous_load}kg → {item.current_load}kg
                </Text>
                <Text
                  style={[
                    progressionStyles.improvement,
                    item.improvement_percent >= 0 &&
                      progressionStyles.improvementPositive,
                  ]}
                >
                  +{item.improvement_percent.toFixed(0)}%
                </Text>
              </View>
              <View style={progressionStyles.barBg}>
                <View
                  style={[
                    progressionStyles.barFill,
                    { width: `${Math.max(5, barWidth)}%` },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const progressionStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
  item: {
    gap: spacing.xs,
  },
  exerciseName: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.dark,
  },
  values: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  load: {
    fontSize: 12,
    color: colors.gray,
  },
  improvement: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.gray,
  },
  improvementPositive: {
    color: colors.success,
  },
  barBg: {
    width: "100%",
    height: 8,
    backgroundColor: colors.grayLight,
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
});

// ── Componente: Parede de Recordes ─────────────────────────────────────────

function PRWall({
  prs,
}: {
  prs: PersonalRecord[];
}) {
  const sortedPRs = useMemo(() => {
    return [...prs].sort(
      (a, b) =>
        new Date(b.achieved_at).getTime() - new Date(a.achieved_at).getTime()
    );
  }, [prs]);

  return (
    <View style={prWallStyles.container}>
      <Text style={prWallStyles.title}>Recordes Pessoais</Text>
      <View style={prWallStyles.list}>
        {sortedPRs.length === 0 ? (
          <Text style={prWallStyles.emptyText}>
            Nenhum recorde registrado ainda
          </Text>
        ) : (
          sortedPRs.map((pr) => (
            <Card key={pr.id} style={prWallStyles.card}>
              <View style={prWallStyles.prRow}>
                <View style={prWallStyles.prInfo}>
                  <Text style={prWallStyles.prExercise}>{pr.exercise_name}</Text>
                  <View style={prWallStyles.prDetails}>
                    <Text style={prWallStyles.prLoad}>
                      {pr.weight_kg}kg × {pr.reps}
                    </Text>
                    <Text style={prWallStyles.prDate}>
                      {new Date(pr.achieved_at).toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "short",
                        year: "2-digit",
                      })}
                    </Text>
                  </View>
                </View>
                <Badge
                  variant="primary"
                  label={pr.muscle_group}
                />
              </View>
            </Card>
          ))
        )}
      </View>
    </View>
  );
}

const prWallStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
  emptyText: {
    fontSize: 13,
    color: colors.gray,
    textAlign: "center",
    paddingVertical: spacing.lg,
  },
  card: {
    padding: spacing.md,
    backgroundColor: colors.white,
  },
  prRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  prInfo: {
    flex: 1,
  },
  prExercise: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  prDetails: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center",
  },
  prLoad: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 4,
  },
  prDate: {
    fontSize: 12,
    color: colors.gray,
  },
});

// ── Componente: Frequência Semanal ──────────────────────────────────────────

function WeeklyFrequency({
  data,
}: {
  data: EvolutionData["weekly_frequency"];
}) {
  const maxSessions = Math.max(...data.map((d) => d.sessions_count), 7);

  return (
    <View style={frequencyStyles.container}>
      <Text style={frequencyStyles.title}>Frequência Semanal</Text>
      <View style={frequencyStyles.grid}>
        {data.slice(-4).map((week, idx) => {
          const barHeight =
            (week.sessions_count / maxSessions) * 100 || 10;

          return (
            <View key={idx} style={frequencyStyles.bar}>
              <View
                style={[
                  frequencyStyles.barFill,
                  { height: `${barHeight}%` },
                ]}
              />
              <Text style={frequencyStyles.barLabel}>S{week.week}</Text>
              <Text style={frequencyStyles.barValue}>
                {week.sessions_count}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const frequencyStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.md,
  },
  grid: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.md,
    justifyContent: "space-around",
    height: 150,
  },
  bar: {
    flex: 1,
    alignItems: "center",
    gap: spacing.xs,
  },
  barFill: {
    width: "100%",
    backgroundColor: colors.primary,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    minHeight: 8,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.gray,
  },
  barValue: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.dark,
  },
});

// ── Tela Principal ─────────────────────────────────────────────────────────

export default function EvolutionScreen() {
  const { evolution, prs, loading, refresh } = useEvolution();

  const onRefresh = useCallback(async () => {
    await refresh();
  }, [refresh]);

  return (
    <View style={styles.container}>
      <Header
        title="Evolução"
        subtitle="Acompanhe seu progresso"
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {loading && !evolution ? (
          <Stack spacing="md">
            <Skeleton height={90} />
            <Skeleton height={90} />
            <Skeleton height={90} />
            <Skeleton height={90} />
          </Stack>
        ) : evolution ? (
          <>
            {/* Cards de métricas resumidas */}
            <View style={styles.metricsSection}>
              <MetricCard
                emoji="🏆"
                label="Sessões (30 dias)"
                value={evolution.total_sessions_30d}
                unit="treinos"
              />
              <MetricCard
                emoji="⭐"
                label="Recordes Pessoais"
                value={evolution.total_prs}
                unit="PRs"
              />
              <MetricCard
                emoji="🔥"
                label="Sequência Atual"
                value={evolution.current_streak}
                unit="dias"
              />
              <MetricCard
                emoji="📈"
                label="Frequência Semanal"
                value={evolution.avg_sessions_per_week}
                unit="sessões/sem"
              />
            </View>

            {/* Progressão de Carga */}
            {evolution.load_progression.length > 0 && (
              <View style={styles.section}>
                <LoadProgressionChart
                  data={evolution.load_progression}
                />
              </View>
            )}

            {/* Frequência Semanal */}
            {evolution.weekly_frequency.length > 0 && (
              <View style={styles.section}>
                <WeeklyFrequency
                  data={evolution.weekly_frequency}
                />
              </View>
            )}

            {/* Parede de PRs */}
            <View style={styles.section}>
              <PRWall prs={prs} />
            </View>
          </>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📊</Text>
            <Text style={styles.emptyTitle}>Sem dados de evolução</Text>
            <Text style={styles.emptyText}>
              Comece a registrar seus treinos para ver o progresso aqui.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
  },
  metricsSection: {
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  section: {
    marginBottom: spacing.md,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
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
});
