// ============================================================================
// MITRA Design System - Card
// ============================================================================
// Border radius 12px (cards) conforme doc v4, Seção 5.2
// Sombra leve por padrão
// ============================================================================

import React from "react";
import { View, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";
import { shadows } from "../../tokens/shadows";

export interface CardProps {
  children: React.ReactNode;
  /** Variante visual */
  variant?: "elevated" | "outlined" | "filled";
  /** Padding interno */
  padding?: "none" | "sm" | "md" | "lg";
  /** Estilo adicional */
  style?: StyleProp<ViewStyle>;
}

const paddingMap = {
  none: 0,
  sm: spacing.sm,
  md: spacing.lg,
  lg: spacing.xl,
};

export function Card({
  children,
  variant = "elevated",
  padding = "md",
  style,
}: CardProps) {
  return (
    <View
      style={[
        styles.base,
        { padding: paddingMap[padding] },
        variant === "elevated" && styles.elevated,
        variant === "outlined" && styles.outlined,
        variant === "filled" && styles.filled,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: borderRadius.lg, // 0 — square (MITRA é flat)
    overflow: "hidden",
  },
  // MITRA é flat: "elevated" vira hairline ink10, sem sombra.
  elevated: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.ink10,
    ...shadows.none,
  },
  outlined: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.ink10,
  },
  filled: {
    backgroundColor: colors.paperDeep,
  },
});
