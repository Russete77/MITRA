// ============================================================================
// MITRA Design System - Badge
// ============================================================================

import React from "react";
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { typography, fontFamily } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";

export type BadgeVariant = "primary" | "success" | "error" | "warning" | "info" | "neutral" | "default";

export interface BadgeProps {
  /** Texto do badge */
  label: string;
  /** Variante de cor */
  variant?: BadgeVariant;
  /** Tamanho */
  size?: "sm" | "md";
  /** Estilo adicional */
  style?: StyleProp<ViewStyle>;
}

// MITRA tag: amarelo + ink por padrão.
const variantColors: Record<BadgeVariant, { bg: string; text: string }> = {
  primary: { bg: colors.yellow, text: colors.ink },
  default: { bg: colors.yellow, text: colors.ink },
  success: { bg: colors.success, text: colors.white },
  error: { bg: colors.error, text: colors.white },
  warning: { bg: colors.warning, text: colors.ink },
  info: { bg: colors.info, text: colors.white },
  neutral: { bg: colors.ink, text: colors.yellow },
};

export function Badge({
  label,
  variant = "primary",
  size = "md",
  style,
}: BadgeProps) {
  const vc = variantColors[variant];

  return (
    <View
      style={[
        styles.base,
        size === "sm" && styles.sm,
        { backgroundColor: vc.bg },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          size === "sm" && styles.textSm,
          { color: vc.text },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm, // 0 — square (MITRA)
  },
  sm: {
    paddingHorizontal: spacing.sm - 2,
    paddingVertical: 2,
  },
  text: {
    fontFamily: fontFamily.mono,
    fontSize: 10.5,
    fontWeight: typography.label.fontWeight,
    lineHeight: typography.label.lineHeight,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  textSm: {
    fontSize: 10,
    lineHeight: 14,
  },
});
