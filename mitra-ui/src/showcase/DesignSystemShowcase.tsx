// ============================================================================
// MITRA Design System - Showcase / Preview
// ============================================================================
// Página de demonstração de todos os tokens e componentes
// Use em: npx expo start (tela de dev) ou Storybook
// ============================================================================

import React, { useState } from "react";
import { ScrollView, View, Text, StyleSheet } from "react-native";

// Tokens
import { colors } from "../tokens/colors";
import { typography } from "../tokens/typography";
import { spacing } from "../tokens/spacing";
import { borderRadius } from "../tokens/borders";

// Componentes
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Card } from "../components/Card";
import { Badge } from "../components/Badge";
import { Avatar } from "../components/Avatar";
import { Typography } from "../components/Typography";
import { Icon } from "../components/Icon";
import { MitraMark } from "../components/MitraMark";
import { Toast } from "../components/Toast";
import { Modal } from "../components/Modal";
import { Alert } from "../components/Alert";
import { Skeleton } from "../components/Skeleton";
import { Stack } from "../components/Stack";
import { Divider } from "../components/Divider";
import { OccupancyBar } from "../components/OccupancyBar";
import { StatusBadge } from "../components/StatusBadge";
import { PlanCard } from "../components/PlanCard";
import { CheckinCard } from "../components/CheckinCard";

// ── Seção auxiliar ──────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={sectionStyles.container}>
      <Text style={sectionStyles.title}>{title}</Text>
      <View style={sectionStyles.content}>{children}</View>
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  container: { marginBottom: spacing["2xl"] },
  title: {
    fontFamily: typography.h2.fontFamily,
    fontSize: typography.h2.fontSize,
    fontWeight: typography.h2.fontWeight,
    color: colors.primary,
    marginBottom: spacing.lg,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
    paddingBottom: spacing.sm,
  },
  content: { gap: spacing.md },
});

// ── Color Swatch ────────────────────────────────────────────────────────────

function ColorSwatch({ name, hex }: { name: string; hex: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: 4 }}>
      <View
        style={{
          width: 32,
          height: 32,
          backgroundColor: hex,
          borderRadius: borderRadius.sm,
          borderWidth: 1,
          borderColor: colors.grayLight,
        }}
      />
      <Text style={{ fontFamily: typography.bodySmall.fontFamily, fontSize: 13, color: colors.dark }}>
        {name}: {hex}
      </Text>
    </View>
  );
}

const brandStyles = StyleSheet.create({
  iconRow: {
    flexDirection: "row",
    gap: spacing.lg,
    alignItems: "center",
    flexWrap: "wrap",
  },
  swatchRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  swatchItem: {
    alignItems: "center",
    gap: spacing.xs,
  },
  swatch: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderColor: colors.ink10,
  },
  swatchLabel: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.ink50,
    textAlign: "center",
  },
});

// ── Showcase ────────────────────────────────────────────────────────────────

