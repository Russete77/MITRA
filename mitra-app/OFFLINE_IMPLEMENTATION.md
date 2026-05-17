# MITRA App — Offline Mode Implementation Summary

## What Was Implemented

Complete offline mode support for MITRA Academia mobile app (Expo/React Native) using TanStack Query + AsyncStorage persistence.

## Files Created

### Core Libraries
1. **`src/lib/query-client.ts`**
   - TanStack QueryClient configuration
   - AsyncStorage persister setup
   - Global client instance management

2. **`src/lib/offline-queue.ts`**
   - Offline mutation queue system
   - Automatic retry logic (up to 3 retries)
   - AsyncStorage persistence
   - Subscription system for UI updates

### Providers
3. **`src/providers/QueryProvider.tsx`**
   - PersistQueryClientProvider wrapper
   - Offline queue initialization
   - Network status integration

### Hooks
4. **`src/hooks/useOfflineQuery.ts`**
   - `useOfflineQuery` — Enhanced query hook with offline support
   - `useOfflineMutation` — Enhanced mutation hook with offline queue
   - `useOfflineQueueLength` — Monitor pending mutations

5. **`src/hooks/useNetworkStatus.ts`**
   - Network connectivity monitoring
   - Automatic queue processing when online
   - Cross-platform support (Android/iOS/Web)

### Components
6. **`src/components/OfflineBanner.tsx`**
   - Visual offline indicator
   - Can be placed in layouts to show connectivity status

### Documentation
7. **`docs/OFFLINE_MODE.md`**
   - Complete implementation guide
   - Usage examples for all patterns
   - Best practices and troubleshooting

## Files Modified

### Domain Hooks (Refactored to TanStack Query)
1. **`src/hooks/useProfile.ts`**
   - ✅ Migrated to useOfflineQuery
   - ✅ Uses API wrapper instead of direct Supabase
   - ✅ Adds `isOffline` flag

2. **`src/hooks/useCheckins.ts`**
   - ✅ Migrated to useOfflineQuery
   - ✅ Monthly data caching with month/year in key
   - ✅ Offline support for history/stats

3. **`src/hooks/useClasses.ts`**
   - ✅ Migrated to useOfflineQuery
   - ✅ Added useOfflineMutation for bookings
   - ✅ Offline queue for class bookings

4. **`src/hooks/useWorkout.ts`**
   - ✅ Migrated to useOfflineQuery
   - ✅ Offline mutations for workout start/finish/load-save
   - ✅ Query invalidation on success

5. **`src/hooks/useBadges.ts`**
   - ✅ Migrated to useOfflineQuery
   - ✅ Gamification data caching
   - ✅ 10-minute stale time

6. **`src/hooks/useUpsell.ts`**
   - ✅ Migrated to useOfflineQuery
   - ✅ Offline mutation for event tracking
   - ✅ 30-minute cache

7. **`src/hooks/index.ts`**
   - ✅ Added offline hook exports
   - ✅ Documented legacy vs new hooks

### Providers
8. **`src/providers/AuthProvider.tsx`**
   - ✅ Clear cache on logout
   - ✅ Clear offline queue on logout
   - ✅ Proper cleanup on sign out

### App Layout
9. **`app/_layout.tsx`**
   - ✅ Wrapped with QueryProvider
   - ✅ Maintains AuthProvider wrapper structure

### Package Dependencies
10. **`package.json`**
    - ✅ Added @tanstack/react-query
    - ✅ Added @tanstack/react-query-persist-client
    - ✅ Added @react-native-community/netinfo

## Key Features

### Query Caching
- ✅ 5-minute stale time for fresh data
- ✅ 24-hour garbage collection
- ✅ Per-query customization support
- ✅ Automatic AsyncStorage persistence

### Offline Mutations
- ✅ Automatic queueing when offline
- ✅ Persists to AsyncStorage
- ✅ Automatic retry (max 3 times) when online
- ✅ Clean error handling and reporting

### Network Monitoring
- ✅ Real-time connectivity detection
- ✅ Automatic queue processing on reconnect
- ✅ Cross-platform support (iOS/Android/Web)
- ✅ Graceful fallback if NetInfo unavailable

