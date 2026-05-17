// ============================================================================
// MITRA App — Tela: Planos
// ============================================================================
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert } from "react-native";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import {
  PlanCard,
  Card,
  Badge,
  Header,
  Skeleton,
  Stack,
  colors,
  spacing,
} from "@mitra/ui";
import { formatCurrency } from "@/utils/date";

interface Plan {
  id: string;
  name: string;
  slug: string;
  price: number;
  multi_gym_access: boolean;
  special_classes: boolean;
  features: string[];
  description: string | null;
}

interface Subscription {
  id: string;
  plan_id: string;
  status: string;
  start_date: string;
  end_date: string | null;
  plan: Plan;
}

export default function PlansScreen() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [changingPlan, setChangingPlan] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);

    const { data: plansData } = await supabase
      .from("plans")
      .select("*")
      .eq("is_active", true)
      .order("price", { ascending: true });

    if (plansData) setPlans(plansData);

    if (user) {
      const { data: subData } = await supabase
        .from("subscriptions")
        .select("*, plan:plans(*)")
        .eq("user_id", user.id)
        .eq("status", "active")
        .single();

      if (subData) setSubscription(subData as Subscription);
    }

    setIsLoading(false);
  };

  const handleChangePlan = async (plan: Plan) => {
    setChangingPlan(true);
    try {
      const { data, error } = await api("app-api", {
        method: "POST",
        body: {
          action: "change-plan",
          user_id: user?.id,
          new_plan_id: plan.id,
        },
      });

      if (error) {
        Alert.alert("Erro", error);
      } else {
        Alert.alert(
          "Plano atualizado!",
          `Seu plano foi alterado para ${plan.name}. A cobrança será ajustada no próximo ciclo.`,
          [{ text: "OK", onPress: fetchData }]
        );
      }
    } catch {
      Alert.alert("Erro", "Não foi possível trocar de plano. Tente novamente.");
    } finally {
      setChangingPlan(false);
    }
  };

  return (
    <View style={styles.container}>
      <Header title="Planos" subtitle="Escolha o melhor plano para você" />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Assinatura Atual */}
        {subscription && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Seu Plano Atual</Text>
            <Card style={styles.currentPlanCard}>
              <View style={styles.currentPlanHeader}>
                <Text style={styles.currentPlanName}>
                  {subscription.plan.name}
                </Text>
                <Badge variant="success" label="Ativo" />
              </View>
              <Text style={styles.currentPlanPrice}>
                {formatCurrency(subscription.plan.price)}/mês
              </Text>
              {subscription.end_date && (
                <Text style={styles.renewDate}>
                  Renova em:{" "}
                  {new Date(subscription.end_date).toLocaleDateString("pt-BR")}
                </Text>
              )}
            </Card>
          </View>
        )}

        {/* Planos Disponíveis */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {subscription ? "Outros Planos" : "Planos Disponíveis"}
          </Text>

          {isLoading ? (
            <Stack spacing="md">
              <Skeleton height={200} />
              <Skeleton height={200} />
            </Stack>
          ) : (
            <Stack spacing="md">
              {plans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  name={plan.name}
                  price={plan.price}
                  features={plan.features}
                  isCurrentPlan={subscription?.plan_id === plan.id}
                  multiGymAccess={plan.multi_gym_access}
                  specialClasses={plan.special_classes}
                  onSelect={() => {
                    if (subscription?.plan_id === plan.id) return;
                    Alert.alert(
                      "Trocar de plano",
                      `Deseja trocar para o plano ${plan.name} (${formatCurrency(plan.price)}/mês)?`,
                      [
                        { text: "Cancelar", style: "cancel" },
                        {
                          text: changingPlan ? "Processando..." : "Trocar",
                          onPress: () => handleChangePlan(plan),
                        },
                      ]
                    );
                  }}
                />
              ))}
            </Stack>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  content: { flex: 1 },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  currentPlanCard: {
    borderColor: colors.primary,
    borderWidth: 2,
    padding: spacing.md,
  },
  currentPlanHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  currentPlanName: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.dark,
  },
  currentPlanPrice: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  renewDate: {
    fontSize: 13,
    color: colors.gray,
  },
});
