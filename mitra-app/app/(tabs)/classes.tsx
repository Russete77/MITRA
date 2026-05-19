// ============================================================================
// MITRA App — Tela: Aulas (agenda) — design-ref #13
// ============================================================================
import { useMemo, useState, useCallback } from "react";
import { View, StyleSheet, ScrollView, Pressable, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useClasses } from "@/hooks/useClasses";
import { groupByTime, nextDateForDay, type ClassRow } from "@/lib/classes";

const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default function ClassesScreen() {
  const { schedules, myBookings, pastBookings, hasGym, loading, refresh } = useClasses();
  const [day, setDay] = useState<number>(new Date().getDay());
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const bookedScheduleIds = useMemo(
    () => new Set((myBookings as any[]).map((b) => b.class_schedule_id)),
    [myBookings],
  );

  const groups = useMemo(
    () => groupByTime((schedules as ClassRow[]).filter((s) => s.day_of_week === day)),
    [schedules, day],
  );

  const unrated = useMemo(
    () => (pastBookings as any[]).filter((b) => !b.rated),
    [pastBookings],
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Typography variant="label" color={colors.ink50} style={styles.eyebrow}>AGENDA</Typography>
        <Typography variant="h1" color={colors.ink} style={styles.title}>Aulas</Typography>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
          {DOW.map((d, i) => (
            <Pressable
              key={i}
              onPress={() => setDay(i)}
              style={[styles.day, day === i && styles.dayActive]}
              accessibilityRole="button"
              accessibilityLabel={`Dia ${d}`}
              accessibilityState={{ selected: day === i }}
              hitSlop={4}
            >
              <Typography variant="bodySmall" color={day === i ? colors.ink : colors.ink50}>{d}</Typography>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
        showsVerticalScrollIndicator={false}
      >
        {unrated.length > 0 && (
          <View style={styles.rateBanner}>
            <Typography variant="label" color={colors.ink50}>AVALIE SUAS AULAS</Typography>
            {unrated.map((b) => (
              <Pressable
                key={b.id}
                onPress={() => router.push({ pathname: "/classes/rate/[bookingId]", params: { bookingId: b.id } })}
                style={styles.rateRow}
                accessibilityRole="button"
                accessibilityLabel={`Avaliar ${b.class_schedule?.class_type?.name ?? "aula"}`}
              >
                <Typography variant="body" color={colors.ink}>
                  {b.class_schedule?.class_type?.name ?? "Aula"}
                </Typography>
                <View style={styles.rateCta}>
                  <Typography variant="label" color={colors.ink}>AVALIAR</Typography>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {loading && schedules.length === 0 ? (
          <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
        ) : !hasGym ? (
          <View style={styles.center}>
            <Icon name="calendar" size={36} color={colors.ink30} />
            <Typography variant="body" color={colors.ink50} align="center" style={{ marginTop: spacing.md }}>
              Selecione sua unidade para ver as aulas.
            </Typography>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.center}>
            <Icon name="calendar" size={36} color={colors.ink30} />
            <Typography variant="body" color={colors.ink50} align="center" style={{ marginTop: spacing.md }}>
              Nenhuma aula em {DOW[day]}.
            </Typography>
          </View>
        ) : (
          groups.map((g) => (
            <View key={g.time} style={styles.timeBlock}>
              <Typography variant="label" color={colors.ink50} style={styles.timeLabel}>{g.time}</Typography>
              {g.items.map((c) => {
                const booked = bookedScheduleIds.has(c.id);
                return (
                  <Pressable
                    key={c.id}
                    onPress={() =>
                      router.push({
                        pathname: "/classes/[id]",
                        params: { id: c.id, date: nextDateForDay(c.day_of_week) },
                      })
                    }
                    style={styles.card}
                    accessibilityRole="button"
                    accessibilityLabel={`Aula ${c.name}`}
                  >
                    <View style={[styles.tag, { backgroundColor: c.color }]} />
                    <View style={styles.cardInfo}>
                      <Typography variant="body" color={colors.ink} style={styles.cardName}>{c.name}</Typography>
                      <Typography variant="bodySmall" color={colors.ink50}>
                        {c.instructor} · {c.duration}min
                      </Typography>
                    </View>
                    {booked ? (
                      <View style={styles.badge}>
                        <Typography variant="label" color={colors.ink}>AGENDADO</Typography>
                      </View>
                    ) : (
                      <Icon name="arrow" size={18} color={colors.ink30} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  eyebrow: { textTransform: "uppercase", letterSpacing: 2 },
  title: { fontSize: 36, lineHeight: 38 },
  days: { gap: spacing.sm, paddingVertical: spacing.md },
  day: { paddingHorizontal: spacing.md, paddingVertical: 6, borderWidth: 1, borderColor: colors.ink10 },
  dayActive: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  scroll: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 240 },
  rateBanner: { gap: spacing.xs, marginBottom: spacing.md },
  rateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.ink10, padding: spacing.md },
  rateCta: { backgroundColor: colors.yellow, paddingHorizontal: 8, paddingVertical: 2 },
  timeBlock: { gap: spacing.sm },
  timeLabel: { marginTop: spacing.sm },
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.white, padding: spacing.md, borderWidth: 1, borderColor: colors.ink10 },
  tag: { width: 4, height: 40 },
  cardInfo: { flex: 1, gap: 2 },
  cardName: { fontWeight: "700" },
  badge: { backgroundColor: colors.yellow, paddingHorizontal: 8, paddingVertical: 2 },
});
