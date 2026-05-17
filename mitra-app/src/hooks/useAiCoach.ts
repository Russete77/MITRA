// ============================================================================
// MITRA App — Hook de AI Coach
// ============================================================================
// Gerencia planos de treino gerados por IA com feedback
// ============================================================================

import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { AiCoachRequest, AiCoachPlan } from "@mitra/types";

export function useAiCoach() {
  const [plans, setPlans] = useState<AiCoachPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch history of AI-generated plans
  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: apiError } = await api<{ plans: AiCoachPlan[] }>(
        "ai-coach/history"
      );

      if (apiError) {
        setError(apiError);
        return;
      }

      if (data && data.plans) {
        setPlans(data.plans);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch history";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  // Generate a new personalized workout plan
  const generateWorkout = async (preferences: AiCoachRequest) => {
    setIsGenerating(true);
    setError(null);
    try {
      const { data, error: apiError } = await api<{ plan: AiCoachPlan }>(
        "ai-coach/generate",
        {
          method: "POST",
          body: preferences as unknown as Record<string, unknown>,
        }
      );

      if (apiError) {
        setError(apiError);
        return null;
      }

      if (data && data.plan) {
        // Add to history
        setPlans((prev) => [data.plan, ...prev]);
        return data.plan;
      }

      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to generate plan";
      setError(message);
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  // Submit feedback on a generated plan
  const submitFeedback = async (
    planId: string,
    rating: number,
    comment?: string
  ) => {
    setError(null);
    try {
      const { data, error: apiError } = await api<{ plan: AiCoachPlan }>(
        "ai-coach/feedback",
        {
          method: "POST",
          body: {
            plan_id: planId,
            rating,
            comment: comment || null,
          },
        }
      );

      if (apiError) {
        setError(apiError);
        return null;
      }

      if (data && data.plan) {
        // Update plan in history
        setPlans((prev) =>
          prev.map((p) => (p.id === planId ? data.plan : p))
        );
        return data.plan;
      }

      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to submit feedback";
      setError(message);
      return null;
    }
  };

  // Load history on mount
  useEffect(() => {
    fetchHistory();
  }, []);

  return {
    plans,
    loading,
    isGenerating,
    error,
    generateWorkout,
    submitFeedback,
    refreshHistory: fetchHistory,
  };
}
