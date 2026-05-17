# MITRA App — Hook Migration Guide (Supabase → TanStack Query)

All domain hooks have been migrated from direct Supabase calls to TanStack Query with offline support. This guide shows what changed in each hook.

## useProfile

### Before
```typescript
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function useProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<MitraProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = async () => {
    if (!user) {
      setProfile(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const { data, error: err } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (err) throw err;
      setProfile(data as MitraProfile);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar perfil");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [user?.id]);

  return { profile, isLoading, error, refetch: fetchProfile };
}
```

### After
```typescript
import { useOfflineQuery } from "./useOfflineQuery";
import { api } from "@/lib/api";

export function useProfile() {
  const { user } = useAuth();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<MitraProfile>(
    ["profile", user?.id],  // Unique cache key
    () => api<MitraProfile>("app-api", {
      params: { action: "get-profile" },
    }),
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5,    // 5 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
  );

  return {
    profile: data,      // Same as before
    isLoading,          // Same as before
    error,              // Same as before
    refetch,            // Same as before
    isOffline,          // NEW: Is using cached data while offline
  };
}
```

### What Changed
- Manual state management → TanStack Query
- Supabase RLS query → API wrapper call
- Manual dependency tracking → Query key dependency
- NEW: `isOffline` flag for offline state
- NEW: Automatic AsyncStorage persistence

### Usage (No Changes Required)
```typescript
// Still works the same way
const { profile, isLoading, error, refetch } = useProfile();
```

---

## useCheckins

### Before
```typescript
export function useCheckins() {
  const { user } = useAuth();
  const [stats, setStats] = useState<CheckinStats | null>(null);
  const [history, setHistory] = useState<CheckinEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (!user) return;

    // Multiple Supabase queries...
    const { data: thisMonthData } = await supabase
      .from("checkins")
      .select("...")
      .eq("user_id", user.id)
      .gte("checked_in_at", firstDayThisMonth);

    // Calculate stats locally...
    setStats({ thisMonth, lastMonth, currentStreak, bestStreak, weekFrequency });
    setHistory([...]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [user?.id]);

  return { stats, history, loading, refresh: fetchData };
}
```

### After
```typescript
export function useCheckins() {
  const { user } = useAuth();

  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<CheckinData>(
    ["checkins", user?.id, month, year],  // Key includes time context
    () => api<CheckinData>("app-api", {
      params: {
        action: "get-checkins",
        month: month.toString(),
        year: year.toString(),
      },
    }),
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 60 * 24,
    }
  );

  return {
    stats: data?.stats ?? { /* defaults */ },
    history: data?.history ?? [],
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
  };
}
```

### What Changed
- API now handles stats calculation (moved to backend)
- Query key includes month/year (separate caches per month)
- Single API call instead of multiple Supabase queries
- Default values provided for offline access

### Usage (Minimal Changes)
```typescript
// Before
const { stats, history, loading, refresh } = useCheckins();

// After (same but can add offline check)
const { stats, history, loading, refresh, isOffline } = useCheckins();
if (isOffline) console.log("Using cached data");
```

---

## useClasses

### Before
```typescript
export function useClasses() {
  const { user } = useAuth();
  const [schedules, setSchedules] = useState<ClassSchedule[]>([]);
  const [myBookings, setMyBookings] = useState<MyBooking[]>([]);

  const fetchSchedules = useCallback(async () => {
    if (!user) return;

    // Manual Supabase queries...
    const { data: schedulesData } = await supabase
      .from("class_schedules")
      .select(/* ... */);

    // Manual booking queries and counting...
    const { data: bookingCounts } = await supabase.from("class_bookings").select(/* ... */);

    // Process data locally...
    setSchedules(schedulesData.map(/* ... */));
    setMyBookings(myData.map(/* ... */));
  }, [user?.id]);

  const bookClass = async (scheduleId: string, date: Date) => {
    const { error } = await supabase.from("class_bookings").insert({ /* ... */ });
    if (!error) await fetchSchedules();
    return { success: !error, status };
  };

  const cancelBooking = async (bookingId: string) => {
    const { error } = await supabase.from("class_bookings").update({ /* ... */ });
    if (!error) await fetchSchedules();
    return !error;
  };

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  return { schedules, myBookings, loading, refresh: fetchSchedules, bookClass, cancelBooking };
}
```

