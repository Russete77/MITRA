// ============================================================================
// MITRA App — Tela: Onboarding (3 passos)
// ============================================================================
// Design-ref: desifn-ref/mitra-screens-1.jsx (OnboardingShell + Screen 1/2/3)
// ============================================================================
import { useState } from "react";
import { View, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Button, Typography, Icon, colors, spacing } from "@mitra/ui";
import { setOnboarded } from "@/lib/onboarding";

interface OnboardingStep {
  eyebrow: string;
  title: string;
  copy: string;
}

const STEPS: OnboardingStep[] = [
  {
    eyebrow: "01 / 03 · BEM-VINDO",
    title: "Treine perto.\nTreine com gente.",
    copy: "Mais de 240 unidades MITRA pelo Brasil. Um coach que sabe seu nome, uma comunidade que treina junto.",
  },
  {
    eyebrow: "02 / 03 · SEU COACH",
    title: "Um coach\npra cada treino.",
    copy: "Cada unidade tem instrutores de plantão. Bata papo, pergunte, ajuste a ficha — tudo direto pelo app.",
  },
  {
    eyebrow: "03 / 03 · COMECE AGORA",
    title: "Check-in,\ntreino, suor.",
    copy: "Escaneie o QR na catraca, abra sua ficha e bora. Sem fricção, sem espera.",
  },
];

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const finish = async () => {
    await setOnboarded();
    router.replace("/auth/login");
  };

  const handleNext = () => {
    if (isLast) {
      finish();
    } else {
      setStep((s) => s + 1);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* Skip */}
        <View style={styles.skipRow}>
          <Pressable
            onPress={finish}
            accessibilityRole="button"
            accessibilityLabel="Pular onboarding"
            hitSlop={8}
          >
            <Typography variant="bodySmall" color={colors.ink50} style={styles.skipText}>
              Pular
            </Typography>
          </Pressable>
        </View>

        {/* Copy */}
        <View style={styles.content}>
          <Typography variant="label" color={colors.ink50} style={styles.eyebrow}>
            {current.eyebrow}
          </Typography>
          <Typography variant="h1" color={colors.ink} style={styles.title}>
            {current.title}
          </Typography>
          <Typography variant="body" color={colors.ink70} style={styles.copy}>
            {current.copy}
          </Typography>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.dots}>
            {STEPS.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i === step ? styles.dotActive : styles.dotInactive,
                ]}
              />
            ))}
          </View>
          <Button
            title={isLast ? "COMEÇAR" : "PRÓXIMO"}
            variant="primary"
            onPress={handleNext}
            rightIcon={<Icon name="arrow" size={18} color={colors.ink} />}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  skipRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingVertical: spacing.sm,
  },
  skipText: {
    fontWeight: "600",
  },
  content: {
    flex: 1,
    justifyContent: "flex-end",
    paddingBottom: spacing.xl,
  },
  eyebrow: {
    textTransform: "uppercase",
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 42,
    lineHeight: 44,
  },
  copy: {
    marginTop: spacing.md,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
  },
  dots: {
    flexDirection: "row",
    flex: 1,
    gap: 6,
  },
  dot: {
    height: 4,
  },
  dotActive: {
    flex: 2,
    backgroundColor: colors.ink,
  },
  dotInactive: {
    flex: 1,
    backgroundColor: colors.ink10,
  },
});
