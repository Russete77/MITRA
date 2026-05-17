// ============================================================================
// MITRA Design System - Button
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5.3, Tabela 28
// 5 variantes: Primary, Secondary, Outline, Ghost, Disabled
// ============================================================================

import React from "react";
import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";

// ── Tipos ────────────────────────────────────────────────────────────────────

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<PressableProps, "style"> {
  /** Texto do botão */
  title: string;
  /** Variante visual — conforme Tabela 28 do doc v4 */
  variant?: ButtonVariant;
  /** Tamanho */
  size?: ButtonSize;
  /** Estado de carregamento */
  loading?: boolean;
  /** Desabilitado */
  disabled?: boolean;
  /** Ícone à esquerda */
  leftIcon?: React.ReactNode;
  /** Ícone à direita */
  rightIcon?: React.ReactNode;
  /** Largura total */
  fullWidth?: boolean;
  /** Estilo adicional para o container */
  style?: StyleProp<ViewStyle>;
  /** Estilo adicional para o texto */
  textStyle?: StyleProp<TextStyle>;
}

// ── Estilos por variante (Tabela 28) ─────────────────────────────────────────

const variantStyles: Record<
  ButtonVariant,
  { container: ViewStyle; text: TextStyle; pressedContainer: ViewStyle }
> = {
  /** Primary: Fundo #F5A623, Texto #1A1A1A */
  primary: {
    container: {
      backgroundColor: colors.primary,
      borderWidth: 0,
    },
    text: {
      color: colors.dark,
    },
    pressedContainer: {
      backgroundColor: colors.primaryDark,
    },
  },
  /** Secondary: Fundo #1A1A1A, Texto #FFFFFF */
  secondary: {
    container: {
      backgroundColor: colors.dark,
      borderWidth: 0,
    },
    text: {
      color: colors.white,
    },
    pressedContainer: {
      backgroundColor: "#333333",
    },
  },
  /** Outline: Fundo transparente, Texto #F5A623, Borda #F5A623 */
  outline: {
    container: {
      backgroundColor: "transparent",
      borderWidth: 2,
      borderColor: colors.primary,
    },
    text: {
      color: colors.primary,
    },
    pressedContainer: {
      backgroundColor: colors.primaryLight,
    },
  },
  /** Ghost: Fundo transparente, Texto #6B6B6B */
  ghost: {
    container: {
      backgroundColor: "transparent",
      borderWidth: 0,
    },
    text: {
      color: colors.gray,
    },
    pressedContainer: {
      backgroundColor: "rgba(0, 0, 0, 0.05)",
    },
  },
};

/** Disabled: Fundo #E5E5E5, Texto #6B6B6B (aplicado sobre qualquer variante) */
const disabledStyles = {
  container: {
    backgroundColor: colors.grayLight,
    borderWidth: 0,
    borderColor: "transparent",
  } as ViewStyle,
  text: {
    color: colors.gray,
  } as TextStyle,
};

// ── Tamanhos ─────────────────────────────────────────────────────────────────

const sizeStyles: Record<ButtonSize, { container: ViewStyle; text: TextStyle }> = {
  sm: {
    container: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderRadius: borderRadius.md,
    },
    text: {
      fontSize: 14,
      lineHeight: 20,
    },
  },
  md: {
    container: {
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.xl,
      borderRadius: borderRadius.md,
    },
    text: {
      fontSize: typography.button.fontSize,
      lineHeight: typography.button.lineHeight,
    },
  },
  lg: {
    container: {
      paddingVertical: spacing.lg,
      paddingHorizontal: spacing["2xl"],
      borderRadius: borderRadius.md,
    },
    text: {
      fontSize: 18,
      lineHeight: 26,
    },
  },
};

// ── Componente ───────────────────────────────────────────────────────────────

export function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  style,
  textStyle,
  onPress,
  ...pressableProps
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const vStyles = variantStyles[variant];
  const sStyles = sizeStyles[size];

  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.base,
        sStyles.container,
        vStyles.container,
        pressed && !isDisabled && vStyles.pressedContainer,
        isDisabled && disabledStyles.container,
        fullWidth && styles.fullWidth,
        style,
      ]}
      {...pressableProps}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={isDisabled ? colors.gray : vStyles.text.color}
        />
      ) : (
        <>
          {leftIcon && <>{leftIcon}</>}
          <Text
            style={[
              styles.text,
              sStyles.text,
              vStyles.text,
              isDisabled && disabledStyles.text,
              leftIcon ? { marginLeft: spacing.sm } : undefined,
              rightIcon ? { marginRight: spacing.sm } : undefined,
              textStyle,
            ]}
          >
            {title}
          </Text>
          {rightIcon && <>{rightIcon}</>}
        </>
      )}
    </Pressable>
  );
}

// ── Base Styles ──────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  fullWidth: {
    alignSelf: "stretch",
    width: "100%",
  },
  text: {
    fontFamily: typography.button.fontFamily,
    fontWeight: typography.button.fontWeight,
    textAlign: "center",
  },
});
