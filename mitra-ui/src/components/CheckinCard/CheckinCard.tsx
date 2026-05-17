// ============================================================================
// MITRA Design System - CheckinCard
// ============================================================================
// Card de check-in para a tela principal do aluno
// Mostra nome, foto, plano e status do check-in
// ============================================================================

import React from "react";
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { typography } from "../../tokens/typography";
import { borderRadius } from "../../tokens/borders";
import { spacing } from "../../tokens/spacing";
import { shadows } from "../../tokens/shadows";
import { Avatar } from "../Avatar";
import { StatusBadge, type MemberStatus } from "../StatusBadge";

export interface CheckinCardProps {
  /** Nome do membro (modo cartão de membro) */
  memberName?: string;
  /** Foto */
  memberPhoto?: string | null;
  /** Nome do plano */
  planName?: string;
  /** Status da assinatura */
  status?: MemberStatus;
  /** Data/hora do último check-in */
  lastCheckin?: string;
  /** Alias de `lastCheckin` — modo compacto (resumo do último check-in) */
  date?: string | null;
  /** Método do check-in (ex: facial_controlid, qrcode, manual) */
  method?: string;
  /** Acesso liberado */
  accessGranted?: boolean;
  /** Estilo adicional */
  style?: StyleProp<ViewStyle>;
}

const methodLabels: Record<string, string> = {
  facial_controlid: "Reconhecimento facial",
  facial: "Reconhecimento facial",
  qrcode: "QR Code",
  qr: "QR Code",
  manual: "Manual",
  app: "App",
};

function formatDateTime(value: string): string {
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CheckinCard({
  memberName,
  memberPhoto,
  planName,
  status,
  lastCheckin,
  date,
  method,
  accessGranted,
  style,
}: CheckinCardProps) {
  // Modo compacto: resumo do último check-in (sem dados de membro)
  if (!memberName && (date || lastCheckin)) {
    const when = date ?? lastCheckin ?? "";
    return (
      <View style={[styles.container, { borderLeftColor: colors.success }, style]}>
        <Text style={styles.compactLabel}>Último check-in</Text>
        <Text style={styles.compactValue}>
          {when ? formatDateTime(when) : "—"}
        </Text>
        {method && (
          <Text style={styles.compactMethod}>
            {methodLabels[method] ?? method}
          </Text>
        )}
      </View>
    );
  }

  const borderColor = accessGranted === true
    ? colors.success
    : accessGranted === false
      ? colors.error
      : colors.grayLight;

  return (
    <View style={[styles.container, { borderLeftColor: borderColor }, style]}>
      <View style={styles.row}>
        <Avatar name={memberName} imageUrl={memberPhoto} size="lg" />
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>{memberName}</Text>
          {planName && <Text style={styles.plan} numberOfLines={1}>{planName}</Text>}
          {status && <StatusBadge status={status} />}
        </View>
      </View>

      {lastCheckin && (
        <Text style={styles.checkinTime}>
          Último check-in: {lastCheckin}
        </Text>
      )}

      {accessGranted !== undefined && (
        <View
          style={[
            styles.accessBar,
            { backgroundColor: accessGranted ? colors.successLight : colors.errorLight },
          ]}
        >
          <Text
            style={[
              styles.accessText,
              { color: accessGranted ? colors.successDark : colors.errorDark },
            ]}
          >
            {accessGranted ? "Acesso Liberado" : "Acesso Negado"}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderLeftWidth: 4,
    padding: spacing.lg,
    ...shadows.light,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    fontFamily: typography.h3.fontFamily,
    fontSize: typography.h3.fontSize,
    fontWeight: typography.h3.fontWeight,
    color: colors.dark,
  },
  plan: {
    fontFamily: typography.bodySmall.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    color: colors.gray,
  },
  checkinTime: {
    fontFamily: typography.caption.fontFamily,
    fontSize: typography.caption.fontSize,
    color: colors.gray,
    marginTop: spacing.md,
  },
  accessBar: {
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: "center",
  },
  accessText: {
    fontFamily: typography.button.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    fontWeight: typography.button.fontWeight,
  },
  compactLabel: {
    fontFamily: typography.caption.fontFamily,
    fontSize: typography.caption.fontSize,
    color: colors.gray,
    textTransform: "uppercase",
  },
  compactValue: {
    fontFamily: typography.h3.fontFamily,
    fontSize: typography.h3.fontSize,
    fontWeight: typography.h3.fontWeight,
    color: colors.dark,
    marginTop: spacing.xs,
  },
  compactMethod: {
    fontFamily: typography.bodySmall.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    color: colors.gray,
    marginTop: 2,
  },
});
