// ============================================================================
// MITRA Design System - Alert
// ============================================================================

import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";

export type AlertType = "success" | "error" | "warning" | "info";

export interface AlertProps {
  /** Título (opcional) */
  title?: string;
  /** Mensagem */
  message: string;
  /** Tipo visual */
  type?: AlertType;
  /** Callback ao dispensar */
  onDismiss?: () => void;
}

const typeColors: Record<AlertType, { bg: string; border: string; title: string; text: string }> = {
  success: { bg: colors.successLight, border: colors.success, title: colors.successDark, text: colors.successDark },
  error: { bg: colors.errorLight, border: colors.error, title: colors.errorDark, text: colors.errorDark },
  warning: { bg: colors.warningLight, border: colors.warning, title: colors.warningDark, text: colors.warningDark },
  info: { bg: colors.infoLight, border: colors.info, title: colors.infoDark, text: colors.infoDark },
};

export function Alert({
  title,
  message,
  type = "info",
  onDismiss,
}: AlertProps) {
  const tc = typeColors[type];

  return (
    <View style={[styles.container, { backgroundColor: tc.bg, borderLeftColor: tc.border }]}>
      <View style={styles.content}>
        {title && (
          <Text style={[styles.title, { color: tc.title }]}>{title}</Text>
        )}
        <Text style={[styles.message, { color: tc.text }]}>{message}</Text>
      </View>
      {onDismiss && (
        <Pressable onPress={onDismiss} hitSlop={8} accessibilityLabel="Fechar">
          <Text style={[styles.dismiss, { color: tc.text }]}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderLeftWidth: 4,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
  },
  content: {
    flex: 1,
  },
  title: {
    fontFamily: typography.bodySmall.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },
  message: {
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
