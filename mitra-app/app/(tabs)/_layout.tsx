// ============================================================================
// MITRA App — Tab Layout (Bottom Navigation)
// ============================================================================
import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "@mitra/ui";

type IoniconsName = keyof typeof Ionicons.glyphMap;

const TAB_CONFIG: {
  name: string;
  title: string;
  icon: IoniconsName;
  iconFocused: IoniconsName;
}[] = [
  { name: "index", title: "Início", icon: "home-outline", iconFocused: "home" },
  { name: "workout", title: "Treinos", icon: "barbell-outline", iconFocused: "barbell" },
  { name: "classes", title: "Aulas", icon: "calendar-outline", iconFocused: "calendar" },
  { name: "checkin", title: "Check-in", icon: "qr-code-outline", iconFocused: "qr-code" },
  { name: "history", title: "Histórico", icon: "stats-chart-outline", iconFocused: "stats-chart" },
  { name: "profile", title: "Perfil", icon: "person-outline", iconFocused: "person" },
];

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.gray,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopWidth: 1,
          borderTopColor: colors.grayLight,
          height: Platform.OS === "ios" ? 88 : 64,
          paddingTop: spacing.xs,
          paddingBottom: Platform.OS === "ios" ? spacing.lg : spacing.xs,
          elevation: 8,
          shadowColor: colors.dark,
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "600",
          marginTop: 2,
        },
        tabBarItemStyle: {
          paddingVertical: 4,
        },
      }}
    >
      {TAB_CONFIG.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons
                name={focused ? tab.iconFocused : tab.icon}
                size={size ?? 22}
                color={color}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
