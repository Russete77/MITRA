// ============================================================================
// MITRA App — Hooks (barrel export)
// ============================================================================

// Legacy hook — manter para compatibilidade (descontinuado em favor de TanStack Query)
export { useQuery } from "./useQuery";

// Domain hooks — agora usando TanStack Query com offline support
export { useProfile } from "./useProfile";
export { useOccupancy } from "./useOccupancy";
export { useCheckins } from "./useCheckins";
export { useWorkout } from "./useWorkout";
export { useNotifications } from "./useNotifications";
export { useClasses } from "./useClasses";
export { useBadges } from "./useBadges";
export { useUpsell } from "./useUpsell";
export { useAiCoach } from "./useAiCoach";

// Offline hooks
export { useOfflineQuery, useOfflineMutation, useOfflineQueueLength } from "./useOfflineQuery";
export { useNetworkStatus } from "./useNetworkStatus";
