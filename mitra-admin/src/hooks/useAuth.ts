// ============================================================================
// MITRA Admin — Auth Hook
// ============================================================================
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import type { User, Session } from "@supabase/supabase-js";
import type { StaffRole } from "@/types";

interface AuthState {
  user: User | null;
  session: Session | null;
  role: StaffRole | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
}

export function useAuth(): AuthState {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<StaffRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) fetchRole(s.user.id);
      else {
        setIsLoading(false);
        router.push("/login");
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) fetchRole(s.user.id);
      else router.push("/login");
    });

    return () => subscription.unsubscribe();
  }, []);

  async function fetchRole(userId: string) {
    const supabase = createClient();
    const { data } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .single();

    const staffRoles = ["receptionist", "manager", "owner", "admin"];
    if (data && staffRoles.includes(data.role)) {
      setRole(data.role as StaffRole);
    } else {
      // Não é staff — deslogar
      await supabase.auth.signOut();
      router.push("/login");
    }
    setIsLoading(false);
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  return { user, session, role, isLoading, signOut };
}
