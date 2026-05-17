// ============================================================================
// MITRA App — Tela: Perfil
// ============================================================================
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/hooks/useProfile";
import { useBadges } from "@/hooks/useBadges";
import {
  Avatar,
  Card,
  Button,
  Divider,
  Header,
  Skeleton,
  Stack,
  StatusBadge,
  colors,
  spacing,
} from "@mitra/ui";

interface MenuItem {
  label: string;
  icon: string;
  onPress: () => void;
  danger?: boolean;
}

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { profile, isLoading } = useProfile();
  const { stats: gamification, earnedBadges } = useBadges();

  const handleSignOut = () => {
    Alert.alert("Sair", "Deseja realmente sair da sua conta?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: signOut },
    ]);
  };

  const menuItems: MenuItem[] = [
    {
      label: "Editar Perfil",
      icon: "✏️",
      onPress: () => router.push("/settings/edit-profile"),
    },
    {
      label: "Conquistas",
      icon: "🏆",
      onPress: () => router.push("/settings/badges"),
    },
    {
      label: "Histórico de Check-ins",
      icon: "📊",
      onPress: () => router.push("/(tabs)/history"),
    },
    {
      label: "Meus Pagamentos",
      icon: "💳",
      onPress: () => router.push("/settings/payments"),
    },
    {
      label: "Meus Planos",
      icon: "📋",
      onPress: () => router.push("/(tabs)/plans"),
    },
    {
      label: "Cadastro Facial",
      icon: "🤳",
      onPress: () => router.push("/settings/facial-enrollment"),
    },
    {
      label: "Notificações",
      icon: "🔔",
      onPress: () => router.push("/settings/notifications"),
    },
    {
      label: "Sair da conta",
      icon: "🚪",
      onPress: handleSignOut,
      danger: true,
    },
  ];

  return (
    <View style={styles.container}>
      <Header title="Perfil" />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile Header */}
        <Card style={styles.profileCard}>
          {isLoading ? (
            <Skeleton height={100} />
          ) : profile ? (
            <View style={styles.profileHeader}>
              <Avatar
                uri={profile.avatar_url}
                name={profile.full_name}
                size="lg"
              />
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{profile.full_name}</Text>
                <Text style={styles.profileEmail}>{user?.email}</Text>
                <View style={styles.badges}>
                  <StatusBadge
                    status={profile.face_enrolled ? "active" : "pending"}
                    label={profile.face_enrolled ? "Facial OK" : "Sem facial"}
                  />
                </View>
              </View>
            </View>
          ) : null}
        </Card>

        {/* Stats */}
        {profile && (
          <>
            <View style={styles.statsRow}>
              <Card style={styles.miniStat}>
                <Text style={styles.miniStatNumber}>{profile.total_checkins}</Text>
                <Text style={styles.miniStatLabel}>Check-ins</Text>
              </Card>
              <Card style={styles.miniStat}>
                <Text style={styles.miniStatNumber}>{profile.current_streak}</Text>
                <Text style={styles.miniStatLabel}>Sequência</Text>
              </Card>
              <Card style={styles.miniStat}>
                <Text style={styles.miniStatNumber}>Lv.{gamification.level}</Text>
                <Text style={styles.miniStatLabel}>{gamification.xp} XP</Text>
              </Card>
              <Card style={styles.miniStat}>
                <Text style={styles.miniStatNumber}>{earnedBadges.length}</Text>
                <Text style={styles.miniStatLabel}>Conquistas</Text>
              </Card>
            </View>

            {/* XP Progress Bar */}
            <Card style={styles.xpCard}>
              <View style={styles.xpRow}>
                <Text style={styles.xpLabel}>Nível {gamification.level}</Text>
                <Text style={styles.xpLabel}>Nível {gamification.level + 1}</Text>
              </View>
              <View style={styles.xpBarBg}>
                <View style={[styles.xpBarFill, { width: `${gamification.xpProgress}%` }]} />
              </View>
            </Card>
          </>
        )}

        {/* Menu */}
        <Card style={styles.menuCard}>
          {menuItems.map((item, index) => (
            <View key={item.label}>
              <Pressable
                style={styles.menuItem}
                onPress={item.onPress}
                android_ripple={{ color: colors.grayLight }}
              >
                <Text style={styles.menuIcon}>{item.icon}</Text>
                <Text
                  style={[
                    styles.menuLabel,
                    item.danger && styles.menuLabelDanger,
                  ]}
                >
                  {item.label}
                </Text>
                <Text style={styles.menuArrow}>›</Text>
              </Pressable>
              {index < menuItems.length - 1 && <Divider />}
            </View>
          ))}
        </Card>

        {/* Versão */}
        <Text style={styles.versionText}>MITRA Academia v1.0.0</Text>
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
  profileCard: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.dark,
  },
  profileEmail: {
    fontSize: 13,
    color: colors.gray,
    marginTop: 2,
  },
  badges: {
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  miniStat: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  miniStatNumber: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.primary,
  },
  miniStatLabel: {
    fontSize: 11,
    color: colors.gray,
    marginTop: 2,
  },
  xpCard: {
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  xpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  xpLabel: { fontSize: 11, color: colors.gray, fontWeight: "600" },
  xpBarBg: {
    height: 6,
    backgroundColor: colors.grayLight,
    borderRadius: 3,
    overflow: "hidden",
  },
  xpBarFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  menuCard: {
    marginBottom: spacing.md,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  menuIcon: {
    fontSize: 20,
    marginRight: spacing.sm,
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
    color: colors.dark,
  },
  menuLabelDanger: {
    color: colors.error,
  },
  menuArrow: {
    fontSize: 24,
    color: colors.grayLight,
  },
  versionText: {
    textAlign: "center",
    color: colors.gray,
    fontSize: 12,
    marginTop: spacing.md,
  },
});
