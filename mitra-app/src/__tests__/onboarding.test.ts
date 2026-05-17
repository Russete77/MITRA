import { getOnboarded, setOnboarded, ONBOARDING_KEY } from "../lib/onboarding";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

beforeEach(async () => { await AsyncStorage.clear(); });

test("defaults to not onboarded", async () => {
  expect(await getOnboarded()).toBe(false);
});
test("persists onboarded flag", async () => {
  await setOnboarded();
  expect(await getOnboarded()).toBe(true);
  expect(await AsyncStorage.getItem(ONBOARDING_KEY)).toBe("1");
});