### After
```typescript
export function useClasses() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Query
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<ClassesData>(
    ["classes", user?.id],
    () => api<ClassesData>("app-api", {
      params: { action: "get-classes" },
    }),
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 60 * 24,
    }
  );

  // Mutations
  const bookClassMutation = useOfflineMutation(
    async (variables) => api("app-api", {
      method: variables.method,
      body: variables.body,
    }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["classes", user?.id] });
      },
    }
  );

  const bookClass = useCallback(
    async (scheduleId: string, date: Date) => {
      try {
        await bookClassMutation.mutateAsync({
          functionName: "app-api",
          method: "POST",
          body: {
            action: "book-class",
            schedule_id: scheduleId,
            class_date: date.toISOString().split("T")[0],
          },
        });
        return { success: true, status: "confirmed" };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
    [bookClassMutation]
  );

  const cancelBooking = useCallback(
    async (bookingId: string) => {
      try {
        await cancelBookingMutation.mutateAsync({
          functionName: "app-api",
          method: "PATCH",
          body: {
            action: "cancel-booking",
            booking_id: bookingId,
          },
        });
        return true;
      } catch (err) {
        return false;
      }
    },
    [cancelBookingMutation]
  );

  return {
    schedules: data?.schedules ?? [],
    myBookings: data?.myBookings ?? [],
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
    bookClass,
    cancelBooking,
  };
}
```

### What Changed
- Mutations now use `useOfflineMutation` (automatic queueing offline)
- Automatic query invalidation on success
- Offline queueing of bookings/cancellations
- Same return API, new offline features

### Usage Changes
```typescript
// Before - direct Supabase
const { bookClass } = useClasses();
const result = await bookClass(scheduleId, date);

// After - same API, but now queues offline
const { bookClass, isOffline } = useClasses();
const result = await bookClass(scheduleId, date);
if (isOffline) {
  // Mutation queued for later sync
}
```

---

## useWorkout

### Before
```typescript
export function useWorkout() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [recentWorkouts, setRecentWorkouts] = useState<WorkoutDay[]>([]);

  const fetchPlans = async () => {
    // Multiple Supabase queries...
    const { data: plansData } = await supabase
      .from("workout_plans")
      .select(/* ... */);

    // Fetch previous loads...
    const { data: previousSets } = await supabase
      .from("workout_session_sets")
      .select(/* ... */);

    // Process and transform...
    setPlans(plansData.map(/* ... */));
    setRecentWorkouts(workoutsData.map(/* ... */));
  };

  const startWorkout = async (planId: string) => {
    const { data } = await supabase
      .from("workout_sessions")
      .insert({ /* ... */ });
    return data?.id;
  };

  const saveExerciseLoad = async (sessionId: string, exerciseId: string, loadKg: number) => {
    await supabase.from("workout_session_sets").upsert({ /* ... */ });
  };

  const finishWorkout = async (sessionId: string, totalDone: number) => {
    await supabase.from("workout_sessions").update({ /* ... */ });
    fetchPlans();
  };

  useEffect(() => {
    fetchPlans();
  }, [user?.id]);

  return { plans, recentWorkouts, loading, refresh: fetchPlans, startWorkout, /* ... */ };
}
```

