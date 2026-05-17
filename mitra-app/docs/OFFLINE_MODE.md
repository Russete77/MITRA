# MITRA App — Offline Mode Implementation

## Overview

MITRA Academia now supports **offline mode** with automatic data synchronization when connectivity is restored. The implementation uses **TanStack Query** for caching and **AsyncStorage** for persistent storage.

## Architecture

### Core Components

1. **TanStack Query Client** (`src/lib/query-client.ts`)
   - Configures QueryClient with sensible defaults for mobile
   - 5-minute stale time for fresh data
   - 24-hour garbage collection
   - AsyncStorage persistence

2. **Offline Queue** (`src/lib/offline-queue.ts`)
   - Queues mutations when offline
   - Persists to AsyncStorage
   - Retries up to 3 times when online
   - Singleton pattern for easy access

3. **Query Provider** (`src/providers/QueryProvider.tsx`)
   - Wraps app with TanStack Query persistence
   - Initializes offline queue on startup
   - Integrates network status monitoring

4. **Network Status Hook** (`src/hooks/useNetworkStatus.ts`)
   - Monitors network connectivity
   - Automatically processes queue when online
   - Falls back gracefully if NetInfo unavailable

5. **Offline Hooks** (`src/hooks/useOfflineQuery.ts`)
   - `useOfflineQuery`: TanStack Query wrapper with offline support
   - `useOfflineMutation`: Mutation wrapper with offline queue
   - `useOfflineQueueLength`: Monitor pending mutations

## How It Works

### Data Fetching (Queries)

```typescript
import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { api } from "@/lib/api";

export function useProfile() {
  const { user } = useAuth();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<MitraProfile>(
    ["profile", user?.id],  // Query key for caching
    () => api<MitraProfile>("app-api", {
      params: { action: "get-profile" },
    }),
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5,    // 5 minutes
      gcTime: 1000 * 60 * 60 * 24, // 24 hours
    }
  );

  return { profile: data, isLoading, error, refetch, isOffline };
}
```

**Features:**
- Automatically uses cached data when offline
- Shows `isOffline` flag when using stale cache
- Refetch attempts when online
- Persistent storage via AsyncStorage

### Mutations (Write Operations)

```typescript
import { useOfflineMutation } from "@/hooks/useOfflineQuery";
import { api } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  const mutation = useOfflineMutation(
    async (variables: { name: string; email: string }) =>
      api("app-api", {
        method: "POST",
        body: { action: "update-profile", ...variables },
      }),
    {
      onSuccess: () => {
        // Invalidate related queries
        queryClient.invalidateQueries({ queryKey: ["profile"] });
      },
    }
  );

  return mutation;
}
```

**Features:**
- Queues mutations when offline
- Auto-retries when online
- Persists up to 3 retry attempts
- Invalidates queries on success
- Shows `isOffline` flag

### Network Monitoring

```typescript
import { useNetworkStatus } from "@/hooks/useNetworkStatus";

export function MyComponent() {
  const { isOnline, isConnected, type } = useNetworkStatus();

  return (
    <View>
      {!isOnline && <OfflineBanner />}
      {isConnected && <Text>Connected via {type}</Text>}
    </View>
  );
}
```

### Offline Banner

```typescript
import { OfflineBanner } from "@/components/OfflineBanner";

export function MyScreen() {
  return (
    <>
      <OfflineBanner />
      <YourContent />
    </>
  );
}
```

## Refactored Hooks

All domain hooks now use TanStack Query:

- ✅ `useProfile` — User profile with offline cache
- ✅ `useCheckins` — Check-in history and stats
- ✅ `useClasses` — Class schedules and bookings
- ✅ `useWorkout` — Workout plans and sessions
- ✅ `useBadges` — Achievements and gamification
- ✅ `useUpsell` — Smart upsell recommendations
- ℹ️ `useOccupancy` — Real-time, not cached (kept as-is)
- ℹ️ `useNotifications` — Push notifications (kept as-is)

## Configuration

### Cache Duration

Adjust in `src/lib/query-client.ts`:

```typescript
defaultOptions: {
  queries: {
    staleTime: 1000 * 60 * 5,        // 5 min
    gcTime: 1000 * 60 * 60 * 24,     // 24 hours
    refetchOnWindowFocus: false,
    retry: 1,
  },
}
```

### Offline Queue Retry Policy

Adjust in `src/lib/offline-queue.ts`:

```typescript
const MAX_RETRIES = 3;  // Retry up to 3 times
```

### Per-Query Overrides

```typescript
const { data, ...rest } = useOfflineQuery(
  ["key"],
  fetcher,
  {
    staleTime: 1000 * 60 * 30,  // 30 min instead of 5
    gcTime: Infinity,            // Keep forever
  }
);
```

## Storage

### AsyncStorage Keys

