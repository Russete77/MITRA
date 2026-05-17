// ============================================================================
// MITRA App — Tela: Conquistas e Badges
// ============================================================================
import { View, Text, StyleSheet, FlatList } from "react-native";
import { router } from "expo-router";
import { useBadges, type Badge } from "@/hooks/useBadges";
import {
  Card,
  Header,
  Skeleton,
  Stack,
  colors,
  spacing,
} from "@mitra/ui";

function BadgeCard({
  badge,
  earned,
}: {
  badge: Badge;
  earned: boolean;
}) {
  return (
    <Card
      style={[
        styles.badgeCard,
        !earned && styles.badgeCardLocked,
      ]}
    >
      <Text style={[styles.badgeIcon, !earned && styles.badgeIconLocked]}>
        {badge.icon}
      </Text>
      <View style={styles.badgeInfo}>
        <Text style={[styles.badgeName, !earned && styles.textLocked]}>
          {badge.name}
        </Text>
        <Text style={styles.badgeDesc}>{badge.description}</Text>
      </View>
      <View style={styles.badgeXp}>
        <Text style={[styles.xpText, !earned && styles.textLocked]}>
          {earned ? `+${badge.xp_reward}` : badge.xp_reward} XP
        </Text>
      </View>
    </Card>
  );
}

export default function BadgesScreen() {
  const { allBadges, earnedSlugs, stats, loading } = useBadges();

  const sorted = [...allBadges].sort((a, b) => {
    const aEarned = earnedSlugs.has(a.slug) ? 0 : 1;
    const bEarned = earnedSlugs.has(b.slug) ? 0 : 1;
    if (aEarned !== bEarned) return aEarned - bEarned;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });

  return (
    <View style={styles.container}>
      <Header title="Conquistas" showBack onBack={() => router.back()} />

      <FlatList
        data={loading ? [] : sorted}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <BadgeCard badge={item} earned={earnedSlugs.has(item.slug)} />
        )}
        ListHeaderComponent={
          loading ? (
            <Stack spacing="md">
              <Skeleton height={80} />
              <Skeleton height={60} />
              <Skeleton height={60} />
            </Stack>
          ) : (
            <View style={styles.header}>
              {/* Level & XP */}
              <Card style={styles.levelCard}>
                <View style={styles.levelRow}>
                  <View style={styles.levelBadge}>
                    <Text style={styles.levelNumber}>{stats.level}</Text>
                  </View>
                  <View style={styles.levelInfo}>
                    <Text style={styles.levelTitle}>Nível {stats.level}</Text>
                    <Text style={styles.xpTotal}>{stats.xp} XP total</Text>
                  </View>
                </View>
                <View style={styles.xpBarBg}>
                  <View
                    style={[
                      styles.xpBarFill,
                      { width: `${stats.xpProgress}%` },
                    ]}
                  />
                </View>
                <Text style={styles.xpRemaining}>
                  {stats.xpToNextLevel} XP para o nível {stats.level + 1}
                </Text>
              </Card>

              {/* Summary */}
              <Text style={styles.sectionTitle}>
                {earnedSlugs.size} de {allBadges.length} conquistas
              </Text>
            </View>
          )
        }
        contentContainerStyle={styles.scrollContent}
        style={styles.content}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { flex: 1 },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  header: { marginBottom: spacing.sm },
  levelCard: { padding: spacing.md, marginBottom: spacing.md },
  levelRow: { flexDirection: "row", alignItems: "center", marginBottom: spacing.sm },
  levelBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
  },
  levelNumber: { fontSize: 20, fontWeight: "800", color: colors.white },
  levelInfo: { flex: 1 },
  levelTitle: { fontSize: 18, fontWeight: "700", color: colors.dark },
  xpTotal: { fontSize: 13, color: colors.gray },
  xpBarBg: {
    height: 8,
    backgroundColor: colors.grayLight,
    borderRadius: 4,
    overflow: "hidden",
  },
  xpBarFill: { height: "100%", backgroundColor: colors.primary, borderRadius: 4 },
  xpRemaining: { fontSize: 12, color: colors.gray, marginTop: 4, textAlign: "right" },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  badgeCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  badgeCardLocked: { opacity: 0.5 },
  badgeIcon: { fontSize: 32, marginRight: spacing.sm },
  badgeIconLocked: { opacity: 0.4 },
  badgeInfo: { flex: 1 },
  badgeName: { fontSize: 15, fontWeight: "700", color: colors.dark },
  badgeDesc: { fontSize: 12, color: colors.gray, marginTop: 2 },
  textLocked: { color: colors.gray },
  badgeXp: { marginLeft: spacing.sm },
  xpText: { fontSize: 13, fontWeight: "700", color: colors.primary },
});
