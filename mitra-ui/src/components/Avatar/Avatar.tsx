// ============================================================================
// MITRA Design System - Avatar
// ============================================================================

import React from "react";
import { View, Text, Image, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";

export type AvatarSize = "sm" | "md" | "lg" | "xl";

export interface AvatarProps {
  /** URL da imagem */
  imageUrl?: string | null;
  /** Alias de `imageUrl` — compatibilidade com telas */
  uri?: string | null;
  /** Nome para gerar iniciais (fallback) */
  name?: string;
  /** Tamanho */
  size?: AvatarSize;
  /** Estilo adicional */
  style?: StyleProp<ViewStyle>;
}

const sizeMap: Record<AvatarSize, number> = {
  sm: 32,
  md: 40,
  lg: 56,
  xl: 80,
};

const fontSizeMap: Record<AvatarSize, number> = {
  sm: 12,
  md: 14,
  lg: 20,
  xl: 28,
};

function getInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  imageUrl,
  uri,
  name,
  size = "md",
  style,
}: AvatarProps) {
  const resolvedUrl = imageUrl ?? uri;
  const dim = sizeMap[size];
  const fs = fontSizeMap[size];

  const containerStyle: ViewStyle = {
    width: dim,
    height: dim,
    borderRadius: borderRadius.full,
    overflow: "hidden",
  };

  if (resolvedUrl) {
    return (
      <View style={[containerStyle, style]}>
        <Image
          source={{ uri: resolvedUrl }}
          style={{ width: dim, height: dim }}
          accessibilityLabel={name || "Avatar"}
        />
      </View>
    );
  }

  return (
    <View
      style={[containerStyle, styles.fallback, style]}
      accessibilityLabel={name || "Avatar"}
    >
      <Text style={[styles.initials, { fontSize: fs }]}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    fontFamily: typography.button.fontFamily,
    fontWeight: typography.button.fontWeight,
    color: colors.dark,
  },
});
