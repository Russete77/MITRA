// ============================================================================
// @mitra/ui — Design System & Shared Components
// ============================================================================
// MITRA Academia — Conforme Documento Técnico v4.0
// ============================================================================

// ── Tokens ───────────────────────────────────────────────────────────────────
export {
  colors,
  fontFamily,
  typography,
  spacing,
  SPACING_BASE,
  shadows,
  borderRadius,
  borderWidth,
} from "./tokens";
export type {
  ColorToken,
  TypographyToken,
  SpacingToken,
  ShadowToken,
  BorderRadiusToken,
  BorderWidthToken,
} from "./tokens";

// ── Componentes Base ─────────────────────────────────────────────────────────
export { Button } from "./components/Button";
export type { ButtonProps, ButtonVariant, ButtonSize } from "./components/Button";

export { Input } from "./components/Input";
export type { InputProps } from "./components/Input";

export { Card } from "./components/Card";
export type { CardProps } from "./components/Card";

export { Badge } from "./components/Badge";
export type { BadgeProps, BadgeVariant } from "./components/Badge";

export { Avatar } from "./components/Avatar";
export type { AvatarProps, AvatarSize } from "./components/Avatar";

export { Typography } from "./components/Typography";
export type { TypographyProps } from "./components/Typography";

export { Icon } from "./components/Icon";
export type { IconProps, IconName } from "./components/Icon";

export { LineChart, BarChart } from "./components/Chart";
export type { LineChartProps, BarChartProps } from "./components/Chart";

export { MitraMark } from "./components/MitraMark";
export type { MitraMarkProps } from "./components/MitraMark";

// ── Componentes de Feedback ──────────────────────────────────────────────────
export { Toast } from "./components/Toast";
export type { ToastProps, ToastType } from "./components/Toast";

export { Modal } from "./components/Modal";
export type { ModalProps } from "./components/Modal";

export { Alert } from "./components/Alert";
export type { AlertProps, AlertType } from "./components/Alert";

export { Skeleton } from "./components/Skeleton";
export type { SkeletonProps } from "./components/Skeleton";

// ── Componentes de Layout ────────────────────────────────────────────────────
export { Stack } from "./components/Stack";
export type { StackProps } from "./components/Stack";

export { Divider } from "./components/Divider";
export type { DividerProps } from "./components/Divider";

export { Header } from "./components/Header";
export type { HeaderProps } from "./components/Header";

// ── Componentes MITRA ────────────────────────────────────────────────────────
export { OccupancyBar } from "./components/OccupancyBar";
export type { OccupancyBarProps, OccupancyLevel } from "./components/OccupancyBar";

export { StatusBadge } from "./components/StatusBadge";
export type { StatusBadgeProps, MemberStatus, PaymentStatus } from "./components/StatusBadge";

export { PlanCard } from "./components/PlanCard";
export type { PlanCardProps } from "./components/PlanCard";

export { CheckinCard } from "./components/CheckinCard";
export type { CheckinCardProps } from "./components/CheckinCard";
