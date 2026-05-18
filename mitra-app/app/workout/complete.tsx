// ============================================================================
// MITRA App — Tela: Treino Finalizado (design-ref #12)
// ============================================================================
import { useEffect, useState, useRef } from "react";
import { View, StyleSheet, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, Button, colors, spacing } from "@mitra/ui";
import { api } from "@/lib/api";
import { uiToDifficulty } from "@/lib/workout";

interface SessionStat { duration_minutes?: number; exercises_completed?: number; exercises_total?: number }

const DIFF_LABELS = ["Pesado", "No ponto", "Fácil"] as const;

export default function WorkoutCompleteScreen() {
  const { sessionId, planName, total } = useLocalSearchParams<{
    sessionId: string; planName: string; total: string;
  }>();
  const [stat, setStat] = useState<SessionStat | null>(null);
  const [picked, setPicked] = useState<(typeof DIFF_LABELS)[number] | null>(null);
  const postingRef = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await api<{ sessions: any[] }>("workouts/sessions");
      if (!active) return;
      const s = (data?.sessions || []).find((x) => x.id === sessionId);
      if (s) setStat({
        duration_minutes: s.duration_minutes,
        exercises_completed: s.exercises_completed,
        exercises_total: s.exercises_total,
      });
    })();
    return () => { active = false; };
  }, [sessionId]);

  const onDifficulty = async (label: (typeof DIFF_LABELS)[number]) => {
    if (postingRef.current) return;
    postingRef.current = true;
    setPicked(label);
    try {
      await api("workouts/complete", {
        method: "POST",
        body: { session_id: sessionId, overall_difficulty: uiToDifficulty(label) },
      });
    } finally {
      postingRef.current = false;
    }
  };

  const mins = stat?.duration_minutes ?? null;
  const done = stat?.exercises_completed ?? null;
  const tot = stat?.exercises_total ?? (total ? parseInt(total, 10) : null);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.top}>
        <Pressable onPress={() => router.replace("/(tabs)")} hitSlop={8} accessibilityRole="button" accessibilityLabel="Fechar">
          <Icon name="close" size={22} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.badge}>
          <Typography variant="label" color={colors.ink}>TREINO FINALIZADO</Typography>
        </View>
        <Typography variant="h1" color={colors.ink} style={styles.title}>Foi.{"\n"}Suado.</Typography>
        <Typography variant="body" color={colors.ink50} style={styles.sub}>
          {planName || "Treino"}{mins != null ? ` · ${mins} min` : ""}
        </Typography>

        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Typography variant="h2" color={colors.ink}>{mins != null ? `${mins}min` : "—"}</Typography>
            <Typography variant="label" color={colors.ink50}>DURAÇÃO</Typography>
          </View>
          <View style={styles.statCard}>
            <Typography variant="h2" color={colors.ink}>
              {done != null && tot != null ? `${done}/${tot}` : tot != null ? `${tot}` : "—"}
            </Typography>
            <Typography variant="label" color={colors.ink50}>EXERCÍCIOS</Typography>
          </View>
        </View>

        <View style={styles.coachCard}>
          <Typography variant="body" color={colors.white} style={styles.coachQ}>
            Como foi o treino hoje?
          </Typography>
          <View style={styles.diffRow}>
            {DIFF_LABELS.map((d) => (
              <Pressable
                key={d}
                onPress={() => onDifficulty(d)}
                style={[styles.diffBtn, picked === d && styles.diffBtnActive]}
                accessibilityRole="button"
                accessibilityLabel={d}
                accessibilityState={{ selected: picked === d }}
                hitSlop={6}
              >
                <Typography variant="bodySmall" color={picked === d ? colors.ink : colors.white}>{d}</Typography>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="VER PROGRESSO"
          onPress={() => router.replace("/evolution")}
          variant="primary"
          fullWidth
          rightIcon={<Icon name="arrow" size={18} color={colors.ink} />}
          accessibilityLabel="Ver progresso"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  top: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  badge: { alignSelf: "flex-start", backgroundColor: colors.yellow, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  title: { fontSize: 44, lineHeight: 46, marginTop: spacing.md },
  sub: { marginTop: spacing.sm },
  statGrid: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xl },
  statCard: { flex: 1, backgroundColor: colors.ink10, padding: spacing.lg, gap: spacing.xs },
  coachCard: { backgroundColor: colors.ink, padding: spacing.lg, marginTop: spacing.xl, gap: spacing.md },
  coachQ: { fontWeight: "700" },
  diffRow: { flexDirection: "row", gap: spacing.sm },
  diffBtn: { flex: 1, borderWidth: 1, borderColor: colors.ink70, paddingVertical: spacing.sm, alignItems: "center" },
  diffBtnActive: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.ink10 },
});
