// ============================================================================
// MITRA App — Settings Stack Layout
// ============================================================================
import { Stack } from "expo-router";
import { colors } from "@mitra/ui";

export default function SettingsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.backgroundSecondary },
        animation: "slide_from_right",
      }}
    />
  );
}
