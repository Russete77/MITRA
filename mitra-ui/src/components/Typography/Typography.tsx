// ============================================================================
// MITRA Design System - Typography
// ============================================================================
// Componente de texto tipado conforme escala tipográfica do doc v4
// ============================================================================

import React from "react";
import { Text, type TextProps, type TextStyle } from "react-native";
import { typography, type TypographyToken } from "../../tokens/typography";
import { colors } from "../../tokens/colors";

export interface TypographyProps extends TextProps {
  /** Variante da escala tipográfica */
  variant?: TypographyToken;
  /** Cor (padrão: dark) */
  color?: string;
  /** Alinhamento */
  align?: "left" | "center" | "right";
  children: React.ReactNode;
}

export function Typography({
  variant = "body",
  color = colors.dark,
  align = "left",
  style,
  children,
  ...textProps
}: TypographyProps) {
  const t = typography[variant];

  return (
    <Text
      style={[
        {
          fontFamily: t.fontFamily,
          fontSize: t.fontSize,
          lineHeight: t.lineHeight,
          fontWeight: t.fontWeight,
          color,
          textAlign: align,
        } as TextStyle,
        style,
      ]}
      {...textProps}
    >
      {children}
    </Text>
  );
}
