// ============================================================================
// MITRA App — Tela: Meus Pagamentos
// ============================================================================
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Linking,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import {
  Card,
  Badge,
  Header,
  Skeleton,
  Divider,
  Stack,
  colors,
  spacing,
} from "@mitra/ui";
import { formatCurrency, formatSmartDate } from "@/utils/date";

interface Payment {
  id: string;
  amount: number;
  status: "paid" | "pending" | "overdue" | "refunded" | "cancelled";
  payment_method: string | null;
  due_date: string;
  paid_at: string | null;
  invoice_url: string | null;
  description: string | null;
}

const STATUS_MAP: Record<
  Payment["status"],
  { label: string; variant: "success" | "warning" | "error" | "default" }
> = {
  paid: { label: "Pago", variant: "success" },
  pending: { label: "Pendente", variant: "warning" },
  overdue: { label: "Atrasado", variant: "error" },
  refunded: { label: "Estornado", variant: "default" },
  cancelled: { label: "Cancelado", variant: "default" },
};

const PAGE_SIZE = 20;

export default function PaymentsScreen() {
  const { user } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const fetchPayments = async (offset = 0, append = false) => {
    if (!user) return;
    const { data } = await supabase
      .from("payments")
      .select("id, amount, status, payment_method, due_date, paid_at, invoice_url, description")
      .eq("user_id", user.id)
      .order("due_date", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (data) {
      setPayments((prev) => (append ? [...prev, ...data as Payment[]] : data as Payment[]));
      setHasMore(data.length === PAGE_SIZE);
    }
    setIsLoading(false);
    setLoadingMore(false);
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setHasMore(true);
    await fetchPayments(0, false);
    setRefreshing(false);
  }, []);

  const onEndReached = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    fetchPayments(payments.length, true);
  }, [loadingMore, hasMore, payments.length]);

  const totalPending = payments
    .filter((p) => p.status === "pending" || p.status === "overdue")
    .reduce((sum, p) => sum + p.amount, 0);

  const listHeader = useMemo(() => {
    if (isLoading) {
      return (
        <Stack spacing="md">
          <Skeleton height={80} />
          <Skeleton height={60} />
          <Skeleton height={60} />
          <Skeleton height={60} />
        </Stack>
      );
    }
    return (
      <>
        {totalPending > 0 && (
          <Card style={styles.pendingCard}>
            <Text style={styles.pendingLabel}>Valor Pendente</Text>
            <Text style={styles.pendingAmount}>
              {formatCurrency(totalPending)}
            </Text>
            <Text style={styles.pendingHint}>
              {payments.filter((p) => p.status === "overdue").length > 0
                ? "Você possui cobranças atrasadas. Regularize para manter seu acesso."
                : "Pagamento será processado automaticamente."}
            </Text>
          </Card>
        )}
        <Text style={styles.sectionTitle}>Histórico</Text>
        {payments.length === 0 && (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              Nenhum pagamento registrado ainda.
            </Text>
          </Card>
        )}
      </>
    );
  }, [isLoading, totalPending, payments.length]);

  const renderPayment = useCallback(({ item: payment }: { item: Payment }) => {
    const statusInfo = STATUS_MAP[payment.status] ?? STATUS_MAP.pending;
    return (
      <Pressable
        style={styles.paymentRow}
        onPress={() => {
          if (payment.invoice_url) Linking.openURL(payment.invoice_url);
        }}
      >
        <View style={styles.paymentInfo}>
          <Text style={styles.paymentDesc}>
            {payment.description ?? "Mensalidade"}
          </Text>
          <Text style={styles.paymentDate}>
            Venc. {formatSmartDate(payment.due_date)}
            {payment.paid_at ? ` — Pago ${formatSmartDate(payment.paid_at)}` : ""}
          </Text>
        </View>
        <View style={styles.paymentRight}>
          <Text
            style={[
              styles.paymentAmount,
              payment.status === "paid" && { color: colors.success },
              payment.status === "overdue" && { color: colors.error },
            ]}
          >
            {formatCurrency(payment.amount)}
          </Text>
          <Badge variant={statusInfo.variant} label={statusInfo.label} />
        </View>
      </Pressable>
    );
  }, []);

  return (
    <View style={styles.container}>
      <Header title="Pagamentos" showBack onBack={() => router.back()} />

      <FlatList
        data={isLoading ? [] : payments}
        keyExtractor={(item) => item.id}
        renderItem={renderPayment}
        ListHeaderComponent={listHeader}
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator style={{ padding: spacing.md }} color={colors.primary} />
          ) : null
        }
        ItemSeparatorComponent={Divider}
        contentContainerStyle={styles.scrollContent}
        style={styles.content}
        refreshing={refreshing}
        onRefresh={onRefresh}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { flex: 1 },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  pendingCard: {
    padding: spacing.md,
    marginBottom: spacing.md,
    borderColor: colors.warning,
    borderWidth: 1,
    backgroundColor: colors.warningLight,
  },
  pendingLabel: { fontSize: 13, color: colors.warningDark, fontWeight: "600" },
  pendingAmount: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.warningDark,
    marginTop: 4,
  },
  pendingHint: {
    fontSize: 12,
    color: colors.gray,
    marginTop: spacing.xs,
    lineHeight: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  listCard: { overflow: "hidden" },
  paymentRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  paymentInfo: { flex: 1 },
  paymentDesc: { fontSize: 15, fontWeight: "600", color: colors.dark },
  paymentDate: { fontSize: 12, color: colors.gray, marginTop: 2 },
  paymentRight: { alignItems: "flex-end", gap: 4 },
  paymentAmount: { fontSize: 16, fontWeight: "700", color: colors.dark },
  emptyCard: { padding: spacing.lg, alignItems: "center" },
  emptyText: { fontSize: 14, color: colors.gray },
});
