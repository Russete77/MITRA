// ============================================================================
// MITRA App — Tela: Resumo Pós-Treino
// ============================================================================
import { useState, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";
import { Card, Button, Header, colors, spacing } from "@mitra/ui";

interface NewBadge {
  badge_slug: string;
  badge_name: string;
  badge_icon: string;
  xp_earned: number;
}

export default function WorkoutSummaryScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    sessionId: string;
    planName: string;
    exercisesDone: string;
    exercisesTotal: string;
    durationMinutes: string;
  }>();

  const [newBadges, setNewBadges] = useState<NewBadge[]>([]);
  const [streak, setStreak] = useState(0);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);

  const exercisesDone = parseInt(params.exercisesDone || "0");
  const exercisesTotal = parseInt(params.exercisesTotal || "0");
  const durationMinutes = parseInt(params.durationMinutes || "0");
  const caloriesEstimate = durationMinutes * 7;
  const isComplete = exercisesDone >= exercisesTotal;

  useEffect(() => {
    if (!user) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // Check for new badges
    supabase.rpc("check_and_award_badges", { p_user_id: user.id })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setNewBadges(data as NewBadge[]);
        }
      });

    // Fetch updated profile
    supabase.from("profiles")
      .select("current_streak, xp, level")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          setStreak(data.current_streak ?? 0);
          setXp(data.xp ?? 0);
          setLevel(data.level ?? 1);
        }
      });
  }, [user?.id]);

  const totalXpEarned = newBadges.reduce((sum, b) => sum + b.xp_earned, 0) + (isComplete ? 15 : 5);

  return (
    <View style={styles.container}>
      <Header title="Treino Finalizado" showBack onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.heroEmoji}>{isComplete ? "🏆" : "💪"}</Text>
          <Text style={styles.heroTitle}>
            {isComplete ? "Treino Completo!" : "Bom Trabalho!"}
          </Text>
          <Text style={styles.heroSubtitle}>
            {params.planName ?? "Treino"}
          </Text>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>{exercisesDone}/{exercisesTotal}</Text>
            <Text style={styles.statLabel}>Exercícios</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>{durationMinutes}min</Text>
            <Text style={styles.statLabel}>Duração</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>~{caloriesEstimate}</Text>
            <Text style={styles.statLabel}>Calorias</Text>
          </Card>
        </View>

        {/* Streak */}
        <Card style={styles.streakCard}>
          <Text style={styles.streakIcon}>🔥</Text>
          <View style={styles.streakInfo}>
            <Text style={styles.streakValue}>{streak} dias</Text>
            <Text style={styles.streakLabel}>Sequência atual</Text>
          </View>
        </Card>

        {/* New Badges */}
        {newBadges.length > 0 && (
          <View style={styles.badgesSection}>
            <Text style={styles.sectionTitle}>Novas Conquistas!</Text>
            {newBadges.map((badge) => (
              <Card key={badge.badge_slug} style={styles.badgeCard}>
                <Text style={styles.badgeIcon}>{badge.badge_icon}</Text>
                <View style={styles.badgeInfo}>
                  <Text style={styles.badgeName}>{badge.badge_name}</Text>
                  <Text style={styles.badgeXp}>+{badge.xp_earned} XP</Text>
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* XP Summary */}
        <Card style={styles.xpCard}>
          <Text style={styles.xpTitle}>+{totalXpEarned} XP ganhos</Text>
          <Text style={styles.xpLevel}>Nível {level} — {xp} XP total</Text>
          <View style={styles.xpBarBg}>
            <View style={[styles.xpBarFill, { width: `${(xp % 100)}%` }]} />
          </View>
        </Card>

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            title="Voltar ao Início"
            onPress={() => router.replace("/(tabs)")}
            variant="primary"
            size="lg"
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  hero: { alignItems: "center", paddingVertical: spacing.xl },
  heroEmoji: { fontSize: 72, marginBottom: spacing.sm },
  heroTitle: { fontSize: 28, fontWeight: "800", color: colors.dark },
  heroSubtitle: { fontSize: 16, color: colors.gray, marginTop: spacing.xs },
  statsGrid: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  statCard: { flex: 1, alignItems: "center", paddingVertical: spacing.md },
  statValue: { fontSize: 24, fontWeight: "800", color: colors.primary },
  statLabel: { fontSize: 11, color: colors.gray, marginTop: 4 },
  streakCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  streakIcon: { fontSize: 36, marginRight: spacing.sm },
  streakInfo: { flex: 1 },
  streakValue: { fontSize: 22, fontWeight: "800", color: colors.dark },
  streakLabel: { fontSize: 13, color: colors.gray },
  badgesSection: { marginBottom: spacing.md },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  badgeCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderColor: colors.primary,
    borderWidth: 1,
    backgroundColor: colors.primaryLight,
  },
  badgeIcon: { fontSize: 32, marginRight: spacing.sm },
  badgeInfo: { flex: 1 },
  badgeName: { fontSize: 16, fontWeight: "700", color: colors.primaryDark },
  badgeXp: { fontSize: 13, color: colors.primary, fontWeight: "600" },
  xpCard: { padding: spacing.md, marginBottom: spacing.md, alignItems: "center" },
  xpTitle: { fontSize: 18, fontWeight: "700", color: colors.primary },
  xpLevel: { fontSize: 13, color: colors.gray, marginTop: 4 },
  xpBarBg: {
    width: "100%",
    height: 8,
    backgroundColor: colors.grayLight,
    borderRadius: 4,
    marginTop: spacing.sm,
    overflow: "hidden",
  },
  xpBarFill: { height: "100%", backgroundColor: colors.primary, borderRadius: 4 },
  actions: { marginTop: spacing.md },
});