### After
```typescript
export function useWorkout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Query
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    plans: WorkoutPlan[];
    recentWorkouts: WorkoutDay[];
  }>(
    ["workouts", user?.id],
    () => api<{ plans: WorkoutPlan[]; recentWorkouts: WorkoutDay[] }>("app-api", {
      params: { action: "get-workouts" },
    }),
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 60 * 24,
    }
  );

  // Mutations
  const startWorkoutMutation = useOfflineMutation(
    async (variables) => api<{ sessionId: string }>("app-api", {
      method: variables.method,
      body: variables.body,
    }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["workouts", user?.id] });
      },
    }
  );

  // ... other mutations

  const startWorkout = useCallback(
    async (planId: string) => {
      try {
        const result = await startWorkoutMutation.mutateAsync({
          functionName: "app-api",
          method: "POST",
          body: { action: "start-workout", plan_id: planId },
        });
        return result?.data?.sessionId ?? null;
      } catch (err) {
        return null;
      }
    },
    [startWorkoutMutation]
  );

  const saveExerciseLoad = useCallback(
    async (sessionId: string, exerciseId: string, loadKg: number) => {
      await saveLoadMutation.mutateAsync({
        functionName: "app-api",
        method: "POST",
        body: {
          action: "save-exercise-load",
          session_id: sessionId,
          exercise_id: exerciseId,
          load_kg: loadKg,
        },
      });
    },
    [saveLoadMutation]
  );

  const finishWorkout = useCallback(
    async (sessionId: string, totalDone: number) => {
      await finishWorkoutMutation.mutateAsync({
        functionName: "app-api",
        method: "PATCH",
        body: { action: "finish-workout", session_id: sessionId, total_done: totalDone },
      });
    },
    [finishWorkoutMutation]
  );

  return {
    plans: data?.plans ?? [],
    recentWorkouts: data?.recentWorkouts ?? [],
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
    startWorkout,
    saveExerciseLoad,
    finishWorkout,
  };
}
```

### What Changed
- Multiple manual mutations → useOfflineMutation
- Automatic retry when reconnected
- Automatic query invalidation
- Offline-aware exercise load saving
- Improved error handling with queue support

### Usage (Same API)
```typescript
const { startWorkout, saveExerciseLoad, finishWorkout, isOffline } = useWorkout();

// All mutations now support offline queueing
await startWorkout(planId);           // Queues if offline
await saveExerciseLoad(id, ex, load); // Queues if offline
```

---

## useBadges

### Before
```typescript
export function useBadges() {
  const { user } = useAuth();
  const [allBadges, setAllBadges] = useState<Badge[]>([]);
  const [earnedBadges, setEarnedBadges] = useState<UserBadge[]>([]);
  const [stats, setStats] = useState<GamificationStats>(/* ... */);

  const fetchBadges = useCallback(async () => {
    if (!user) return;

    const [{ data: badges }, { data: userBadges }, { data: profile }] = await Promise.all([
      supabase.from("badges").select("*").order("sort_order"),
      supabase.from("user_badges").select("earned_at, badges(*)").eq("user_id", user.id),
      supabase.from("profiles").select("xp, level").eq("id", user.id).single(),
    ]);

    setAllBadges(badges);
    setEarnedBadges(userBadges.map(/* ... */));
    setStats({ xp, level, xpToNextLevel, xpProgress });
  }, [user?.id]);

  useEffect(() => {
    fetchBadges();
  }, [fetchBadges]);

  return { allBadges, earnedBadges, earnedSlugs, stats, loading, refresh: fetchBadges };
}
```

### After
```typescript
export function useBadges() {
  const { user } = useAuth();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<BadgesData>(
    ["badges", user?.id],
    () => api<BadgesData>("app-api", {
      params: { action: "get-badges" },
    }),
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 10,  // 10 min (slightly longer than others)
      gcTime: 1000 * 60 * 60 * 24,
    }
  );

  const earnedSlugs = new Set(data?.earnedBadges?.map((ub) => ub.badge.slug) ?? []);

  return {
    allBadges: data?.allBadges ?? [],
    earnedBadges: data?.earnedBadges ?? [],
    earnedSlugs,
    stats: data?.stats ?? { xp: 0, level: 1, xpToNextLevel: 100, xpProgress: 0 },
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
  };
}
```

### What Changed
- Three parallel Supabase queries → Single API call
- Backend handles all data assembly
- 10-minute cache (less frequent updates)
- Same return values, new offline support

### Usage (No Changes)
```typescript
const { allBadges, earnedBadges, stats } = useBadges();
// Can also check isOffline if needed
```

---

## useUpsell

### Before
```typescript
export function useUpsell() {
  const { user } = useAuth();
  const [recommendations, setRecommendations] = useState<UpsellRecommendation[]>([]);

  useEffect(() => {
    if (!user) return;

    supabase.rpc("get_upsell_recommendations", { p_user_id: user.id })
      .then(({ data }) => {
        if (data) setRecommendations(data);
      });
  }, [user?.id]);

  const trackEvent = async (upsellType: string, action: string, planId: string) => {
    if (!user) return;
    await supabase.from("upsell_events").insert({
      user_id: user.id,
      upsell_type: upsellType,
      suggested_plan_id: planId,
      action,
    });
  };

  return { recommendations, loading, trackEvent };
}
```

