// ============================================================================
// MITRA Design System - StatusBadge
// ============================================================================
// Badge de status para membros/assinaturas/pagamentos
// Contextos específicos do domínio academia
// ============================================================================

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";

export type MemberStatus = "active" | "overdue" | "cancelled" | "frozen" | "trial";
export type PaymentStatus = "confirmed" | "pending" | "failed" | "refunded";

export interface StatusBadgeProps {
  /** Status (membro ou pagamento) */
  status: MemberStatus | PaymentStatus;
  /** Texto customizado (fallback para label padrão) */
  label?: string;
}

const statusConfig: Record<string, { bg: string; text: string; defaultLabel: string }> = {
  // Membros
  active: { bg: colors.successLight, text: colors.successDark, defaultLabel: "Ativo" },
  overdue: { bg: colors.errorLight, text: colors.errorDark, defaultLabel: "Inadimplente" },
  cancelled: { bg: colors.grayLight, text: colors.gray, defaultLabel: "Cancelado" },
  frozen: { bg: colors.infoLight, text: colors.infoDark, defaultLabel: "Congelado" },
  trial: { bg: colors.warningLight, text: colors.warningDark, defaultLabel: "Trial" },
  // Pagamentos
  confirmed: { bg: colors.successLight, text: colors.successDark, defaultLabel: "Confirmado" },
  pending: { bg: colors.warningLight, text: colors.warningDark, defaultLabel: "Pendente" },
  failed: { bg: colors.errorLight, text: colors.errorDark, defaultLabel: "Falhou" },
  refunded: { bg: colors.infoLight, text: colors.infoDark, defaultLabel: "Reembolsado" },
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const config = statusConfig[status] ?? statusConfig.pending;

  return (
    <View style={[styles.container, { backgroundColor: config.bg }]}>
      <View style={[styles.dot, { backgroundColor: config.text }]} />
      <Text style={[styles.text, { color: config.text }]}>
        {label ?? config.defaultLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.pill,
    gap: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    fontWeight: typography.label.fontWeight,
  },
});
