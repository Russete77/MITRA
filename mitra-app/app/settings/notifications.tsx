// ============================================================================
// MITRA App — Tela: Configurações de Notificações
// ============================================================================
import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  Alert,
} from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { Card, Header, Divider, colors, spacing } from "@mitra/ui";

interface NotificationPrefs {
  checkin_confirmation: boolean;
  payment_reminders: boolean;
  workout_reminders: boolean;
  class_reminders: boolean;
  promotions: boolean;
  occupancy_alerts: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  checkin_confirmation: true,
  payment_reminders: true,
  workout_reminders: true,
  class_reminders: true,
  promotions: false,
  occupancy_alerts: true,
};

const PREF_LABELS: Record<keyof NotificationPrefs, { title: string; description: string }> = {
  checkin_confirmation: {
    title: "Confirmação de Check-in",
    description: "Receber notificação quando fizer check-in na academia",
  },
  payment_reminders: {
    title: "Lembretes de Pagamento",
    description: "Avisos sobre vencimento e confirmação de pagamentos",
  },
  workout_reminders: {
    title: "Lembretes de Treino",
    description: "Receber lembretes nos dias agendados para treinar",
  },
  class_reminders: {
    title: "Aulas e Eventos",
    description: "Avisos sobre aulas coletivas e eventos da academia",
  },
  promotions: {
    title: "Promoções e Novidades",
    description: "Ofertas especiais e novidades da MITRA",
  },
  occupancy_alerts: {
    title: "Alertas de Ocupação",
    description: "Aviso quando a ocupação estiver baixa nos seus horários",
  },
};

export default function NotificationsScreen() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    checkPermission();
    fetchPrefs();
  }, []);

  const checkPermission = async () => {
    const { status } = await Notifications.getPermissionsAsync();
    setHasPermission(status === "granted");
  };

  const requestPermission = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    setHasPermission(status === "granted");
    if (status !== "granted") {
      Alert.alert(
        "Permissão necessária",
        "Ative as notificações nas configurações do dispositivo para receber alertas."
      );
    }
  };

  const fetchPrefs = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .single();

    if (data) {
      setPrefs({
        checkin_confirmation: data.checkin_confirmation ?? true,
        payment_reminders: data.payment_reminders ?? true,
        workout_reminders: data.workout_reminders ?? true,
        class_reminders: data.class_reminders ?? true,
        promotions: data.promotions ?? false,
        occupancy_alerts: data.occupancy_alerts ?? true,
      });
    }
  };

  const togglePref = async (key: keyof NotificationPrefs) => {
    const newValue = !prefs[key];
    const updated = { ...prefs, [key]: newValue };
    setPrefs(updated);

    setSaving(true);
    try {
      await supabase
        .from("notification_preferences")
        .upsert(
          { user_id: user?.id, [key]: newValue, updated_at: new Date().toISOString() },
          { onConflict: "user_id" }
        );
    } catch {
      // Reverter em caso de erro
      setPrefs(prefs);
      Alert.alert("Erro", "Não foi possível salvar a preferência.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        title="Notificações"
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Permissão do sistema */}
        {hasPermission === false && (
          <Card style={styles.permissionCard}>
            <Text style={styles.permissionTitle}>
              Notificações desativadas
            </Text>
            <Text style={styles.permissionText}>
              Ative as notificações para receber alertas sobre treinos,
              pagamentos e ocupação.
            </Text>
            <View style={styles.permissionAction}>
              <Text
                style={styles.permissionLink}
                onPress={requestPermission}
              >
                Ativar Notificações
              </Text>
            </View>
          </Card>
        )}

        {/* Preferências */}
        <Card style={styles.prefsCard}>
          {(Object.keys(PREF_LABELS) as (keyof NotificationPrefs)[]).map(
            (key, index, arr) => (
              <View key={key}>
                <View style={styles.prefRow}>
                  <View style={styles.prefInfo}>
                    <Text style={styles.prefTitle}>
                      {PREF_LABELS[key].title}
                    </Text>
                    <Text style={styles.prefDescription}>
                      {PREF_LABELS[key].description}
                    </Text>
                  </View>
                  <Switch
                    value={prefs[key]}
                    onValueChange={() => togglePref(key)}
                    trackColor={{
                      false: colors.grayLight,
                      true: colors.primaryLight,
                    }}
                    thumbColor={prefs[key] ? colors.primary : colors.gray}
                    disabled={hasPermission === false}
                  />
                </View>
                {index < arr.length - 1 && <Divider />}
              </View>
            )
          )}
        </Card>

        <Text style={styles.footerText}>
          Você pode alterar essas configurações a qualquer momento. Notificações
          de segurança (como atividade suspeita) não podem ser desativadas.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { flex: 1 },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  permissionCard: {
    padding: spacing.md,
    marginBottom: spacing.md,
    borderColor: colors.warning,
    borderWidth: 1,
    backgroundColor: colors.warningLight,
  },
  permissionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.warningDark,
    marginBottom: spacing.xs,
  },
  permissionText: {
    fontSize: 13,
    color: colors.gray,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  permissionAction: { alignItems: "flex-start" },
  permissionLink: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary,
  },
  prefsCard: { overflow: "hidden" },
  prefRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  prefInfo: { flex: 1 },
  prefTitle: { fontSize: 15, fontWeight: "600", color: colors.dark },
  prefDescription: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 2,
    lineHeight: 16,
  },
  footerText: {
    fontSize: 12,
    color: colors.gray,
    textAlign: "center",
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
    lineHeight: 16,
  },
});
