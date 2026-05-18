// ============================================================================
// MITRA App — Tela: Biblioteca de exercícios (design-ref #27)
// ============================================================================
import { useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useExerciseCatalog } from "@/hooks/useExerciseCatalog";
import { formatDuration } from "@/lib/workout";

const MUSCLES = ["Todos", "Peito", "Costas", "Ombros", "Bíceps", "Tríceps", "Quadríceps", "Posterior", "Glúteo", "Abdômen", "Cardio"];

export default function ExerciseLibScreen() {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("Todos");
  const { exercises, total, loading, error, isOffline } = useExerciseCatalog(q, muscle);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Voltar" style={styles.back}>
          <Icon name="arrowLeft" size={24} color={colors.ink} />
        </Pressable>
        <Typography variant="h1" color={colors.ink} style={styles.title}>Biblioteca</Typography>
        <View style={styles.searchBox}>
          <Icon name="search" size={18} color={colors.ink50} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Buscar exercício"
            placeholderTextColor={colors.ink30}
            style={styles.searchInput}
            accessibilityLabel="Buscar exercício"
            returnKeyType="search"
          />
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {MUSCLES.map((m) => (
          <Pressable
            key={m}
            onPress={() => setMuscle(m)}
            style={[styles.chip, muscle === m && styles.chipActive]}
            accessibilityRole="button"
            accessibilityLabel={`Filtrar ${m}`}
            accessibilityState={{ selected: muscle === m }}
            hitSlop={4}
          >
            <Typography variant="bodySmall" color={muscle === m ? colors.ink : colors.ink50}>{m}</Typography>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {loading && exercises.length === 0 ? (
          <View style={styles.center}><ActivityIndicator color={colors.ink} /></View>
        ) : error ? (
          <View style={styles.center}>
            <Typography variant="body" color={colors.ink50} align="center">
              {isOffline ? "Sem conexão. Mostrando o que tem em cache." : "Não foi possível carregar a biblioteca."}
            </Typography>
          </View>
        ) : exercises.length === 0 ? (
          <View style={styles.center}>
            <Icon name="search" size={36} color={colors.ink30} />
            <Typography variant="body" color={colors.ink50} align="center" style={{ marginTop: spacing.md }}>
              Nenhum exercício encontrado.
            </Typography>
          </View>
        ) : (
          exercises.map((e) => {
            const dur = formatDuration(e.video_duration_seconds);
            return (
              <Pressable
                key={e.id}
                onPress={() => router.push({ pathname: "/exercises/[id]", params: { id: e.id } })}
                style={styles.row}
                accessibilityRole="button"
                accessibilityLabel={`Histórico de ${e.name}`}
              >
                <View style={styles.thumb}>
                  {e.gif_url ? (
                    <Image source={{ uri: e.gif_url }} style={styles.thumbImg} contentFit="cover" />
                  ) : (
                    <Icon name="dumbbell" size={22} color={colors.ink30} />
                  )}
                </View>
                <View style={styles.rowInfo}>
                  <Typography variant="body" color={colors.ink}>{e.name}</Typography>
                  <Typography variant="bodySmall" color={colors.ink50}>
                    {e.muscle_group}{dur ? ` · ${dur}` : ""}
                  </Typography>
                </View>
                <Icon name="arrow" size={18} color={colors.ink30} />
              </Pressable>
            );
          })
        )}
        {!loading && exercises.length > 0 && (
          <Typography variant="label" color={colors.ink30} align="center" style={{ marginTop: spacing.lg }}>
            {exercises.length} de {total}
          </Typography>
        )}
        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  back: { alignSelf: "flex-start" },
  title: { fontSize: 32, lineHeight: 34 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ink10, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  searchInput: { flex: 1, color: colors.ink, padding: 0 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  chip: { borderWidth: 1, borderColor: colors.ink10, paddingHorizontal: spacing.md, paddingVertical: 6 },
  chipActive: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  list: { paddingHorizontal: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, minHeight: 240 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.white, padding: spacing.sm, borderWidth: 1, borderColor: colors.ink10 },
  thumb: { width: 52, height: 52, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink10, overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
  rowInfo: { flex: 1, gap: 2 },
});
