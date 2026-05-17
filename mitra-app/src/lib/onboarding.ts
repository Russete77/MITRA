import AsyncStorage from "@react-native-async-storage/async-storage";

export const ONBOARDING_KEY = "@mitra/onboarded";

export async function getOnboarded(): Promise<boolean> {
  return (await AsyncStorage.getItem(ONBOARDING_KEY)) === "1";
}
export async function setOnboarded(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_KEY, "1");
}
