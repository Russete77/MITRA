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

// SecureStore no Android falha quando o valor passa de 2048 bytes. A sessão
// do Supabase (access + refresh token + user) passa fácil, então fragmentamos
// valores grandes em vários itens. Sem isso, signInWithPassword trava pra
// sempre (o setItem rejeita dentro do lock do supabase-js).
const CHUNK_SIZE = 1800; // margem de segurança sob o limite de 2048 bytes
const chunkKey = (key: string, i: number) => `${key}.chunk.${i}`;
const isChunkedManifest = (v: string | null) =>
  !!v && v.startsWith("__chunked__:");

const SecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (isWebBrowser) {
      return localStorage.getItem(key);
    }
    if (Platform.OS === "web") {
      // SSR — sem storage disponível
      return null;
    }
    const head = await SecureStore.getItemAsync(key);
    if (!isChunkedManifest(head)) return head;

    const count = parseInt(head!.split(":")[1], 10);
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(chunkKey(key, i));
      if (part == null) return null; // dado corrompido → força re-login
      parts.push(part);
    }
    return parts.join("");
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (isWebBrowser) {
      localStorage.setItem(key, value);
      return;
    }
    if (Platform.OS === "web") return;

    // Limpa fragmentos antigos antes de regravar.
    const prev = await SecureStore.getItemAsync(key);
    if (isChunkedManifest(prev)) {
      const prevCount = parseInt(prev!.split(":")[1], 10);
      for (let i = 0; i < prevCount; i++) {
        await SecureStore.deleteItemAsync(chunkKey(key, i));
      }
    }

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }

    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) {
      chunks.push(value.slice(i, i + CHUNK_SIZE));
    }
    for (let i = 0; i < chunks.length; i++) {
      await SecureStore.setItemAsync(chunkKey(key, i), chunks[i]);
    }
    await SecureStore.setItemAsync(key, `__chunked__:${chunks.length}`);
  },
  removeItem: async (key: string): Promise<void> => {
    if (isWebBrowser) {
      localStorage.removeItem(key);
      return;
    }
    if (Platform.OS === "web") return;
    const head = await SecureStore.getItemAsync(key);
    if (isChunkedManifest(head)) {
      const count = parseInt(head!.split(":")[1], 10);
      for (let i = 0; i < count; i++) {
        await SecureStore.deleteItemAsync(chunkKey(key, i));
      }
    }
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
