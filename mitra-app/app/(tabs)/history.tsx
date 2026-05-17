// ============================================================================
// MITRA App — Tela: Histórico de Check-ins
// ============================================================================
// Conforme doc v4 §7.1 F2 — Histórico, streaks, frequência semanal
// ============================================================================
import { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
} from "react-native";
import { useCheckins, type CheckinEntry, type CheckinStats } from "@/hooks/useCheckins";
import {
  Card,
  Badge,
  Header,
  Skeleton,
  Stack,
  Divider,
  colors,
  spacing,
} from "@mitra/ui";

// ── Componente: Stat Card ──────────────────────────────────────────────────

function StatCard({
  value,
  label,
  color: valueColor,
}: {
  value: string | number;
  label: string;
  color?: string;
}) {
  return (
    <Card style={statStyles.card}>
      <Text style={[statStyles.value, valueColor ? { color: valueColor } : null]}>
        {value}
      </Text>
      <Text style={statStyles.label}>{label}</Text>
    </Card>
  );
}

const statStyles = StyleSheet.create({
  card: { flex: 1, alignItems: "center", paddingVertical: spacing.md },
  value: { fontSize: 28, fontWeight: "800", color: colors.primary },
  label: { fontSize: 11, color: colors.gray, marginTop: 4, textAlign: "center" },
});

// ── Componente: Barra de Frequência Semanal ────────────────────────────────

function WeeklyBar({ frequency }: { frequency: number }) {
  const maxDays = 7;
  const percentage = Math.min((frequency / maxDays) * 100, 100);
  let barColor: string = colors.error;
  if (frequency >= 3) barColor = colors.success;
  else if (frequency >= 2) barColor = colors.warning;

  return (
    <Card style={weekStyles.card}>
      <View style={weekStyles.header}>
        <Text style={weekStyles.title}>Frequência Semanal</Text>
        <Text style={[weekStyles.value, { color: barColor }]}>
          {frequency}x / semana
        </Text>
      </View>
      <View style={weekStyles.barBg}>
        <View
          style={[
            weekStyles.barFill,
            { width: `${percentage}%`, backgroundColor: barColor },
          ]}
        />
      </View>
      <View style={weekStyles.labels}>
        <Text style={weekStyles.labelText}>0</Text>
        <Text style={weekStyles.labelText}>Meta: 4x</Text>
        <Text style={weekStyles.labelText}>7</Text>
      </View>
    </Card>
  );
}

const weekStyles = StyleSheet.create({
  card: { padding: spacing.md, marginBottom: spacing.md },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  title: { fontSize: 15, fontWeight: "600", color: colors.dark },
  value: { fontSize: 16, fontWeight: "800" },
  barBg: {
    height: 10,
    backgroundColor: colors.grayLight,
    borderRadius: 5,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 5 },
  labels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  labelText: { fontSize: 10, color: colors.gray },
});

// ── Componente: Comparação Mensal ──────────────────────────────────────────

function MonthlyComparison({
  thisMonth,
  lastMonth,
}: {
  thisMonth: number;
  lastMonth: number;
}) {
  const diff = thisMonth - lastMonth;
  const diffPercent =
    lastMonth > 0 ? Math.round((diff / lastMonth) * 100) : thisMonth > 0 ? 100 : 0;
  const isPositive = diff >= 0;

  return (
    <Card style={monthStyles.card}>
      <View style={monthStyles.row}>
        <View style={monthStyles.col}>
          <Text style={monthStyles.value}>{thisMonth}</Text>
          <Text style={monthStyles.label}>Este mês</Text>
        </View>
        <View style={monthStyles.divider} />
        <View style={monthStyles.col}>
          <Text style={[monthStyles.value, { color: colors.gray }]}>
            {lastMonth}
          </Text>
          <Text style={monthStyles.label}>Mês passado</Text>
        </View>
        <View style={monthStyles.divider} />
        <View style={monthStyles.col}>
          <Text
            style={[
              monthStyles.value,
              { color: isPositive ? colors.success : colors.error },
            ]}
          >
            {isPositive ? "+" : ""}
            {diffPercent}%
          </Text>
          <Text style={monthStyles.label}>Variação</Text>
        </View>
      </View>
    </Card>
  );
}

const monthStyles = StyleSheet.create({
  card: { padding: spacing.md, marginBottom: spacing.md },
  row: { flexDirection: "row", alignItems: "center" },
  col: { flex: 1, alignItems: "center" },
  divider: { width: 1, height: 40, backgroundColor: colors.grayLight },
  value: { fontSize: 24, fontWeight: "800", color: colors.primary },
  label: { fontSize: 11, color: colors.gray, marginTop: 4 },
});

