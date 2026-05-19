// ============================================================================
// MITRA App — Root Layout
// ============================================================================
// Inclui QueryProvider para TanStack Query + AsyncStorage persistence
// Com suporte offline e offline queue processing
// ============================================================================
import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
// Importar por subpath de peso (NÃO do barrel): o index.js do pacote faz
// require() de TODOS os ~18 pesos; com disableHierarchicalLookup do monorepo
// o Metro quebra em ./100Thin/*.ttf. O subpath requer só o .ttf usado.
import { Archivo_900Black } from "@expo-google-fonts/archivo/900Black";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono/500Medium";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { QueryProvider } from "@/providers/QueryProvider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useNotifications } from "@/hooks/useNotifications";
import { colors } from "@mitra/ui";

// Mantém splash visível enquanto carrega
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Archivo_900Black,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
    JetBrainsMono_500Medium,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <ErrorBoundary>
      <AuthProvider>
        <QueryProvider>
          <RootNavigator />
        </QueryProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

function RootNavigator() {
  const { user } = useAuth();
  useNotifications(user?.id);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="auth" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="chat/[kind]" options={{ headerShown: false }} />
        <Stack.Screen name="workout/[planId]" options={{ headerShown: false }} />
        <Stack.Screen name="exercises/index" options={{ headerShown: false }} />
        <Stack.Screen name="exercises/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="workout/session/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="workout/live" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen
          name="settings"
          options={{
            headerShown: false,
            presentation: "modal",
            animation: "slide_from_bottom",
          }}
        />
        <Stack.Screen
          name="workout-summary"
          options={{
            headerShown: false,
            presentation: "modal",
            animation: "slide_from_bottom",
          }}
        />
        <Stack.Screen
          name="checkin-success"
          options={{
            headerShown: false,
            presentation: "modal",
            animation: "slide_from_bottom",
          }}
        />
        <Stack.Screen name="workout/complete" options={{ headerShown: false, presentation: "modal", animation: "slide_from_bottom", gestureEnabled: false }} />
        <Stack.Screen name="pr/[exerciseId]" options={{ headerShown: false }} />
        <Stack.Screen name="classes/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="classes/rate/[bookingId]" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
