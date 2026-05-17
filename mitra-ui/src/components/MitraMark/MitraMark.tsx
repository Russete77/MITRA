import React from "react";
import { Text, type TextStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { fontFamily } from "../../tokens/typography";

export interface MitraMarkProps {
  size?: number;
  color?: string;
  accent?: string;
}

export function MitraMark({ size = 24, color = colors.ink, accent = colors.yellow }: MitraMarkProps) {
  const base: TextStyle = {
    fontFamily: fontFamily.display,
    fontSize: size,
    letterSpacing: -size * 0.04,
    color,
    lineHeight: size,
  };
  return (
    <Text style={base} accessibilityRole="header">
      MITR<Text style={{ ...base, color: accent }}>A</Text>
    </Text>
  );
}
