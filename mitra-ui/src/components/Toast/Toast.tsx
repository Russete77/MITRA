// ============================================================================
// MITRA Design System - Toast
// ============================================================================

import React, { useEffect, useRef } from "react";
import { View, Text, Pressable, Animated, StyleSheet } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";
import { shadows } from "../../tokens/shadows";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastProps {
  /** Mensagem exibida */
  message: string;
  /** Tipo visual */
  type?: ToastType;
  /** Visível */
  visible: boolean;
  /** Callback ao dispensar */
  onDismiss?: () => void;
  /** Duração em ms (0 = permanente) */
  duration?: number;
}

const typeColors: Record<ToastType, { bg: string; accent: string; text: string }> = {
  success: { bg: colors.successLight, accent: colors.success, text: colors.successDark },
  error: { bg: colors.errorLight, accent: colors.error, text: colors.errorDark },
  warning: { bg: colors.warningLight, accent: colors.warning, text: colors.warningDark },
  info: { bg: colors.infoLight, accent: colors.info, text: colors.infoDark },
};

export function Toast({
  message,
  type = "info",
  visible,
  onDismiss,
  duration = 3000,
}: ToastProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start();

      if (duration > 0) {
        const timer = setTimeout(() => onDismiss?.(), duration);
        return () => clearTimeout(timer);
      }
    } else {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -20, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, duration]);

  if (!visible) return null;

  const tc = typeColors[type];

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: tc.bg, borderLeftColor: tc.accent, opacity, transform: [{ translateY }] },
      ]}
    >
      <Text style={[styles.message, { color: tc.text }]} numberOfLines={2}>
        {message}
      </Text>
      {onDismiss && (
        <Pressable onPress={onDismiss} hitSlop={8} accessibilityLabel="Fechar">
          <Text style={[styles.dismiss, { color: tc.text }]}>✕</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    borderLeftWidth: 4,
    ...shadows.medium,
    marginHorizontal: spacing.lg,
  },
  message: {
    flex: 1,
    fontFamily: typography.bodySmall.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    lineHeight: typography.bodySmall.lineHeight,
  },
  dismiss: {
    marginLeft: spacing.sm,
    fontSize: 16,
    fontWeight: "600",
  },
});
