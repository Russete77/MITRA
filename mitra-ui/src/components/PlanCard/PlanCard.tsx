// ============================================================================
// MITRA Design System - PlanCard
// ============================================================================
// Card de plano de assinatura da academia
// ============================================================================

import React from "react";
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";
import { shadows } from "../../tokens/shadows";
import { Button } from "../Button";
import { Badge } from "../Badge";

export interface PlanCardProps {
  /** Nome do plano */
  name: string;
  /** Preço mensal (em reais) */
  price: number;
  /** Descrição curta */
  description?: string;
  /** Lista de benefícios */
  benefits?: string[];
  /** Alias de `benefits` — compatibilidade com telas */
  features?: string[];
  /** Destaque (plano recomendado) */
  featured?: boolean;
  /** É o plano atual do usuário (desabilita o botão) */
  isCurrentPlan?: boolean;
  /** Acesso multi-unidade (compõe benefício automático) */
  multiGymAccess?: boolean;
  /** Aulas especiais inclusas (compõe benefício automático) */
  specialClasses?: boolean;
  /** Callback ao selecionar */
  onSelect?: () => void;
  /** Texto do botão */
  buttonLabel?: string;
  /** Estilo adicional */
  style?: StyleProp<ViewStyle>;
}

export function PlanCard({
  name,
  price,
  description,
  benefits,
  features,
  featured = false,
  isCurrentPlan = false,
  multiGymAccess,
  specialClasses,
  onSelect,
  buttonLabel,
  style,
}: PlanCardProps) {
  const resolvedBenefits: string[] = [
    ...(benefits ?? features ?? []),
    ...(multiGymAccess ? ["Acesso a todas as unidades"] : []),
    ...(specialClasses ? ["Aulas especiais inclusas"] : []),
  ];
  const resolvedButtonLabel = buttonLabel ?? (isCurrentPlan ? "Plano atual" : "Assinar");
  return (
    <View
      style={[
        styles.container,
        featured && styles.featured,
        style,
      ]}
    >
      {featured && (
        <Badge label="Recomendado" variant="primary" style={styles.badge} />
      )}

      <Text style={styles.name}>{name}</Text>

      <View style={styles.priceRow}>
        <Text style={styles.currency}>R$</Text>
        <Text style={styles.price}>{price.toFixed(0)}</Text>
        <Text style={styles.period}>/mês</Text>
      </View>

      {description && (
        <Text style={styles.description}>{description}</Text>
      )}

      {resolvedBenefits.length > 0 && (
        <View style={styles.benefits}>
          {resolvedBenefits.map((b, i) => (
            <View key={i} style={styles.benefitRow}>
              <Text style={styles.checkmark}>✓</Text>
              <Text style={styles.benefitText}>{b}</Text>
            </View>
          ))}
        </View>
      )}

      <Button
        title={resolvedButtonLabel}
        variant={featured ? "primary" : "outline"}
        fullWidth
        disabled={isCurrentPlan}
        onPress={onSelect}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.grayLight,
    ...shadows.light,
  },
  featured: {
    borderColor: colors.primary,
    borderWidth: 2,
    ...shadows.medium,
  },
  badge: {
    marginBottom: spacing.md,
  },
  name: {
    fontFamily: typography.h3.fontFamily,
    fontSize: typography.h3.fontSize,
    fontWeight: typography.h3.fontWeight,
    color: colors.dark,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  currency: {
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.gray,
    marginRight: 2,
  },
  price: {
    fontFamily: typography.stat.fontFamily,
    fontSize: typography.stat.fontSize,
    fontWeight: typography.stat.fontWeight,
    color: colors.dark,
  },
  period: {
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.gray,
    marginLeft: 2,
  },
  description: {
    fontFamily: typography.bodySmall.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    color: colors.gray,
    marginBottom: spacing.lg,
  },
  benefits: {
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },
  benefitRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  checkmark: {
    color: colors.success,
    fontSize: 16,
    fontWeight: "700",
  },
  benefitText: {
    fontFamily: typography.bodySmall.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    color: colors.dark,
    flex: 1,
  },
  button: {
    marginTop: spacing.sm,
  },
});
