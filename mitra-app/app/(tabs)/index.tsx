// ============================================================================
// MITRA App — Tela: Home (Dashboard do Aluno) — MITRA Design v2
// ============================================================================
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { useState, useCallback } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useProfile } from "@/hooks/useProfile";
import { useCheckins } from "@/hooks/useCheckins";
import { useWorkout } from "@/hooks/useWorkout";
import { useClasses } from "@/hooks/useClasses";
import { useThreads } from "@/hooks/useThreads";
import {
  Button,
  Typography,
  Icon,
  colors,
  spacing,
} from "@mitra/ui";

// ── Date helpers ─────────────────────────────────────────────────────────────

const DAYS_PT = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"] as const;
const MONTHS_PT = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
] as const;

function buildDateLabel(): string {
  const now = new Date();
  const day = DAYS_PT[now.getDay()];
  const date = now.getDate();
  const month = MONTHS_PT[now.getMonth()];
  return `${day}, ${date} ${month}`;
}

// ── Screen ───────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const { profile, isLoading: profileLoading, refetch: refetchProfile } = useProfile();
  const { stats, loading: checkinsLoading, refresh: refreshCheckins } = useCheckins();
  const { plans, loading: workoutLoading, refresh: refreshWorkout } = useWorkout();
  const { schedules, loading: classesLoading, refresh: refreshClasses } = useClasses();
  const { coach: coachThread, refresh: refreshThreads } = useThreads();

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refetchProfile(),
      refreshCheckins(),
      refreshWorkout(),
      refreshClasses(),
      refreshThreads(),
    ]);
    setRefreshing(false);
  }, [refetchProfile, refreshCheckins, refreshWorkout, refreshClasses, refreshThreads]);

  // Derived values
  const firstName = profile?.full_name?.split(" ")[0] ?? "Atleta";
  const dateLabel = buildDateLabel();

  const heroPlan = plans[0] ?? null;
  const heroExerciseCount =
    heroPlan?.plan_days?.[0]?.exercises?.length ??
    heroPlan?.exercises?.length ??
    0;
  const hasHero = heroPlan !== null;

  const visibleSchedules = schedules.slice(0, 5);
  const hasSchedules = schedules.length > 0;

  // Show a centred spinner while the very first profile load is in flight
  const initialLoading = profileLoading && !profile;

  if (initialLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerFill}>
          <ActivityIndicator size="large" color={colors.ink} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.ink}
          />
        }
      >
        {/* ── Header row ─────────────────────────────────────── */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Typography variant="h1" color={colors.ink} style={styles.greeting}>
              Oi, {firstName}.
            </Typography>
            <Typography variant="label" color={colors.ink50} style={styles.dateLabel}>
              {dateLabel}
            </Typography>
          </View>
          <Pressable
            onPress={() => router.push("/settings/notifications")}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Notificações"
            style={styles.bellBtn}
          >
            <Icon name="bell" size={24} color={colors.ink} />
          </Pressable>
        </View>

        {/* ── Hero card — treino do dia ───────────────────────── */}
        <View style={styles.heroCard}>
          {/* Tag */}
          <View style={styles.heroTag}>
            <Typography variant="label" color={colors.ink} style={styles.heroTagText}>
              HOJE
            </Typography>
          </View>

          {hasHero ? (
            <>
              <Typography variant="h2" color={colors.white} style={styles.heroTitle}>
                {heroPlan.name}
              </Typography>
              <Typography
                variant="bodySmall"
                color={colors.ink30}
                style={styles.heroMeta}
              >
                {heroExerciseCount} exercícios · Coach
              </Typography>

              <View style={styles.heroButtons}>
                <Button
                  title="INICIAR TREINO"
                  variant="primary"
                  onPress={() => router.push("/(tabs)/workout")}
                  accessibilityLabel="Iniciar treino"
                  style={styles.heroCtaBtn}
                />
                <Button
                  title="Trocar"
                  variant="ghost"
                  onPress={() => router.push("/(tabs)/plans")}
                  accessibilityLabel="Trocar plano de treino"
                  style={styles.heroGhostBtn}
                />
              </View>
            </>
          ) : workoutLoading ? (
            <ActivityIndicator size="small" color={colors.white} style={styles.heroLoader} />
          ) : (
            <>
              <Typography variant="h2" color={colors.white} style={styles.heroTitle}>
                Sem ficha ainda
              </Typography>
              <Typography
                variant="bodySmall"
                color={colors.ink30}
                style={styles.heroMeta}
              >
                Fale com a recepção para montar seu treino
              </Typography>
            </>
          )}
        </View>

        {/* ── Quick stats ─────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Typography variant="h1" color={colors.ink} style={styles.statNumber}>
              {stats.thisMonth}
            </Typography>
            <Typography variant="label" color={colors.ink50} style={styles.statLabel}>
              TREINOS
            </Typography>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Typography variant="h1" color={colors.ink} style={styles.statNumber}>
              {stats.currentStreak}
            </Typography>
            <Typography variant="label" color={colors.ink50} style={styles.statLabel}>
              SEQUÊNCIA
            </Typography>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Typography variant="h1" color={colors.ink} style={styles.statNumber}>
              {stats.bestStreak}
            </Typography>
            <Typography variant="label" color={colors.ink50} style={styles.statLabel}>
              RECORDE
            </Typography>
          </View>
        </View>

        {/* ── Coach card ──────────────────────────────────────── */}
        <Pressable
          style={styles.coachCard}
          onPress={() => router.push({ pathname: "/chat/[kind]", params: { kind: "coach" } })}
          accessibilityRole="button"
          accessibilityLabel="Abrir conversa com o coach"
        >
          <View style={styles.coachHeaderRow}>
            <Typography variant="h2" color={colors.ink} style={styles.coachHeading}>
              Seu coach
            </Typography>
            {coachThread && coachThread.unread > 0 && (
              <View style={styles.coachBadge}>
                <Typography variant="label" color={colors.white}>
                  {coachThread.unread}
                </Typography>
              </View>
            )}
          </View>
          <Typography
            variant="body"
            color={colors.ink70}
            style={styles.coachBody}
            numberOfLines={1}
          >
            {coachThread?.last_message_preview || "Fale com seu coach quando quiser."}
          </Typography>
          <View style={styles.coachCta}>
            <Typography variant="label" color={colors.ink}>
              ABRIR CONVERSA
            </Typography>
            <Icon name="arrow" size={16} color={colors.ink} />
          </View>
        </Pressable>

        {/* ── Aulas da semana ─────────────────────────────────── */}
        {hasSchedules && (
          <View style={styles.classesSection}>
            <Typography variant="label" color={colors.ink50} style={styles.sectionTitle}>
              AULAS DA SEMANA
            </Typography>
            {visibleSchedules.map((s) => (
              <View key={s.id} style={styles.classRow}>
                <View style={styles.classDayBadge}>
                  <Typography variant="label" color={colors.ink} style={styles.classDayText}>
                    {DAYS_PT[s.day_of_week]}
                  </Typography>
                </View>
                <View style={styles.classInfo}>
                  <Typography variant="body" color={colors.ink} style={styles.className}>
                    {s.class_name}
                  </Typography>
                  <Typography variant="bodySmall" color={colors.ink50}>
                    {s.instructor_name}
                  </Typography>
                </View>
                <Typography variant="label" color={colors.ink50} style={styles.classTime}>
                  {s.start_time?.slice(0, 5) ?? ""}
                </Typography>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing["2xl"],
    gap: spacing.xl,
  },
  centerFill: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  // Header
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 34,
    lineHeight: 38,
  },
  dateLabel: {
    marginTop: spacing.xs,
    letterSpacing: 1.5,
  },
  bellBtn: {
    paddingTop: spacing.xs,
    paddingLeft: spacing.sm,
  },

  // Hero card
  heroCard: {
    backgroundColor: colors.ink,
    padding: spacing.xl,
    borderRadius: 0,
  },
  heroTag: {
    alignSelf: "flex-start",
    backgroundColor: colors.yellow,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginBottom: spacing.md,
  },
  heroTagText: {
    letterSpacing: 1.5,
    fontSize: 11,
  },
  heroTitle: {
    color: colors.white,
    marginBottom: spacing.sm,
  },
  heroMeta: {
    marginBottom: spacing.xl,
  },
  heroButtons: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center",
  },
  heroCtaBtn: {
    flex: 1,
  },
  heroGhostBtn: {
    // ghost sits beside CTA
  },
  heroLoader: {
    marginTop: spacing.md,
  },

  // Stats
  statsRow: {
    flexDirection: "row",
    backgroundColor: colors.white,
    padding: spacing.lg,
    alignItems: "center",
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: colors.ink10,
  },
  statNumber: {
    fontSize: 32,
    lineHeight: 36,
  },
  statLabel: {
    marginTop: spacing.xs,
    letterSpacing: 1.5,
    fontSize: 10,
  },

  // Coach card
  coachCard: {
    backgroundColor: colors.yellow,
    padding: spacing.xl,
    borderRadius: 0,
  },
  coachHeading: {
    marginBottom: spacing.sm,
  },
  coachBody: {
    marginBottom: spacing.lg,
    lineHeight: 22,
  },
  coachHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  // badge de notificação arredondado — exceção intencional ao DS quadrado
  coachBadge: {
    backgroundColor: colors.ink,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  coachCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },

  // Classes section
  classesSection: {
    gap: spacing.sm,
  },
  sectionTitle: {
    letterSpacing: 2,
    marginBottom: spacing.xs,
  },
  classRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink10,
    gap: spacing.md,
  },
  classDayBadge: {
    width: 40,
    alignItems: "center",
  },
  classDayText: {
    letterSpacing: 1,
    fontSize: 10,
  },
  classInfo: {
    flex: 1,
    gap: spacing.xs,
  },
  className: {
    fontWeight: "600",
  },
  classTime: {
    letterSpacing: 1,
  },
});
