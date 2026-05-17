// ============================================================================
// MITRA Design System - Divider
// ============================================================================

import React from "react";
import { View, StyleSheet, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { spacing, type SpacingToken } from "../../tokens/spacing";

export interface DividerProps {
  /** Orientação */
  orientation?: "horizontal" | "vertical";
  /** Margem (token de spacing) */
  margin?: SpacingToken;
  /** Cor */
  color?: string;
  /** Estilo adicional */
  style?: ViewStyle;
}

export function Divider({
  orientation = "horizontal",
  margin = "lg",
  color = colors.grayLight,
  style,
}: DividerProps) {
  const isH = orientation === "horizontal";

  return (
    <View
      style={[
        {
          backgroundColor: color,
          ...(isH
            ? { height: 1, width: "100%", marginVertical: spacing[margin] }
            : { width: 1, height: "100%", marginHorizontal: spacing[margin] }),
        },
        style,
      ]}
      accessibilityRole="none"
    />
  );
}