// ── Componente: Item de Check-in ───────────────────────────────────────────

function CheckinItem({ entry }: { entry: CheckinEntry }) {
  const date = new Date(entry.checked_in_at);
  const timeStr = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateStr = date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });

  const isToday =
    date.toDateString() === new Date().toDateString();

  return (
    <View style={itemStyles.container}>
      <View style={itemStyles.timeline}>
        <View
          style={[
            itemStyles.dot,
            isToday && itemStyles.dotToday,
          ]}
        />
        <View style={itemStyles.line} />
      </View>
      <View style={itemStyles.content}>
        <View style={itemStyles.row}>
          <Text style={itemStyles.gym}>{entry.gym_name}</Text>
          {isToday && <Badge variant="primary" label="Hoje" />}
        </View>
        <Text style={itemStyles.dateTime}>
          {dateStr} às {timeStr}
        </Text>
      </View>
    </View>
  );
}

const itemStyles = StyleSheet.create({
  container: { flexDirection: "row", minHeight: 60 },
  timeline: { alignItems: "center", width: 32, marginRight: spacing.sm },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.grayLight,
    borderWidth: 2,
    borderColor: colors.gray,
  },
  dotToday: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: colors.grayLight,
    marginVertical: 4,
  },
  content: {
    flex: 1,
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  gym: { fontSize: 15, fontWeight: "600", color: colors.dark },
  dateTime: { fontSize: 13, color: colors.gray, marginTop: 2 },
});

// ── Tela Principal ─────────────────────────────────────────────────────────

export default function HistoryScreen() {
  const { stats, history, loading, refresh } = useCheckins();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, []);

  const listHeader = useMemo(() => {
    if (loading) {
      return (
        <Stack spacing="md">
          <View style={styles.statsRow}>
            <Skeleton height={80} />
            <Skeleton height={80} />
          </View>
          <Skeleton height={100} />
          <Skeleton height={60} />
          <Skeleton height={60} />
          <Skeleton height={60} />
        </Stack>
      );
    }
    if (!stats) {
      return (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📊</Text>
          <Text style={styles.emptyTitle}>Sem dados ainda</Text>
          <Text style={styles.emptyStateText}>
            Faça seu primeiro check-in para ver suas estatísticas aqui.
          </Text>
        </View>
      );
    }
    return (
      <>
        {/* Streaks */}
        <View style={styles.statsRow}>
          <StatCard
            value={stats.currentStreak}
            label="Sequência Atual"
            color={stats.currentStreak >= 3 ? colors.success : colors.primary}
          />
          <StatCard
            value={stats.bestStreak}
            label="Melhor Sequência"
            color={colors.primary}
          />
        </View>

        {/* Comparação mensal */}
        <MonthlyComparison
          thisMonth={stats.thisMonth}
          lastMonth={stats.lastMonth}
        />

        {/* Frequência semanal */}
        <WeeklyBar frequency={stats.weekFrequency} />

        {/* Timeline de Check-ins */}
        <Text style={styles.sectionTitle}>Check-ins deste mês</Text>
        {history.length === 0 && (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              Nenhum check-in neste mês ainda. Vamos treinar?
            </Text>
          </Card>
        )}
      </>
    );
  }, [loading, stats, history.length]);

  return (
    <View style={styles.container}>
      <Header title="Histórico" subtitle="Seus check-ins e estatísticas" />

      <FlatList
        data={stats && history.length > 0 ? history : []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <CheckinItem entry={item} />}
        ListHeaderComponent={listHeader}
        ItemSeparatorComponent={() => <View style={{ height: 0 }} />}
        contentContainerStyle={styles.scrollContent}
        style={styles.content}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { flex: 1 },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  statsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  timelineCard: { padding: spacing.md },
  emptyCard: { padding: spacing.lg, alignItems: "center" },
  emptyText: { fontSize: 14, color: colors.gray, textAlign: "center" },
  emptyState: {
    alignItems: "center",
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  emptyEmoji: { fontSize: 64, marginBottom: spacing.md },
  emptyTitle: { fontSize: 20, fontWeight: "700", color: colors.dark },
  emptyStateText: {
    fontSize: 14,
    color: colors.gray,
    textAlign: "center",
    marginTop: spacing.sm,
  },
});
