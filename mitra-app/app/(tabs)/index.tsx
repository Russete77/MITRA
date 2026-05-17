// ============================================================================
// MITRA App — Tela: Home (Dashboard do Aluno)
// ============================================================================
import { View, Text, StyleSheet, ScrollView, RefreshControl, Pressable } from "react-native";
import { useState, useCallback } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/hooks/useProfile";
import { useOccupancy } from "@/hooks/useOccupancy";
import { useUpsell } from "@/hooks/useUpsell";
import { router } from "expo-router";
import {
  Card,
  OccupancyBar,
  Typography,
  Stack,
  CheckinCard,
  Header,
  Skeleton,
  colors,
  spacing,
} from "@mitra/ui";

export default function HomeScreen() {
  const { user } = useAuth();
  const { profile, isLoading: profileLoading, refetch: refetchProfile } = useProfile();
  const { gyms, loading: occupancyLoading, refresh: refreshOccupancy } = useOccupancy();
  const { recommendations } = useUpsell();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchProfile(), refreshOccupancy()]);
    setRefreshing(false);
  }, []);

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
  };

  return (
    <View style={styles.container}>
      <Header
        title="MITRA"
        subtitle={profile ? `${greeting()}, ${profile.full_name.split(" ")[0]}` : ""}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        <Stack spacing="lg">
          {/* Ocupação em Tempo Real */}
          <View>
            <Text style={styles.sectionTitle}>Ocupação Agora</Text>
            {occupancyLoading ? (
              <Skeleton height={80} />
            ) : (
              gyms.map((gym) => (
                <Card key={gym.gym_id} style={styles.occupancyCard}>
                  <Text style={styles.gymName}>{gym.gym_name}</Text>
                  <OccupancyBar
                    current={gym.current_count}
                    capacity={gym.max_capacity}
                    level={gym.level}
                  />
                  <Text style={styles.occupancyText}>
                    {gym.current_count}/{gym.max_capacity} pessoas ({gym.percentage}%)
                  </Text>
                </Card>
              ))
            )}
          </View>

          {/* Estatísticas do Aluno */}
          <View>
            <Text style={styles.sectionTitle}>Seus Números</Text>
            {profileLoading ? (
              <Skeleton height={120} />
            ) : profile ? (
              <View style={styles.statsGrid}>
                <Card style={styles.statCard}>
                  <Text style={styles.statNumber}>{profile.total_checkins}</Text>
                  <Text style={styles.statLabel}>Check-ins</Text>
                </Card>
                <Card style={styles.statCard}>
                  <Text style={styles.statNumber}>{profile.current_streak}</Text>
                  <Text style={styles.statLabel}>Sequência</Text>
                </Card>
                <Card style={styles.statCard}>
                  <Text style={styles.statNumber}>{profile.longest_streak}</Text>
                  <Text style={styles.statLabel}>Recorde</Text>
                </Card>
              </View>
            ) : null}
          </View>

          {/* Smart Upsell */}
          {recommendations.length > 0 && (
            <View>
              {recommendations.map((rec, i) => (
                <Pressable
                  key={i}
                  onPress={() => router.push("/(tabs)/plans")}
                >
                  <Card style={styles.upsellCard}>
                    <Text style={styles.upsellBadge}>
                      {rec.upsell_type === "multi_gym" ? "🏢" : rec.upsell_type === "special_classes" ? "🧘" : "⭐"} UPGRADE
                    </Text>
                    <Text style={styles.upsellText}>{rec.reason}</Text>
                    <View style={styles.upsellFooter}>
                      <Text style={styles.upsellPrice}>
                        +R$ {rec.price_diff.toFixed(2)}/mês
                      </Text>
                      <Text style={styles.upsellCta}>Ver planos →</Text>
                    </View>
                  </Card>
                </Pressable>
              ))}
            </View>
          )}

          {/* Último Check-in */}
          {profile?.last_checkin_at && (
            <View>
              <Text style={styles.sectionTitle}>Último Check-in</Text>
              <CheckinCard
                date={profile.last_checkin_at}
                method="facial_controlid"
              />
            </View>
          )}
        </Stack>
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
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  occupancyCard: {
    marginBottom: spacing.sm,
  },
  gymName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  occupancyText: {
    fontSize: 13,
    color: colors.gray,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  statsGrid: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.primary,
  },
  statLabel: {
    fontSize: 12,
    color: colors.gray,
    marginTop: spacing.xs,
  },
  upsellCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderColor: colors.primary,
    borderWidth: 1,
    backgroundColor: colors.primaryLight,
  },
  upsellBadge: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.primaryDark,
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  upsellText: {
    fontSize: 14,
    color: colors.dark,
    lineHeight: 20,
  },
  upsellFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.sm,
  },
  upsellPrice: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.primary,
  },
  upsellCta: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primaryDark,
  },
});
