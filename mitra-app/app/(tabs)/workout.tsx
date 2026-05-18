// ============================================================================
// MITRA App — Tela: Treinos (catálogo de fichas) — design-ref #10
// ============================================================================
// Lista as fichas do aluno e navega ao detalhe. Execução de treino vive em
// app/workout/live.tsx (não mais embutida aqui).
import { useCallback, useMemo, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useWorkout } from "@/hooks/useWorkout";
import { planExercises, estimateMinutes, type WorkoutPlanShape } from "@/lib/workout";

type Tab = "ficha" | "explorar" | "salvos";

export default function WorkoutsScreen() {
  const { plans, loading, refresh } = useWorkout();
  const [tab, setTab] = useState<Tab>("ficha");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const cards = useMemo(
    () =>
      (plans as unknown as WorkoutPlanShape[]).map((p, i) => {
        const exs = planExercises(p);
        return {
          id: p.id,
          name: p.name,
          count: exs.length,
          minutes: estimateMinutes(exs),
          isToday: i === 0, // 1ª ficha = treino do dia (sem campo de agenda no backend)
        };
      }),
    [plans],
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.headerWrap}>
        <Typography variant="label" color={colors.ink50} style={styles.eyebrow}>
          SUA FICHA · {cards[0]?.name?.toUpperCase() || "—"}
        </Typography>
        <Typography variant="h1" color={colors.ink} style={styles.title}>Treinos</Typography>

        <View style={styles.tabs}>
          {(["ficha", "explorar", "salvos"] as Tab[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => {
                setTab(t);
                if (t === "explorar") router.push("/exercises");
              }}
              accessibilityRole="button"
              accessibilityLabel={t === "ficha" ? "Minha ficha" : t === "explorar" ? "Explorar" : "Salvos"}
              hitSlop={6}
              style={styles.tabBtn}
            >
              <Typography
                variant="body"
                color={tab === t ? colors.ink : colors.ink50}
                style={tab === t ? styles.tabActive : undefined}
              >
                {t === "ficha" ? "Minha ficha" : t === "explorar" ? "Explorar" : "Salvos"}
              </Typography>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
        showsVerticalScrollIndicator={false}
      >
        {loading && cards.length === 0 ? (
          <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
        ) : tab === "salvos" ? (
          <View style={styles.center}>
            <Typography variant="body" color={colors.ink50} align="center">
              Você ainda não salvou fichas.
            </Typography>
          </View>
        ) : cards.length === 0 ? (
          <View style={styles.center}>
            <Icon name="dumbbell" size={40} color={colors.ink30} />
            <Typography variant="body" color={colors.ink50} align="center" style={{ marginTop: spacing.md }}>
              Sua coach está montando sua ficha. Deve chegar em breve.
            </Typography>
          </View>
        ) : (
          cards.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => router.push({ pathname: "/workout/[planId]", params: { planId: c.id } })}
              style={[styles.card, c.isToday && styles.cardToday]}
              accessibilityRole="button"
              accessibilityLabel={`Abrir ficha ${c.name}`}
            >
              <View style={[styles.cardIcon, c.isToday && styles.cardIconToday]}>
                <Icon name="dumbbell" size={20} color={c.isToday ? colors.ink : colors.ink50} />
              </View>
              <View style={styles.cardInfo}>
                {c.isToday && (
                  <View style={styles.todayBadge}>
                    <Typography variant="label" color={colors.ink}>HOJE</Typography>
                  </View>
                )}
                <Typography variant="body" color={c.isToday ? colors.white : colors.ink} style={styles.cardName}>
                  {c.name}
                </Typography>
                <Typography variant="bodySmall" color={c.isToday ? colors.ink30 : colors.ink50}>
                  {c.count} exercícios · {c.minutes} min
                </Typography>
              </View>
              <Icon name="arrow" size={18} color={c.isToday ? colors.white : colors.ink30} />
            </Pressable>
          ))
        )}
        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  headerWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  eyebrow: { textTransform: "uppercase", letterSpacing: 2 },
  title: { fontSize: 38, lineHeight: 40, marginTop: spacing.xs },
  tabs: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.lg },
  tabBtn: { paddingVertical: spacing.xs },
  tabActive: { fontWeight: "700" },
  scroll: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 240 },
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.white, padding: spacing.md, borderWidth: 1, borderColor: colors.ink10 },
  cardToday: { backgroundColor: colors.ink, borderColor: colors.ink },
  cardIcon: { width: 44, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink10 },
  cardIconToday: { backgroundColor: colors.yellow },
  cardInfo: { flex: 1, gap: 2 },
  todayBadge: { alignSelf: "flex-start", backgroundColor: colors.yellow, paddingHorizontal: 6, paddingVertical: 1, marginBottom: 2 },
  cardName: { fontWeight: "700" },
});