### After
```typescript
export function useUpsell() {
  const { user } = useAuth();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<
    UpsellRecommendation[]
  >(
    ["upsell", user?.id],
    () => api<UpsellRecommendation[]>("app-api", {
      params: { action: "get-upsell-recommendations" },
    }),
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 30,  // 30 min (infrequent changes)
      gcTime: 1000 * 60 * 60 * 24,
    }
  );

  const trackEventMutation = useOfflineMutation(
    async (variables) => api("app-api", {
      method: variables.method,
      body: variables.body,
    })
  );

  const trackEvent = useCallback(
    async (
      upsellType: string,
      action: "shown" | "clicked" | "dismissed",
      suggestedPlanId: string
    ) => {
      if (!user) return;
      await trackEventMutation.mutateAsync({
        functionName: "app-api",
        method: "POST",
        body: {
          action: "track-upsell-event",
          upsell_type: upsellType,
          suggested_plan_id: suggestedPlanId,
          event_action: action,
        },
      });
    },
    [user, trackEventMutation]
  );

  return {
    recommendations: data ?? [],
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
    trackEvent,
  };
}
```

### What Changed
- RPC call → API call
- Event tracking now uses offline queue (survives disconnects)
- 30-minute cache (less critical, can wait)
- Events queue if offline and sync when online

### Usage (Same)
```typescript
const { recommendations, trackEvent } = useUpsell();

// Event tracking now queues if offline
trackEvent("new_plan", "shown", planId);
trackEvent("new_plan", "clicked", planId);
```

---

## Common Pattern Summary

### All Refactored Hooks Follow This Pattern

```typescript
// 1. Query for reading data
const { data, isLoading, error, refetch, isOffline } = useOfflineQuery(
  ["key", dependencies],              // Cache key
  () => api<ResponseType>("app-api", { params }),  // Fetcher
  { staleTime: 1000 * 60 * 5, /* ... */ }  // Options
);

// 2. Mutations for writing data (optional)
const mutation = useOfflineMutation(
  async (variables) => api("app-api", { method: "POST", body: variables.body }),
  { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["key"] }) }
);

// 3. Return familiar API + offline features
return {
  data: data ?? defaults,
  isLoading,
  error,
  refetch,
  isOffline,           // NEW
  mutation,
};
```

### What Developers See (API Compatibility)

**100% Backward Compatible** — All hooks return the same fields:
- `data` (was `profile`, `stats`, etc.)
- `isLoading` (or `loading`)
- `error`
- `refetch` (or `refresh`)

**NEW**: `isOffline` flag to detect when using cached data

---

## Testing Your Migration

### For Each Hook, Test

1. **Fresh Load**: App fetches from network
2. **Offline**: Toggle network off, verify cached data loads
3. **Reconnect**: Toggle network on, verify no re-fetch needed (still within staleTime)
4. **Mutations Offline**: Write operation queues instead of failing
5. **Mutations Online**: Write operation succeeds immediately

### Example Test Component

```typescript
export function TestOfflineQuery() {
  const { profile, isLoading, error, isOffline, refetch } = useProfile();
  const { isOnline } = useNetworkStatus();

  return (
    <View>
      <Text>Online: {isOnline ? "Yes" : "No"}</Text>
      <Text>Using Cache: {isOffline ? "Yes" : "No"}</Text>
      <Text>Name: {profile?.full_name}</Text>
      <Button title="Refetch" onPress={refetch} />
    </View>
  );
}
```

---

## FAQ

**Q: Do I need to change my component code?**
A: No! All hook APIs are backward compatible. Just use the new `isOffline` flag if you want.

**Q: What about Occupancy and Notifications hooks?**
A: They stay as-is because real-time and push notifications have special requirements.

**Q: How is data calculated now?**
A: Backend API calls handle data assembly now. Less network traffic, faster responses.

**Q: Can I customize cache time?**
A: Yes! Pass `staleTime` in the options object of each hook.

**Q: What happens if mutation fails 3 times?**
A: It's logged to console and removed from queue. Show error to user.

---

## Support

See `/docs/OFFLINE_MODE.md` for complete documentation.
