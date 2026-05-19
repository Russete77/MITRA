// ============================================================================
// MITRA App — Tela: Avaliar aula/coach (design-ref #51)
// ============================================================================
import { useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, Button, colors, spacing } from "@mitra/ui";
import { useClassRating } from "@/hooks/useClassRating";
import { starLabel } from "@/lib/classes";

export default function RateClassScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { instructor, alreadyRated, submit } = useClassRating(String(bookingId));
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const onSend = async () => {
    if (busy || stars < 1) return;
    setBusy(true);
    setErrMsg(null);
    try {
      const r = await submit(stars, comment);
      if (r.ok) router.back();
      else setErrMsg(r.error ?? "Não foi possível enviar a avaliação.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
          <Icon name="close" size={22} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Typography variant="label" color={colors.ink50}>AVALIAÇÃO</Typography>
        <Typography variant="h1" color={colors.ink} style={styles.title}>
          Como foi com {instructor}?
        </Typography>
        {alreadyRated && (
          <Typography variant="bodySmall" color={colors.ink50} style={styles.note}>
            Você já avaliou — envie de novo para atualizar.
          </Typography>
        )}

        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => setStars(n)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`${n} estrela${n > 1 ? "s" : ""}`}
              accessibilityState={{ selected: stars >= n }}
            >
              <Icon name="star" size={40} color={stars >= n ? colors.yellow : colors.ink10} />
            </Pressable>
          ))}
        </View>
        <Typography variant="body" color={colors.ink} align="center" style={styles.starLabel}>
          {starLabel(stars) || "Toque para avaliar"}
        </Typography>

        <TextInput
          value={comment}
          onChangeText={setComment}
          placeholder="Conte como foi (opcional)"
          placeholderTextColor={colors.ink30}
          multiline
          style={styles.input}
          accessibilityLabel="Comentário"
        />

        {errMsg && (
          <Typography variant="bodySmall" color={colors.error} align="center" style={styles.errMsg} accessibilityRole="alert">
            {errMsg}
          </Typography>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="ENVIAR AVALIAÇÃO"
          onPress={onSend}
          variant="primary"
          fullWidth
          disabled={busy || stars < 1}
          accessibilityLabel="Enviar avaliação"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  title: { fontSize: 34, lineHeight: 36, marginTop: spacing.xs },
  note: { marginTop: spacing.sm },
  stars: { flexDirection: "row", justifyContent: "center", gap: spacing.sm, marginTop: spacing["2xl"] },
  starLabel: { marginTop: spacing.md },
  input: { marginTop: spacing.xl, minHeight: 96, borderWidth: 1, borderColor: colors.ink10, backgroundColor: colors.white, padding: spacing.md, color: colors.ink, textAlignVertical: "top" },
  errMsg: { marginTop: spacing.md },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.ink10 },
});