export function DesignSystemShowcase() {
  const [modalVisible, setModalVisible] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      <Text style={styles.header}>MITRA Design System</Text>
      <Text style={styles.subheader}>Conforme Documento Técnico v4.0</Text>

      {/* ── Marca MITRA (F0) ── */}
      <Section title="Marca MITRA (F0)">
        <MitraMark size={40} />

        <View style={brandStyles.iconRow}>
          <Icon name="home" size={28} />
          <Icon name="dumbbell" size={28} />
          <Icon name="qr" size={28} />
          <Icon name="flame" size={28} />
          <Icon name="trophy" size={28} />
          <Icon name="message" size={28} />
        </View>

        <View style={brandStyles.swatchRow}>
          <View style={brandStyles.swatchItem}>
            <View style={[brandStyles.swatch, { backgroundColor: colors.yellow }]} />
            <Text style={brandStyles.swatchLabel}>yellow{"\n"}{colors.yellow}</Text>
          </View>
          <View style={brandStyles.swatchItem}>
            <View style={[brandStyles.swatch, { backgroundColor: colors.ink }]} />
            <Text style={brandStyles.swatchLabel}>ink{"\n"}{colors.ink}</Text>
          </View>
          <View style={brandStyles.swatchItem}>
            <View style={[brandStyles.swatch, { backgroundColor: colors.paper }]} />
            <Text style={brandStyles.swatchLabel}>paper{"\n"}{colors.paper}</Text>
          </View>
        </View>
      </Section>

      {/* ── Cores ── */}
      <Section title="Cores (Tabela 26)">
        <ColorSwatch name="Primary" hex={colors.primary} />
        <ColorSwatch name="Accent" hex={colors.accent} />
        <ColorSwatch name="Dark" hex={colors.dark} />
        <ColorSwatch name="Gray" hex={colors.gray} />
        <ColorSwatch name="GrayLight" hex={colors.grayLight} />
        <ColorSwatch name="Success" hex={colors.success} />
        <ColorSwatch name="Error" hex={colors.error} />
      </Section>

      {/* ── Tipografia ── */}
      <Section title="Tipografia (Tabela 27)">
        <Typography variant="h1">H1 — Inter Bold 32px</Typography>
        <Typography variant="h2">H2 — Inter SemiBold 24px</Typography>
        <Typography variant="h3">H3 — Inter Medium 20px</Typography>
        <Typography variant="body">Body — Inter Regular 16px</Typography>
        <Typography variant="bodySmall">Body Small — Inter Regular 14px</Typography>
        <Typography variant="caption" color={colors.gray}>Caption — Inter Regular 14px</Typography>
        <Typography variant="label" color={colors.gray}>LABEL — INTER MEDIUM 12PX</Typography>
        <Typography variant="stat">40px Stat</Typography>
      </Section>

      {/* ── Botões ── */}
      <Section title="Botões (Tabela 28)">
        <Stack direction="horizontal" gap="sm" wrap>
          <Button title="Primary" variant="primary" />
          <Button title="Secondary" variant="secondary" />
          <Button title="Outline" variant="outline" />
          <Button title="Ghost" variant="ghost" />
          <Button title="Disabled" disabled />
        </Stack>
        <Stack direction="horizontal" gap="sm" wrap>
          <Button title="Small" size="sm" />
          <Button title="Medium" size="md" />
          <Button title="Large" size="lg" />
        </Stack>
        <Button title="Full Width Button" fullWidth />
        <Button title="Loading..." loading />
      </Section>

      {/* ── Input ── */}
      <Section title="Input">
        <Input label="E-mail" placeholder="seu@email.com" />
        <Input label="Senha" placeholder="••••••••" secureTextEntry />
        <Input label="Com erro" placeholder="CPF inválido" error="O CPF informado é inválido" />
        <Input label="Com dica" placeholder="Opcional" hint="Este campo é opcional" />
        <Input label="Desabilitado" placeholder="Não editável" disabled />
      </Section>

      {/* ── Card ── */}
      <Section title="Card">
        <Card variant="elevated">
          <Typography variant="h3">Card Elevated</Typography>
          <Typography variant="body" color={colors.gray}>Sombra leve padrão</Typography>
        </Card>
        <Card variant="outlined">
          <Typography variant="h3">Card Outlined</Typography>
          <Typography variant="body" color={colors.gray}>Borda sutil</Typography>
        </Card>
        <Card variant="filled">
          <Typography variant="h3">Card Filled</Typography>
          <Typography variant="body" color={colors.gray}>Fundo secundário</Typography>
        </Card>
      </Section>

      {/* ── Badge ── */}
      <Section title="Badge">
        <Stack direction="horizontal" gap="sm" wrap>
          <Badge label="Primary" variant="primary" />
          <Badge label="Success" variant="success" />
          <Badge label="Error" variant="error" />
          <Badge label="Warning" variant="warning" />
          <Badge label="Info" variant="info" />
          <Badge label="Neutral" variant="neutral" />
        </Stack>
      </Section>

      {/* ── Avatar ── */}
      <Section title="Avatar">
        <Stack direction="horizontal" gap="md" align="center">
          <Avatar name="João Silva" size="sm" />
          <Avatar name="Maria Santos" size="md" />
          <Avatar name="Pedro Oliveira" size="lg" />
          <Avatar name="Ana Costa" size="xl" />
        </Stack>
      </Section>

      {/* ── Alert ── */}
      <Section title="Alert">
        <Alert type="success" title="Sucesso" message="Check-in realizado com sucesso!" />
        <Alert type="error" title="Erro" message="Falha ao processar pagamento." />
        <Alert type="warning" message="Seu plano vence em 3 dias." />
        <Alert type="info" message="A academia estará fechada no feriado." />
      </Section>

      {/* ── Skeleton ── */}
      <Section title="Skeleton">
        <Stack gap="sm">
          <Skeleton width="60%" height={24} />
          <Skeleton height={16} />
          <Skeleton height={16} />
          <Skeleton width="80%" height={16} />
          <Stack direction="horizontal" gap="md">
            <Skeleton circle height={40} />
            <Stack gap="xs" style={{ flex: 1 }}>
              <Skeleton height={14} />
              <Skeleton width="60%" height={14} />
            </Stack>
          </Stack>
        </Stack>
      </Section>

      <Divider />

      {/* ── Ocupação ── */}
      <Section title="OccupancyBar (F3 do PRD)">
        <OccupancyBar current={15} capacity={80} />
        <OccupancyBar current={52} capacity={80} />
        <OccupancyBar current={72} capacity={80} />
      </Section>

      {/* ── StatusBadge ── */}
      <Section title="StatusBadge">
        <Stack direction="horizontal" gap="sm" wrap>
          <StatusBadge status="active" />
          <StatusBadge status="overdue" />
          <StatusBadge status="cancelled" />
          <StatusBadge status="frozen" />
          <StatusBadge status="trial" />
        </Stack>
        <Stack direction="horizontal" gap="sm" wrap>
          <StatusBadge status="confirmed" />
          <StatusBadge status="pending" />
          <StatusBadge status="failed" />
          <StatusBadge status="refunded" />
        </Stack>
      </Section>

      {/* ── PlanCard ── */}
      <Section title="PlanCard">
        <PlanCard
          name="Básico"
          price={89}
          description="Acesso em horário reduzido"
          benefits={["Musculação", "Vestiários", "Horário: 6h-11h / 14h-17h"]}
        />
        <PlanCard
          name="Premium"
          price={149}
          description="Acesso total + aulas"
          benefits={["Musculação", "Todas as aulas", "Horário livre", "Avaliação mensal"]}
          featured
        />
      </Section>

      {/* ── CheckinCard ── */}
      <Section title="CheckinCard">
        <CheckinCard
          memberName="João Silva"
          planName="Premium Mensal"
          status="active"
          lastCheckin="Hoje, 07:32"
          accessGranted={true}
        />
        <CheckinCard
          memberName="Maria Santos"
          planName="Básico Trimestral"
          status="overdue"
          lastCheckin="Há 5 dias"
          accessGranted={false}
        />
      </Section>

      {/* ── Modal & Toast ── */}
      <Section title="Modal & Toast">
        <Stack direction="horizontal" gap="sm">
          <Button title="Abrir Modal" variant="outline" onPress={() => setModalVisible(true)} />
          <Button title="Mostrar Toast" variant="outline" onPress={() => setToastVisible(true)} />
        </Stack>
      </Section>

      <Modal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title="Confirmar ação"
      >
        <Typography variant="body">Deseja confirmar o check-in deste membro?</Typography>
        <Stack direction="horizontal" gap="sm" justify="end" style={{ marginTop: spacing.xl }}>
          <Button title="Cancelar" variant="ghost" onPress={() => setModalVisible(false)} />
          <Button title="Confirmar" onPress={() => setModalVisible(false)} />
        </Stack>
      </Modal>

      <View style={styles.toastContainer}>
        <Toast
          message="Check-in realizado com sucesso!"
          type="success"
          visible={toastVisible}
          onDismiss={() => setToastVisible(false)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  container: {
    padding: spacing.xl,
    paddingBottom: spacing["4xl"],
  },
  header: {
    fontFamily: typography.h1.fontFamily,
    fontSize: typography.h1.fontSize,
    fontWeight: typography.h1.fontWeight,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  subheader: {
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.gray,
    marginBottom: spacing["2xl"],
  },
  toastContainer: {
    position: "absolute",
    top: spacing["3xl"],
    left: 0,
    right: 0,
    zIndex: 999,
  },
});
