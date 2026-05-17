// ============================================================================
// MITRA Design System - OccupancyBar
// ============================================================================
// Indicador de ocupação em tempo real (F3 do PRD)
// Low = verde (#27AE60), Medium = amarelo (#F5A623), High = vermelho (#E74C3C)
// ============================================================================

import React from "react";
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";

export type OccupancyLevel = "low" | "medium" | "high";

export interface OccupancyBarProps {
  /** Número atual de pessoas */
  current: number;
  /** Capacidade máxima */
  capacity: number;
  /** Mostrar texto do percentual */
  showLabel?: boolean;
  /** Altura da barra */
  height?: number;
  /** Nível explícito (sobrepõe o cálculo automático) */
  level?: OccupancyLevel;
  /** Estilo adicional */
  style?: StyleProp<ViewStyle>;
}

function getLevel(pct: number): OccupancyLevel {
  if (pct < 50) return "low";
  if (pct < 80) return "medium";
  return "high";
}

const levelColors: Record<OccupancyLevel, string> = {
  low: colors.occupancyLow,
  medium: colors.occupancyMedium,
  high: colors.occupancyHigh,
};

const levelLabels: Record<OccupancyLevel, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};

export function OccupancyBar({
  current,
  capacity,
  showLabel = true,
  height = 8,
  level: levelProp,
  style,
}: OccupancyBarProps) {
  const pct = capacity > 0 ? Math.min((current / capacity) * 100, 100) : 0;
  const level = levelProp ?? getLevel(pct);
  const barColor = levelColors[level];

  return (
    <View style={[styles.container, style]}>
      {showLabel && (
        <View style={styles.labelRow}>
          <Text style={[styles.labelText, { color: barColor }]}>
            {levelLabels[level]}
          </Text>
          <Text style={styles.countText}>
            {current}/{capacity}
          </Text>
        </View>
      )}
      <View style={[styles.track, { height }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${pct}%`,
              backgroundColor: barColor,
              height,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {},
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  labelText: {
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    fontWeight: typography.label.fontWeight,
    textTransform: "uppercase",
  },
  countText: {
    fontFamily: typography.caption.fontFamily,
    fontSize: typography.caption.fontSize,
    color: colors.gray,
  },
  track: {
    width: "100%",
    backgroundColor: colors.grayLight,
    borderRadius: borderRadius.pill,
    overflow: "hidden",
  },
  fill: {
    borderRadius: borderRadius.pill,
  },
});
