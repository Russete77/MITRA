// ============================================================================
// MITRA App — Tela: Aulas
// ============================================================================
import { useState, useCallback, useMemo } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, Alert } from "react-native";
import { useClasses, type ClassSchedule, type MyBooking } from "@/hooks/useClasses";
import {
  Card,
  Badge,
  Button,
  Header,
  Skeleton,
  Stack,
  Divider,
  colors,
  spacing,
} from "@mitra/ui";

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function getNextDateForDay(dayOfWeek: number): Date {
  const today = new Date();
  const todayDay = today.getDay();
  const diff = dayOfWeek - todayDay;
  const date = new Date(today);
  date.setDate(today.getDate() + (diff >= 0 ? diff : diff + 7));
  return date;
}

function DayFilter({
  selectedDay,
  onSelect,
}: {
  selectedDay: number | null;
  onSelect: (day: number | null) => void;
}) {
  const today = new Date().getDay();
  return (
    <View style={dayStyles.container}>
      <Pressable
        style={[dayStyles.chip, selectedDay === null && dayStyles.chipActive]}
        onPress={() => onSelect(null)}
      >
        <Text style={[dayStyles.chipText, selectedDay === null && dayStyles.chipTextActive]}>
          Todos
        </Text>
      </Pressable>
      {DAYS.map((label, i) => (
        <Pressable
          key={i}
          style={[
            dayStyles.chip,
            selectedDay === i && dayStyles.chipActive,
            i === today && selectedDay !== i && dayStyles.chipToday,
          ]}
          onPress={() => onSelect(i)}
        >
          <Text style={[dayStyles.chipText, selectedDay === i && dayStyles.chipTextActive]}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const dayStyles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: 6,
    marginBottom: spacing.md,
    flexWrap: "wrap",
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayLight,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipToday: { borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.dark },
  chipTextActive: { color: colors.white },
});

function ClassCard({
  schedule,
  onBook,
  onCancel,
}: {
  schedule: ClassSchedule;
  onBook: () => void;
  onCancel: () => void;
}) {
  const isFull = schedule.booked_count >= schedule.max_capacity;
  const isBooked = schedule.user_booking_status !== null;
  const spots = schedule.max_capacity - schedule.booked_count;

  return (
    <Card style={classStyles.card}>
      <View style={classStyles.header}>
        <View style={classStyles.headerLeft}>
          {schedule.class_color && (
            <View style={[classStyles.colorDot, { backgroundColor: schedule.class_color }]} />
          )}
          <View>
            <Text style={classStyles.className}>{schedule.class_name}</Text>
            <Text style={classStyles.instructor}>{schedule.instructor_name}</Text>
          </View>
        </View>
        <Badge
          variant={isBooked ? "success" : isFull ? "error" : "default"}
          label={isBooked ? "Agendado" : isFull ? "Lotada" : `${spots} vagas`}
        />
      </View>

      <View style={classStyles.details}>
        <Text style={classStyles.detailText}>
          {DAYS[schedule.day_of_week]} · {schedule.start_time.slice(0, 5)} - {schedule.end_time.slice(0, 5)}
        </Text>
        <Text style={classStyles.detailText}>
          {schedule.duration_minutes}min · {schedule.gym_name}
        </Text>
      </View>

      <View style={classStyles.footer}>
        <View style={classStyles.capacityBar}>
          <View
            style={[
              classStyles.capacityFill,
              {
                width: `${Math.min((schedule.booked_count / schedule.max_capacity) * 100, 100)}%`,
                backgroundColor: isFull ? colors.error : schedule.booked_count > schedule.max_capacity * 0.8 ? colors.warning : colors.success,
              },
            ]}
          />
        </View>
        {isBooked ? (
          <Button title="Cancelar" onPress={onCancel} variant="outline" size="sm" />
        ) : (
          <Button
            title={isFull ? "Lista de espera" : "Agendar"}
            onPress={onBook}
            variant={isFull ? "outline" : "primary"}
            size="sm"
          />
        )}
      </View>
    </Card>
  );
}

const classStyles = StyleSheet.create({
  card: { padding: spacing.md, marginBottom: spacing.sm },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  colorDot: { width: 10, height: 10, borderRadius: 5 },
  className: { fontSize: 16, fontWeight: "700", color: colors.dark },
  instructor: { fontSize: 13, color: colors.gray },
  details: { marginTop: spacing.sm },
  detailText: { fontSize: 13, color: colors.gray, marginTop: 2 },
  footer: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  capacityBar: {
    flex: 1,
    height: 6,
    backgroundColor: colors.grayLight,
    borderRadius: 3,
    overflow: "hidden",
  },
  capacityFill: { height: "100%", borderRadius: 3 },
});

function MyBookingCard({ booking, onCancel }: { booking: MyBooking; onCancel: () => void }) {
  const date = new Date(booking.class_date + "T00:00:00");
  const dateStr = date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

  return (
    <Card style={bookingStyles.card}>
      <View style={bookingStyles.row}>
        <View>
          <Text style={bookingStyles.name}>{booking.class_name}</Text>
          <Text style={bookingStyles.detail}>
            {dateStr} · {booking.start_time.slice(0, 5)} · {booking.gym_name}
          </Text>
        </View>
        <View style={bookingStyles.right}>
          <Badge
            variant={booking.status === "confirmed" ? "success" : "warning"}
            label={booking.status === "confirmed" ? "Confirmado" : `Fila #${booking.waitlist_position}`}
          />
          <Pressable onPress={onCancel}>
            <Text style={bookingStyles.cancelText}>Cancelar</Text>
          </Pressable>
        </View>
      </View>
    </Card>
  );
}

const bookingStyles = StyleSheet.create({
  card: { padding: spacing.sm, marginBottom: spacing.sm },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 15, fontWeight: "600", color: colors.dark },
  detail: { fontSize: 12, color: colors.gray, marginTop: 2 },
  right: { alignItems: "flex-end", gap: 4 },
  cancelText: { fontSize: 12, color: colors.error, fontWeight: "600" },
});

export default function ClassesScreen() {
  const { schedules, myBookings, loading, refresh, bookClass, cancelBooking } = useClasses();
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(
    () => selectedDay !== null ? schedules.filter((s) => s.day_of_week === selectedDay) : schedules,
    [schedules, selectedDay]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const handleBook = async (schedule: ClassSchedule) => {
    const date = getNextDateForDay(schedule.day_of_week);
    const result = await bookClass(schedule.id, date);
    if (result.success) {
      Alert.alert(
        result.status === "waitlist" ? "Na fila de espera" : "Agendado!",
        result.status === "waitlist"
          ? "Você será notificado se uma vaga abrir."
          : `${schedule.class_name} agendado para ${DAYS[schedule.day_of_week]}.`
      );
    } else {
      Alert.alert("Erro", result.error || "Não foi possível agendar.");
    }
  };

  const handleCancel = async (bookingId: string, className: string) => {
    Alert.alert("Cancelar agendamento?", `Deseja cancelar ${className}?`, [
      { text: "Não", style: "cancel" },
      {
        text: "Sim, cancelar",
        style: "destructive",
        onPress: async () => {
          const ok = await cancelBooking(bookingId);
          if (ok) Alert.alert("Cancelado", "Agendamento cancelado com sucesso.");
        },
      },
    ]);
  };

  const listHeader = useMemo(() => {
    if (loading) {
      return (
        <Stack spacing="md">
          <Skeleton height={60} />
          <Skeleton height={80} />
          <Skeleton height={80} />
        </Stack>
      );
    }
    return (
      <>
        {/* My bookings */}
        {myBookings.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Meus Agendamentos</Text>
            {myBookings.map((b) => (
              <MyBookingCard
                key={b.id}
                booking={b}
                onCancel={() => handleCancel(b.id, b.class_name)}
              />
            ))}
          </View>
        )}

        {/* Day filter */}
        <Text style={styles.sectionTitle}>Horários da Semana</Text>
        <DayFilter selectedDay={selectedDay} onSelect={setSelectedDay} />

        {filtered.length === 0 && (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {schedules.length === 0
                ? "Nenhuma aula disponível no momento."
                : "Nenhuma aula neste dia."}
            </Text>
          </Card>
        )}
      </>
    );
  }, [loading, myBookings, selectedDay, filtered.length, schedules.length]);

  return (
    <View style={styles.container}>
      <Header title="Aulas" subtitle="Agende suas aulas em grupo" />
      <FlatList
        data={loading ? [] : filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ClassCard
            schedule={item}
            onBook={() => handleBook(item)}
            onCancel={() => {
              const booking = myBookings.find(
                (b) => b.class_name === item.class_name && b.start_time === item.start_time
              );
              if (booking) handleCancel(booking.id, booking.class_name);
            }}
          />
        )}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.scrollContent}
        style={styles.content}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { flex: 1 },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  section: { marginBottom: spacing.md },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  emptyCard: { padding: spacing.lg, alignItems: "center" },
  emptyText: { fontSize: 14, color: colors.gray, textAlign: "center" },
});
