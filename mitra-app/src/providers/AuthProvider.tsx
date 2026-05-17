// ============================================================================
// MITRA App — Auth Provider
// ============================================================================
// Context para gerenciar sessão do Supabase Auth
// Conforme doc v4 §7.1 F1 — Login, cadastro, sessão persistente
// ============================================================================

import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { resetQueryClient } from "../lib/query-client";
import { getOfflineQueue } from "../lib/offline-queue";
import type { Session, User } from "@supabase/supabase-js";

// ── Types ────────────────────────────────────────────────────────────────────

interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  cpf?: string;
  home_gym_id?: string;
  plan_type?: "unique" | "total";
  subscription_status?: string;
  controlid_user_id?: number;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  refreshProfile: () => Promise<void>;
}

// ── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

// ── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Carregar perfil do banco (queries em paralelo, sem getUser() extra)
  const fetchProfile = async (userId: string, userEmail?: string) => {
    // Executar ambas as queries em paralelo
    const [profileResult, subResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, cpf, phone, avatar_url, role, face_enrolled, total_checkins, current_streak")
        .eq("id", userId)
        .single(),
      supabase
        .from("subscriptions")
        .select("status, home_gym_id, plans(name, slug, multi_gym_access)")
        .eq("user_id", userId)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .single(),
    ]);

    const data = profileResult.data;
    const sub = subResult.data;

    if (data) {
      setProfile({
        id: data.id,
        full_name: data.full_name,
        email: userEmail || "",
        phone: data.phone,
        avatar_url: data.avatar_url,
        cpf: data.cpf,
        home_gym_id: sub?.home_gym_id,
        plan_type: (sub?.plans as any)?.multi_gym_access ? "total" : "unique",
        subscription_status: sub?.status,
      });
    }
  };

  // Listener de mudanças de sessão
  useEffect(() => {
    // Pegar sessão atual
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user) fetchProfile(s.user.id, s.user.email || "");
      setLoading(false);
    });

    // Escutar mudanças
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, s) => {
        setSession(s);
        if (s?.user) {
          fetchProfile(s.user.id, s.user.email || "");
        } else {
          setProfile(null);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // ── Actions ──────────────────────────────────────────────────────────────

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });
    if (error) return { error: error.message };
    return {};
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);

    // Limpa cache e offline queue
    resetQueryClient();
    await getOfflineQueue().clear();
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) return { error: error.message };
    return {};
  };

  const refreshProfile = async () => {
    if (session?.user) await fetchProfile(session.user.id, session.user.email || "");
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        signIn,
        signUp,
        signOut,
        resetPassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
