// ============================================================================
// MITRA App — Tela: Check-in Success (modal) — F1-T6
// ============================================================================
import { View, StyleSheet, Pressable } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useProfile } from "@/hooks/useProfile";
import { useOccupancy } from "@/hooks/useOccupancy";
import { Button, Icon, Typography, colors, spacing } from "@mitra/ui";

export default function CheckinSuccessScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const { gyms, loading: occupancyLoading } = useOccupancy();

  const firstName =
    profile?.full_name?.split(" ")[0] ?? "Atleta";

  const gym = gyms.length > 0 ? gyms[0] : null;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Close — top right */}
      <Pressable
        onPress={() => router.back()}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Fechar"
        style={[styles.closeBtn, { top: insets.top + spacing.sm }]}
      >
        <Icon name="close" size={24} color={colors.ink} />
      </Pressable>

      <View style={styles.body}>
        {/* Check badge */}
        <View style={styles.checkBadge}>
          <Icon name="check" size={72} color={colors.ink} stroke={2.5} />
        </View>

        {/* Greeting */}
        <Typography variant="h1" color={colors.ink} style={styles.greeting}>
          {`Bora, ${firstName}.`}
        </Typography>

        {/* Occupancy card */}
        <View style={styles.occupancyCard}>
          {occupancyLoading ? (
            <Typography variant="body" color={colors.ink50}>
              Carregando ocupação…
            </Typography>
          ) : gym ? (
            <>
              <View style={styles.occupancyRow}>
                <Icon name="pin" size={16} color={colors.yellow} />
                <Typography
                  variant="label"
                  color={colors.yellow}
                  style={styles.gymName}
                >
                  {gym.gym_name.toUpperCase()}
                </Typography>
              </View>
              <Typography variant="h2" color={colors.white} style={styles.occupancyCount}>
                {`${gym.current_count}/${gym.max_capacity}`}
              </Typography>
              <Typography variant="bodySmall" color={colors.ink30}>
                {`${gym.percentage}% cheio`}
              </Typography>
            </>
          ) : (
            <Typography variant="body" color={colors.ink50}>
              Carregando ocupação…
            </Typography>
          )}
        </View>

        {/* Dica do dia */}
        <View style={styles.tipBlock}>
          <Typography variant="label" color={colors.ink50} style={styles.tipLabel}>
            DICA DO DIA
          </Typography>
          <Typography variant="body" color={colors.ink} style={styles.tipText}>
            Hidrate-se antes do treino.
          </Typography>
        </View>
      </View>

      {/* CTA */}
      <View style={styles.footer}>
        <Button
          title="VER FICHA DE HOJE"
          onPress={() => router.replace("/(tabs)/workout")}
          variant="secondary"
          fullWidth
          accessibilityRole="button"
          accessibilityLabel="Ver ficha de hoje"
          hitSlop={8}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.yellow,
  },
  // ── Close button ─────────────────────────────────────────────
  closeBtn: {
    position: "absolute",
    right: spacing.lg,
    zIndex: 10,
    padding: spacing.xs,
  },
  // ── Body ─────────────────────────────────────────────────────
  body: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing["2xl"],
    gap: spacing.xl,
  },
  // ── Check badge ──────────────────────────────────────────────
  checkBadge: {
    width: 120,
    height: 120,
    backgroundColor: colors.yellow,
    borderWidth: 3,
    borderColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  // ── Greeting ─────────────────────────────────────────────────
  greeting: {
    fontSize: 42,
    lineHeight: 46,
  },
  // ── Occupancy card ───────────────────────────────────────────
  occupancyCard: {
    backgroundColor: colors.ink,
    padding: spacing.xl,
    gap: spacing.xs,
  },
  occupancyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  gymName: {
    letterSpacing: 1,
  },
  occupancyCount: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "800",
  },
  // ── Tip ──────────────────────────────────────────────────────
  tipBlock: {
    gap: spacing.xs,
  },
  tipLabel: {
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  tipText: {
    fontSize: 17,
    lineHeight: 24,
  },
  // ── Footer ───────────────────────────────────────────────────
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
  },
});
