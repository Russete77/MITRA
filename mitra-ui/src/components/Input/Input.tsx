// ============================================================================
// MITRA Design System - Input
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5
// ============================================================================

import React, { useState } from "react";
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius, borderWidth } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";

export interface InputProps extends Omit<TextInputProps, "style"> {
  /** Label acima do campo */
  label?: string;
  /** Mensagem de erro */
  error?: string;
  /** Texto de ajuda */
  hint?: string;
  /** Ícone à esquerda */
  leftIcon?: React.ReactNode;
  /** Ícone à direita */
  rightIcon?: React.ReactNode;
  /** Desabilitado */
  disabled?: boolean;
  /** Estilo do container externo */
  containerStyle?: ViewStyle;
  /** Estilo do input wrapper */
  style?: ViewStyle;
}

export function Input({
  label,
  error,
  hint,
  leftIcon,
  rightIcon,
  disabled = false,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...textInputProps
}: InputProps) {
  const [focused, setFocused] = useState(false);

  const handleFocus = (e: any) => {
    setFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (e: any) => {
    setFocused(false);
    onBlur?.(e);
  };

  const borderColor = error
    ? colors.error
    : focused
      ? colors.primary
      : colors.grayLight;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}

      <View
        style={[
          styles.inputWrapper,
          { borderColor },
          focused && styles.inputFocused,
          disabled && styles.inputDisabled,
          style,
        ]}
      >
        {leftIcon && <View style={styles.iconLeft}>{leftIcon}</View>}
        <TextInput
          style={[
            styles.input,
            leftIcon ? { paddingLeft: 0 } : undefined,
            rightIcon ? { paddingRight: 0 } : undefined,
            disabled && styles.textDisabled,
          ]}
          editable={!disabled}
          placeholderTextColor={colors.gray}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...textInputProps}
        />
        {rightIcon && <View style={styles.iconRight}>{rightIcon}</View>}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      {!error && hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  label: {
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    lineHeight: typography.label.lineHeight,
    fontWeight: typography.label.fontWeight,
    color: colors.dark,
    marginBottom: spacing.xs,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: borderWidth.thin,
    borderRadius: borderRadius.md,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
  },
  inputFocused: {
    borderWidth: borderWidth.medium,
    paddingHorizontal: spacing.lg - 1, // compensar borda extra
  },
  inputDisabled: {
    backgroundColor: colors.backgroundSecondary,
    opacity: 0.6,
  },
  input: {
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    color: colors.dark,
    paddingVertical: spacing.md,
  },
  textDisabled: {
    color: colors.gray,
  },
  iconLeft: {
    marginRight: spacing.sm,
  },
  iconRight: {
    marginLeft: spacing.sm,
  },
  error: {
    fontFamily: typography.caption.fontFamily,
    fontSize: typography.caption.fontSize,
    color: colors.error,
    marginTop: spacing.xs,
  },
  hint: {
    fontFamily: typography.caption.fontFamily,
    fontSize: typography.caption.fontSize,
    color: colors.gray,
    marginTop: spacing.xs,
  },
});