### Developer Experience
- ✅ Console logging for offline operations
- ✅ Easy queue status monitoring
- ✅ Simple offline state detection in components
- ✅ Comprehensive documentation and examples

## Usage Examples

### Basic Query with Offline Support
```typescript
const { data, isLoading, error, refetch, isOffline } = useOfflineQuery(
  ["profile", userId],
  () => api<Profile>("app-api", { params: { action: "get-profile" } }),
  { staleTime: 1000 * 60 * 5 }
);

if (isOffline && data) {
  return <Text>Usando dados em cache</Text>;
}
```

### Mutation with Offline Queue
```typescript
const mutation = useOfflineMutation(
  async (data) => api("app-api", { method: "POST", body: data }),
  {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["key"] })
  }
);

mutation.mutate({ action: "update-profile", name: "João" });
```

### Network Status
```typescript
const { isOnline } = useNetworkStatus();

return (
  <>
    {!isOnline && <OfflineBanner />}
    <Content />
  </>
);
```

## Hooks That Stay as-is

- ✅ `useOccupancy` — Real-time data, cannot cache
- ✅ `useNotifications` — Push notifications, special handling
- ✅ `useQuery` — Legacy hook, kept for compatibility

## Architecture Diagram

```
┌─────────────────────────────────────────────────────┐
│                  App (_layout.tsx)                   │
└─────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────┐
│            AuthProvider + QueryProvider              │
│         (src/providers/AuthProvider.tsx)             │
│         (src/providers/QueryProvider.tsx)            │
└─────────────────────────────────────────────────────┘
                          ↓
        ┌──────────────────┬──────────────────┐
        ↓                  ↓                  ↓
   Screens            Domain Hooks        Network
  (Tabs, etc)     (useProfile, etc)       (useNetworkStatus)
                         ↓
                  TanStack Query
                    (useOfflineQuery/
                   useOfflineMutation)
                         ↓
        ┌────────────────────────────────┐
        ↓                                ↓
    Query Client              Offline Queue
    (QueryClient)             (OfflineQueue)
        ↓                                ↓
  AsyncStorage Persister      AsyncStorage Queue
  (Query Cache)               (Pending Mutations)
```

## Storage

### AsyncStorage Keys
- `@mitra_offline_queue` — Pending mutations
- `TanStackQuery` — Query cache (automatic)

### Storage Limits
- AsyncStorage: ~5MB on most devices
- Cleanup: 24-hour auto garbage collection
- Manual: `resetQueryClient()` clears all

## Performance Considerations

### Memory
- Queries cached in memory + disk
- Max 24-hour retention
- Offline queue keeps only pending mutations

### Network
- Refetch only when stale (5+ min)
- Background processing of queue
- Exponential backoff on retries (via retry counter)

### Battery
- No background sync (respects user's internet state)
- Efficient AsyncStorage persistence
- Network change listeners only when needed

## Testing Recommendations

1. **Offline Mode**
   - Use DevTools → Network Tab → Offline
   - Or physically disable WiFi/cellular

2. **Queue Processing**
   - Monitor `useOfflineQueueLength()` hook
   - Check AsyncStorage in DevTools

3. **Sync Conflicts**
   - Create mutation offline, modify online
   - Last-write-wins is current strategy

## Deployment Notes

### Dependencies
- TanStack Query v5.64.1+
- AsyncStorage v3.0.1+ (already installed)
- NetInfo v12.0.0+ (optional, has fallback)

### Configuration
- No additional environment variables needed
- Cache durations configurable in code
- Storage keys use standard prefixes

### Backwards Compatibility
- All existing hooks maintain same API
- `isOffline` flag is new but optional
- Legacy `useQuery` still works (deprecated)

## Next Steps

1. **Update API Layer** — Ensure all endpoints return proper format
2. **Test Offline Scenarios** — Verify queue retry logic
3. **Monitor Logs** — Check for any offline-related errors
4. **Customize Cache Duration** — Adjust per domain needs
5. **Add Offline Banner** — Integrate in key screens

## Support Files

- Full documentation: `docs/OFFLINE_MODE.md`
- Implementation details in each file header
- TypeScript types for all components
- Error handling and logging throughout