- `@mitra_offline_queue` — Pending mutations
- `TanStackQuery` (automatic) — Query cache

### Clearing Cache

```typescript
import { resetQueryClient } from "@/lib/query-client";
import { getOfflineQueue } from "@/lib/offline-queue";

// On logout
resetQueryClient();
await getOfflineQueue().clear();
```

## Monitoring

### Queue Status

```typescript
import { useOfflineQueueLength } from "@/hooks/useOfflineQuery";

export function QueueIndicator() {
  const pendingCount = useOfflineQueueLength();

  return (
    <Badge count={pendingCount} />
  );
}
```

### Console Logging

All offline operations log to console (dev/debug):

```
[OfflineQueue] Mutação enfileirada: app-api
[OfflineQueue] Processando 2 mutações pendentes
[OfflineQueue] Mutação xxx processada com sucesso
[useNetworkStatus] NetInfo não disponível, usando fallback
```

## Error Handling

### Query Errors

```typescript
const { data, error, isOffline, isLoading } = useOfflineQuery(/*...*/);

if (isOffline && data) {
  return <CachedDataView data={data} />;
}

if (error && !data) {
  return <ErrorView error={error} />;
}
```

### Mutation Errors

```typescript
const mutation = useOfflineMutation(/*...*/);

if (mutation.isOffline) {
  // Queued for later processing
  showToast("Salvo para sincronizar quando online");
}

if (mutation.error && !mutation.isOffline) {
  // Real error while online
  showToast("Erro: " + mutation.error);
}
```

## Best Practices

### 1. Use Consistent Query Keys

```typescript
// Good
["profile", userId]
["checkins", userId, month, year]
["classes", gymId]

// Bad
["profile"]  // Non-unique across users
["data"]     // Too generic
```

### 2. Invalidate Related Queries

```typescript
const queryClient = useQueryClient();

const mutation = useOfflineMutation(/*...*/);

mutation.onSuccess = () => {
  // Invalidate all related queries
  queryClient.invalidateQueries({ queryKey: ["checkins"] });
  queryClient.invalidateQueries({ queryKey: ["badges"] });
};
```

### 3. Show Offline State

```typescript
const { data, isOffline } = useOfflineQuery(/*...*/);

<>
  {isOffline && <Text style={styles.staleNotice}>Usando dados em cache</Text>}
  <DataView data={data} />
</>
```

### 4. Handle Long-Lived Sessions

Offline queue processes automatically when online. Monitor with:

```typescript
const { isOnline } = useNetworkStatus();
const pendingCount = useOfflineQueueLength();

useEffect(() => {
  if (isOnline && pendingCount > 0) {
    showToast(`Sincronizando ${pendingCount} alterações...`);
  }
}, [isOnline, pendingCount]);
```

## Migration Guide

### From Old `useQuery`

**Before:**
```typescript
import { useQuery } from "@/hooks/useQuery";

const { data, isLoading, error, refetch } = useQuery(
  () => supabase.from("profiles").select("*").single(),
  [user?.id]
);
```

**After:**
```typescript
import { useOfflineQuery } from "@/hooks/useOfflineQuery";

const { data, isLoading, error, refetch } = useOfflineQuery(
  ["profile", user?.id],
  () => api<MitraProfile>("app-api", { params: { action: "get-profile" } })
);
```

### From Supabase Direct

**Before:**
```typescript
const { data } = await supabase
  .from("profiles")
  .select("*")
  .eq("id", user.id)
  .single();
```

**After:**
```typescript
const { data } = await api<MitraProfile>("app-api", {
  params: { action: "get-profile" },
});
```

## Troubleshooting

### Queries Not Updating

Check query keys — they must be unique and consistent:

```typescript
// ✅ Good: Same userId always produces same key
["profile", userId]

// ❌ Bad: Different keys for same data
["profile", user?.id]  // Could be undefined
["profile"]
```

### Mutations Not Queued Offline

Ensure function is called with proper `isOffline` check:

```typescript
const { isOffline } = useNetworkStatus();

const handleSubmit = async () => {
  if (!isOffline) {
    // Only queues if actually offline
    await mutation.mutateAsync(data);
  }
};
```

### High Storage Usage

Monitor AsyncStorage:

```typescript
// Clear old cache
await resetQueryClient();

// Clear queue
await getOfflineQueue().clear();
```

## Future Enhancements

- [ ] Sync conflict resolution (last-write-wins)
- [ ] Differential sync (only changed fields)
- [ ] Background sync (when app backgrounded)
- [ ] Selective data sync (sync specific queries only)
- [ ] Queue priority levels

## References

- [TanStack Query Docs](https://tanstack.com/query/latest)
- [AsyncStorage](https://react-native-async-storage.github.io/async-storage/)
- [NetInfo](https://github.com/react-native-netinfo/react-native-netinfo)
