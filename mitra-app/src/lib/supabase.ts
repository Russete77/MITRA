// ============================================================================
// MITRA App — Supabase Client
// ============================================================================
// Conforme doc v4 §4.4 — @supabase/supabase-js no frontend
// Usa expo-secure-store para armazenar tokens de forma segura
// ============================================================================

import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://YOUR_PROJECT.supabase.co";
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "YOUR_ANON_KEY";

// ── Secure Storage adapter (mobile usa SecureStore, web usa localStorage) ────
// Nota: typeof window check é necessário porque o Expo faz SSR no Node.js
// onde Platform.OS === "web" mas localStorage não existe.

const isWebBrowser = Platform.OS === "web" && typeof window !== "undefined";

const SecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (isWebBrowser) {
      return localStorage.getItem(key);
    }
    if (Platform.OS === "web") {
      // SSR — sem storage disponível
      return null;
    }
    return SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (isWebBrowser) {
      localStorage.setItem(key, value);
      return;
    }
    if (Platform.OS === "web") return;
    await SecureStore.setItemAsync(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    if (isWebBrowser) {
      localStorage.removeItem(key);
      return;
    }
    if (Platform.OS === "web") return;
    await SecureStore.deleteItemAsync(key);
  },
};

// ── Client ───────────────────────────────────────────────────────────────────

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
