// ============================================================================
// MITRA App — Push Notifications Hook
// ============================================================================
// Registra push token, salva no Supabase e escuta notificações
// Usa expo-notifications + expo-constants
// ============================================================================

import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-constants";
import { supabase } from "../lib/supabase";

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export function useNotifications(userId?: string) {
  const [expoPushToken, setExpoPushToken] = useState<string>("");
  const [notification, setNotification] = useState<Notifications.Notification | null>(null);
  const notificationListener = useRef<Notifications.EventSubscription | undefined>(
    undefined
  );
  const responseListener = useRef<Notifications.EventSubscription | undefined>(
    undefined
  );

  useEffect(() => {
    if (!userId) return;

    registerForPushNotifications().then((token) => {
      if (token) {
        setExpoPushToken(token);
        // Save token to DB
        saveTokenToDb(userId, token);
      }
    });

    // Listen for incoming notifications
    notificationListener.current = Notifications.addNotificationReceivedListener((n) => {
      setNotification(n);
    });

    // Listen for notification interactions (tap)
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data;
      // Handle navigation based on notification type
      handleNotificationTap(data);
    });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [userId]);

  return { expoPushToken, notification };
}

async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.default.isDevice) {
    console.log("Push notifications require a physical device");
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    console.log("Push notification permission not granted");
    return null;
  }

  // Android notification channel
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "MITRA",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId: Device.default.expoConfig?.extra?.eas?.projectId,
  });

  return tokenData.data;
}

async function saveTokenToDb(userId: string, token: string) {
  try {
    await supabase
      .from("notification_preferences")
      .upsert(
        { user_id: userId, expo_push_token: token, push_enabled: true },
        { onConflict: "user_id" }
      );
  } catch (error) {
    console.error("Failed to save push token:", error);
  }
}

function handleNotificationTap(data: Record<string, unknown>) {
  // Navigation will be handled by the app's navigation system
  // The data object contains type-specific info like:
  // { type: 'checkin', gym_id: '...' }
  // { type: 'payment', payment_id: '...' }
  // { type: 'workout', template_id: '...' }
  console.log("Notification tapped:", data);
}
