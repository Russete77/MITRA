// ============================================================================
// MITRA App — Tela: Esqueceu a Senha
// ============================================================================
// Design-ref: F1 "Entrada" — ScreenForgot
// Re-skin: MITRA design system (square corners, ink/yellow palette, Archivo/DM Sans)
// LÓGICA PRESERVADA: useAuth().resetPassword(email) + navegação existente
// ============================================================================
import { useState } from "react";
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import {
  Button,
  Typography,
  Icon,
  MitraMark,
  colors,
  spacing,
} from "@mitra/ui";

export default function ForgotPasswordScreen() {
  // ── Auth logic (preserved) ────────────────────────────────────────────────
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // UI state
  const [emailFocused, setEmailFocused] = useState(false);
  const emailFilled = email.trim().length > 0;

  const handleReset = async () => {
    if (!email.trim()) {
      setResetError("Informe seu e-mail.");
      return;
    }

    setResetError(null);
    setIsLoading(true);
    const { error } = await resetPassword(email.trim());
    setIsLoading(false);

    if (error) {
      setResetError(error);
    } else {
      setSent(true);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Mark */}
          <View style={styles.markRow}>
            <MitraMark size={32} />
          </View>

          {/* Heading */}
          <View style={styles.heading}>
            <Typography
              variant="label"
              color={colors.ink50}
              style={styles.eyebrow}
            >
              RECUPERAR ACESSO
            </Typography>
            <Typography variant="h1" color={colors.ink} style={styles.title}>
              {sent ? "E-mail enviado!" : "Esqueceu a senha?"}
            </Typography>
          </View>

          {sent ? (
            /* ── Success state ──────────────────────────────────────────── */
            <View style={styles.sentBox}>
              <Typography variant="body" color={colors.ink70} align="center">
                Verifique sua caixa de entrada para redefinir a senha.
              </Typography>

              <Link href="/auth/login" asChild>
                <Pressable
                  style={styles.backButton}
                  accessibilityRole="button"
                  accessibilityLabel="Voltar ao login"
                  hitSlop={8}
                >
                  <Typography variant="body" color={colors.ink} style={styles.backLink}>
                    Voltar ao login
                  </Typography>
                </Pressable>
              </Link>
            </View>
          ) : (
            /* ── Form ────────────────────────────────────────────────────── */
            <>
              <Typography
                variant="body"
                color={colors.ink70}
                style={styles.description}
              >
                Informe seu e-mail e enviaremos instruções para redefinir sua senha.
              </Typography>

              {/* Email field — underline pattern */}
              <View style={styles.field}>
                <Typography
                  variant="label"
                  color={colors.ink50}
                  style={styles.fieldLabel}
                >
                  E-MAIL
                </Typography>
                <View
                  style={[
                    styles.inputRow,
                    {
                      borderBottomColor:
                        emailFocused || emailFilled ? colors.ink : colors.ink10,
                    },
                  ]}
                >
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    placeholder="seu@email.com"
                    placeholderTextColor={colors.ink30}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    style={styles.input}
                  />
                  {emailFilled && (
                    <Icon name="check" size={20} color={colors.success} />
                  )}
                </View>
              </View>

              {/* Error */}
              {resetError && (
                <Typography
                  variant="bodySmall"
                  color={colors.error}
                  style={styles.errorText}
                >
                  {resetError}
                </Typography>
              )}

              {/* CTA */}
              <Button
                title="ENVIAR CÓDIGO"
                onPress={handleReset}
                loading={isLoading}
                variant="secondary"
                fullWidth
                rightIcon={<Icon name="arrow" size={18} color={colors.white} />}
              />

              {/* Back to login */}
              <Link href="/auth/login" asChild>
                <Pressable
                  style={styles.footer}
                  accessibilityRole="button"
                  accessibilityLabel="Voltar ao login"
                  hitSlop={8}
                >
                  <Typography variant="body" color={colors.ink70} align="center">
                    Lembrou a senha?{" "}
                    <Typography variant="body" color={colors.ink} style={styles.footerLink}>
                      Voltar ao login
                    </Typography>
                  </Typography>
                </Pressable>
              </Link>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  markRow: {
    marginTop: spacing.sm,
  },
  heading: {
    marginTop: spacing["2xl"],
    marginBottom: spacing.xl,
  },
  eyebrow: {
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  title: {
    fontSize: 38,
    lineHeight: 40,
    marginTop: spacing.sm,
  },
  description: {
    marginBottom: spacing.xl,
  },
  field: {
    marginBottom: spacing.lg,
  },
  fieldLabel: {
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderBottomWidth: 2,
    paddingVertical: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 17,
    fontWeight: "500",
    color: colors.ink,
    padding: 0,
  },
  errorText: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  sentBox: {
    gap: spacing.xl,
    alignItems: "center",
    marginTop: spacing.md,
  },
  backButton: {
    paddingVertical: spacing.xs,
  },
  backLink: {
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  footer: {
    marginTop: spacing.xl,
    alignItems: "center",
  },
  footerLink: {
    fontWeight: "700",
  },
});
