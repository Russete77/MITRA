// ============================================================================
// MITRA App — Entry Redirect
// ============================================================================
import { useEffect } from "react";
import { Redirect, router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { colors } from "@mitra/ui";
import { getOnboarded } from "@/lib/onboarding";

export default function Index() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading || user) return;

    let cancelled = false;
    (async () => {
      const onboarded = await getOnboarded();
      if (cancelled) return;
      router.replace(onboarded ? "/auth/login" : "/onboarding");
    })();

    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (user) {
    return <Redirect href="/(tabs)" />;
  }

  // Unauthenticated: decision happens in the effect above.
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={colors.yellow} />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.backgroundDark,
  },
});
