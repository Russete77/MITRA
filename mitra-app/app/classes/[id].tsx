// ============================================================================
// MITRA App — Tela: Detalhe da Aula + bike (design-ref #14)
// ============================================================================
import { useMemo, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Typography, Icon, Button, colors, spacing } from "@mitra/ui";
import { useClassDetail } from "@/hooks/useClassDetail";
import { freeSpots } from "@/lib/classes";

const DOW = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export default function ClassDetailScreen() {
  const { id, date } = useLocalSearchParams<{ id: string; date: string }>();
  const { detail, loading, error, isOffline, book, cancel } = useClassDetail(String(id), String(date));
  const [spot, setSpot] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const ct = detail?.schedule.class_type ?? null;
  const spotCount = ct?.spot_count ?? null;
  const free = useMemo(
    () => freeSpots(spotCount, detail?.taken_spots ?? []),
    [spotCount, detail],
  );
  const mine = detail?.user_booking ?? null;

  const onBook = async () => {
    if (busy) return;
    if (spotCount && spotCount > 0 && spot == null) return;
    setBusy(true);
    setErrMsg(null);
    try {
      const r = await book(spot ?? undefined);
      if (r.success) router.back();
      else setErrMsg(r.error ?? "Não foi possível agendar.");
    } finally {
      setBusy(false);
    }
  };

  const onCancel = async () => {
    if (busy || !mine) return;
    setBusy(true);
    setErrMsg(null);
    try {
      const ok = await cancel(mine.id);
      if (ok) router.back();
      else setErrMsg("Não foi possível cancelar.");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !detail) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.center}><ActivityIndicator color={colors.white} /></View>
      </SafeAreaView>
    );
  }
  if (!detail || !ct) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.headerBar}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
            <Icon name="close" size={22} color={colors.white} />
          </Pressable>
        </View>
        <View style={styles.center}>
          <Typography variant="body" color={colors.ink30} align="center">
            {error ? (isOffline ? "Sem conexão." : "Aula não encontrada.") : "Aula não encontrada."}
          </Typography>
        </View>
      </SafeAreaView>
    );
  }

  const isFull = detail.booked_count >= ct.max_capacity;
  const blocked = !detail.can_book;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerBar}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar">
            <Icon name="close" size={22} color={colors.white} />
          </Pressable>
        </View>
        <View style={[styles.colorBar, { backgroundColor: ct.color ?? colors.yellow }]} />
        <Typography variant="h1" color={colors.white} style={styles.title}>{ct.name}</Typography>
        <Typography variant="body" color={colors.ink30} style={styles.meta}>
          {detail.schedule.instructor?.full_name ?? "—"} · {DOW[detail.schedule.day_of_week]}{" "}
          {detail.schedule.start_time.slice(0, 5)} · {ct.duration_minutes}min
        </Typography>
        {!!ct.description && (
          <Typography variant="body" color={colors.ink30} style={styles.desc}>{ct.description}</Typography>
        )}

        {blocked && (
          <View style={styles.blockBox}>
            <Typography variant="label" color={colors.ink}>REQUER PLANO TOTAL</Typography>
            <Typography variant="bodySmall" color={colors.ink70} style={{ marginTop: 4 }}>
              Esta aula está disponível no Plano Total.
            </Typography>
          </View>
        )}

        {spotCount && spotCount > 0 && (
          <View style={styles.spotsWrap}>
            <Typography variant="label" color={colors.ink30} style={styles.spotsLabel}>
              ESCOLHA SEU LUGAR
            </Typography>
            <View style={styles.grid}>
              {Array.from({ length: spotCount }, (_, i) => i + 1).map((n) => {
                const isFree = free.includes(n);
                const isMine = mine?.spot_number === n;
                const selected = spot === n;
                return (
                  <Pressable
                    key={n}
                    disabled={!isFree || blocked || !!mine}
                    onPress={() => setSpot(n)}
                    style={[
                      styles.spot,
                      !isFree && styles.spotTaken,
                      selected && styles.spotSel,
                      isMine && styles.spotMine,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Lugar ${n}${!isFree ? " ocupado" : ""}`}
                    accessibilityState={{ selected, disabled: !isFree }}
                  >
                    <Typography variant="label" color={selected || isMine ? colors.ink : isFree ? colors.white : colors.ink50}>
                      {n}
                    </Typography>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {errMsg && (
          <Typography variant="bodySmall" color={colors.error} style={styles.errMsg} accessibilityRole="alert">
            {errMsg}
          </Typography>
        )}
        {mine ? (
          <Button title="CANCELAR" onPress={onCancel} variant="ghost" fullWidth disabled={busy} accessibilityLabel="Cancelar agendamento" />
        ) : (
          <Button
            title={isFull ? "LISTA DE ESPERA" : "AGENDAR"}
            onPress={onBook}
            variant="primary"
            fullWidth
            disabled={busy || blocked || (!!spotCount && spotCount > 0 && spot == null)}
            accessibilityLabel={isFull ? "Entrar na lista de espera" : "Agendar aula"}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  headerBar: { paddingVertical: spacing.md },
  colorBar: { width: 48, height: 6, marginTop: spacing.sm },
  title: { fontSize: 38, lineHeight: 40, marginTop: spacing.md },
  meta: { marginTop: spacing.sm },
  desc: { marginTop: spacing.lg },
  blockBox: { backgroundColor: colors.yellow, padding: spacing.md, marginTop: spacing.xl },
  spotsWrap: { marginTop: spacing.xl },
  spotsLabel: { marginBottom: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  spot: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.ink70 },
  spotTaken: { backgroundColor: colors.ink70, opacity: 0.5 },
  spotSel: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  spotMine: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.ink70 },
  errMsg: { marginBottom: spacing.sm, textAlign: "center" },
});
