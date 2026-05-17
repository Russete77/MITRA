// ============================================================================
// MITRA Design System - Header
// ============================================================================
// Barra de navegação superior padrão para telas do app
// ============================================================================

import React from "react";
import { View, Text, Pressable, StyleSheet, Platform, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { spacing } from "../../tokens/spacing";

export interface HeaderProps {
  /** Título */
  title: string;
  /** Subtítulo (opcional) */
  subtitle?: string;
  /** Ícone/botão esquerdo (ex: voltar) */
  leftAction?: React.ReactNode;
  /** Ícone/botão direito */
  rightAction?: React.ReactNode;
  /** Mostra um botão de voltar padrão à esquerda */
  showBack?: boolean;
  /** Callback do botão de voltar padrão */
  onBack?: () => void;
  /** Fundo transparente (overlay em imagens) */
  transparent?: boolean;
  /** Estilo adicional */
  style?: StyleProp<ViewStyle>;
}

export function Header({
  title,
  subtitle,
  leftAction,
  rightAction,
  showBack = false,
  onBack,
  transparent = false,
  style,
}: HeaderProps) {
  const left = leftAction ?? (showBack ? (
    <Pressable
      onPress={onBack}
      accessibilityRole="button"
      accessibilityLabel="Voltar"
      hitSlop={8}
    >
      <Text style={styles.backIcon}>‹</Text>
    </Pressable>
  ) : null);

  return (
    <View
      style={[
        styles.container,
        transparent ? styles.transparent : styles.opaque,
        style,
      ]}
    >
      <View style={styles.side}>{left}</View>

      <View style={styles.center}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      <View style={[styles.side, styles.sideRight]}>{rightAction}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 56,
    ...Platform.select({
      ios: { paddingTop: spacing["3xl"] },
      android: { paddingTop: spacing.lg },
      default: {},
    }),
  },
  opaque: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.grayLight,
  },
  transparent: {
    backgroundColor: "transparent",
  },
  side: {
    width: 48,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  sideRight: {
    alignItems: "flex-end",
  },
  center: {
    flex: 1,
    alignItems: "center",
  },
  title: {
    fontFamily: typography.h3.fontFamily,
    fontSize: typography.h3.fontSize,
    fontWeight: typography.h3.fontWeight,
    color: colors.dark,
  },
  subtitle: {
    fontFamily: typography.caption.fontFamily,
    fontSize: typography.caption.fontSize,
    color: colors.gray,
    marginTop: 2,
  },
  backIcon: {
    fontSize: 32,
    lineHeight: 32,
    color: colors.dark,
  },
});
