// ============================================================================
// MITRA Design System - Badge
// ============================================================================

import React from "react";
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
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

const variantColors: Record<BadgeVariant, { bg: string; text: string }> = {
  primary: { bg: colors.primaryLight, text: colors.primaryDark },
  success: { bg: colors.successLight, text: colors.successDark },
  error: { bg: colors.errorLight, text: colors.errorDark },
  warning: { bg: colors.warningLight, text: colors.warningDark },
  info: { bg: colors.infoLight, text: colors.infoDark },
  neutral: { bg: colors.grayLight, text: colors.gray },
  default: { bg: colors.grayLight, text: colors.gray },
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
    borderRadius: borderRadius.sm,
  },
  sm: {
    paddingHorizontal: spacing.sm - 2,
    paddingVertical: 2,
  },
  text: {
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    fontWeight: typography.label.fontWeight,
    lineHeight: typography.label.lineHeight,
  },
  textSm: {
    fontSize: 10,
    lineHeight: 14,
  },
});
