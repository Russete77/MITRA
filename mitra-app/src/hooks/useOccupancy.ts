// ============================================================================
// MITRA App — Hook de Ocupação em Tempo Real
// ============================================================================
// Conforme doc v4 §7.1 F3 — Supabase Realtime + indicadores
// ============================================================================

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export interface GymOccupancy {
  gym_id: string;
  gym_name: string;
  current_count: number;
  max_capacity: number;
  percentage: number;
  level: "low" | "medium" | "high";
  updated_at: string;
}

function calcLevel(pct: number): "low" | "medium" | "high" {
  if (pct < 50) return "low";
  if (pct < 80) return "medium";
  return "high";
}

export function useOccupancy() {
  const [gyms, setGyms] = useState<GymOccupancy[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOccupancy = async () => {
    const { data } = await supabase
      .from("gyms")
      .select("id, name, current_occupancy, max_capacity, updated_at")
      .order("name");

    if (data) {
      setGyms(
        data.map((g) => {
          const pct = g.max_capacity > 0
            ? Math.round((g.current_occupancy / g.max_capacity) * 100)
            : 0;
          return {
            gym_id: g.id,
            gym_name: g.name,
            current_count: g.current_occupancy,
            max_capacity: g.max_capacity,
            percentage: pct,
            level: calcLevel(pct),
            updated_at: g.updated_at,
          };
        })
      );
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchOccupancy();

    // Realtime subscription — atualiza quando a tabela gyms muda
    const channel = supabase
      .channel("occupancy-realtime")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "gyms" },
        (payload) => {
          setGyms((prev) =>
            prev.map((g) => {
              if (g.gym_id !== payload.new.id) return g;
              const pct = payload.new.max_capacity > 0
                ? Math.round(
                    (payload.new.current_occupancy / payload.new.max_capacity) * 100
                  )
                : 0;
              return {
                ...g,
                current_count: payload.new.current_occupancy,
                max_capacity: payload.new.max_capacity,
                percentage: pct,
                level: calcLevel(pct),
                updated_at: payload.new.updated_at,
              };
            })
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { gyms, loading, refresh: fetchOccupancy };
}
