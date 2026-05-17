// ============================================================================
// MITRA Design System - Skeleton
// ============================================================================
// Placeholder de carregamento com animação de pulse
// ============================================================================

import React, { useEffect, useRef } from "react";
import { View, Animated, StyleSheet, type DimensionValue, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { borderRadius as br } from "../../tokens/borders";

export interface SkeletonProps {
  /** Largura (número ou DimensionValue como "100%") */
  width?: DimensionValue;
  /** Altura */
  height?: number;
  /** Border radius */
  borderRadius?: number;
  /** Circular (avatar placeholder) */
  circle?: boolean;
  /** Estilo adicional */
  style?: ViewStyle;
}

export function Skeleton({
  width = "100%",
  height = 16,
  borderRadius = br.sm,
  circle = false,
  style,
}: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, []);

  const size = circle ? (typeof height === "number" ? height : 40) : undefined;

  return (
    <Animated.View
      style={[
        styles.base,
        {
          width: circle ? size : width,
          height: circle ? size : height,
          borderRadius: circle ? br.full : borderRadius,
          opacity,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.grayLight,
  },
});
