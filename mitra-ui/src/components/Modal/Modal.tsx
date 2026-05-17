// ============================================================================
// MITRA Design System - Modal
// ============================================================================

import React from "react";
import {
  Modal as RNModal,
  View,
  Text,
  Pressable,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";
import { shadows } from "../../tokens/shadows";

export interface ModalProps {
  /** Visibilidade */
  visible: boolean;
  /** Callback ao fechar */
  onClose: () => void;
  /** Título do modal */
  title?: string;
  /** Conteúdo */
  children: React.ReactNode;
  /** Mostrar botão fechar */
  showCloseButton?: boolean;
  /** Tamanho */
  size?: "sm" | "md" | "lg";
  /** Estilo do conteúdo */
  contentStyle?: ViewStyle;
}

const sizeWidths = {
  sm: 320,
  md: 400,
  lg: 520,
};

export function Modal({
  visible,
  onClose,
  title,
  children,
  showCloseButton = true,
  size = "md",
  contentStyle,
}: ModalProps) {
  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.content, { maxWidth: sizeWidths[size] }, contentStyle]}
          onPress={(e) => e.stopPropagation()}
        >
          {(title || showCloseButton) && (
            <View style={styles.header}>
              {title && <Text style={styles.title}>{title}</Text>}
              {showCloseButton && (
                <Pressable
                  onPress={onClose}
                  hitSlop={8}
                  accessibilityLabel="Fechar modal"
                  style={styles.closeBtn}
                >
                  <Text style={styles.closeTxt}>✕</Text>
                </Pressable>
              )}
            </View>
          )}
          <View style={styles.body}>{children}</View>
        </Pressable>
      </Pressable>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.backgroundOverlay,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  content: {
    width: "100%",
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    ...shadows.medium,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  title: {
    fontFamily: typography.h3.fontFamily,
    fontSize: typography.h3.fontSize,
    lineHeight: typography.h3.lineHeight,
    fontWeight: typography.h3.fontWeight,
    color: colors.dark,
    flex: 1,
  },
  closeBtn: {
    marginLeft: spacing.sm,
    padding: spacing.xs,
  },
  closeTxt: {
    fontSize: 20,
    color: colors.gray,
  },
  body: {
    padding: spacing.xl,
  },
});
