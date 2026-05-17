// ============================================================================
// MITRA Design System - Stack
// ============================================================================
// Componente de layout flexível (vertical/horizontal) com gap automático
// ============================================================================

import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { spacing, type SpacingToken } from "../../tokens/spacing";

export interface StackProps {
  children: React.ReactNode;
  /** Direção: vertical ou horizontal */
  direction?: "vertical" | "horizontal";
  /** Espaçamento entre itens (token de spacing) */
  gap?: SpacingToken;
  /** Alias de `gap` — compatibilidade com telas */
  spacing?: SpacingToken;
  /** Alinhamento no eixo transversal */
  align?: "start" | "center" | "end" | "stretch";
  /** Alinhamento no eixo principal */
  justify?: "start" | "center" | "end" | "between" | "around";
  /** Wrap */
  wrap?: boolean;
  /** Estilo adicional */
  style?: StyleProp<ViewStyle>;
}

const alignMap = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch",
} as const;

const justifyMap = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  between: "space-between",
  around: "space-around",
} as const;

export function Stack({
  children,
  direction = "vertical",
  gap,
  spacing: spacingProp,
  align = "stretch",
  justify = "start",
  wrap = false,
  style,
}: StackProps) {
  const resolvedGap: SpacingToken = gap ?? spacingProp ?? "md";
  return (
    <View
      style={[
        {
          flexDirection: direction === "horizontal" ? "row" : "column",
          gap: spacing[resolvedGap],
          alignItems: alignMap[align],
          justifyContent: justifyMap[justify],
          flexWrap: wrap ? "wrap" : "nowrap",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
