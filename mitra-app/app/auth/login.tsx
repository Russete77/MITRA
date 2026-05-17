// ============================================================================
// MITRA App — Tela: Login
// ============================================================================
// Design-ref: desifn-ref/mitra-screens-1.jsx (ScreenLogin, linhas ~163-205)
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
  Alert,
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

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  // UI-only state — não altera lógica de autenticação
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Atenção", "Preencha e-mail e senha.");
      return;
    }

    setLoginError(null);
    setIsLoading(true);
    const { error } = await signIn(email.trim(), password);
    setIsLoading(false);

    if (error) {
      setLoginError(error);
    }
  };

  const handleSocialSoon = () => {
    Alert.alert("Login social", "Login social em breve");
  };

  const emailFilled = email.trim().length > 0;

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
              BEM-VINDO DE VOLTA
            </Typography>
            <Typography variant="h1" color={colors.ink} style={styles.title}>
              Entrar
            </Typography>
          </View>

          {/* Field: CPF ou e-mail */}
          <View style={styles.field}>
            <Typography
              variant="label"
              color={colors.ink50}
              style={styles.fieldLabel}
            >
              CPF OU E-MAIL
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

          {/* Field: senha */}
          <View style={styles.field}>
            <Typography
              variant="label"
              color={colors.ink50}
              style={styles.fieldLabel}
            >
              SENHA
            </Typography>
            <View
              style={[
                styles.inputRow,
                {
                  borderBottomColor:
                    passwordFocused || password.length > 0
                      ? colors.ink
                      : colors.ink10,
                },
              ]}
            >
              <TextInput
                value={password}
                onChangeText={setPassword}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                placeholder="Sua senha"
                placeholderTextColor={colors.ink30}
                secureTextEntry={!showPassword}
                autoComplete="password"
                style={styles.input}
              />
              <Pressable
                onPress={() => setShowPassword((s) => !s)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? "Ocultar senha" : "Mostrar senha"
                }
              >
                <Icon name="eye" size={20} color={showPassword ? colors.ink : colors.ink50} />
              </Pressable>
            </View>
          </View>

          {/* Esqueci a senha */}
          <Link href="/auth/forgot-password" asChild>
            <Pressable
              style={styles.forgotWrap}
              accessibilityRole="button"
              accessibilityLabel="Esqueci a senha"
              hitSlop={8}
            >
              <Typography
                variant="bodySmall"
                color={colors.ink}
                style={styles.forgotText}
              >
                Esqueci a senha
              </Typography>
            </Pressable>
          </Link>

          {/* Erro de login */}
          {loginError && (
            <Typography
              variant="bodySmall"
              color={colors.error}
              style={styles.errorText}
            >
              {loginError}
            </Typography>
          )}

          {/* Ações */}
          <View style={styles.actions}>
            <Button
              title="ENTRAR"
              onPress={handleLogin}
              loading={isLoading}
              variant="secondary"
              fullWidth
              rightIcon={<Icon name="arrow" size={18} color={colors.white} />}
            />

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Typography
                variant="label"
                color={colors.ink50}
                style={styles.dividerLabel}
              >
                OU
              </Typography>
              <View style={styles.dividerLine} />
            </View>

            <Button
              title="Continuar com Apple"
              onPress={handleSocialSoon}
              variant="ghost"
              disabled
              fullWidth
            />
            <View style={styles.socialGap} />
            <Button
              title="Continuar com Google"
              onPress={handleSocialSoon}
              variant="ghost"
              disabled
              fullWidth
            />
          </View>

          {/* Footer */}
          <Link href="/auth/register" asChild>
            <Pressable
              style={styles.footer}
              accessibilityRole="button"
              accessibilityLabel="Não tem conta? Criar agora"
              hitSlop={8}
            >
              <Typography variant="body" color={colors.ink70} align="center">
                Não tem conta?{" "}
                <Typography variant="body" color={colors.ink} style={styles.footerLink}>
                  Criar agora
                </Typography>
              </Typography>
            </Pressable>
          </Link>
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
  forgotWrap: {
    alignSelf: "flex-end",
    paddingVertical: spacing.xs,
  },
  forgotText: {
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  errorText: {
    marginTop: spacing.sm,
  },
  actions: {
    marginTop: spacing.xl,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginVertical: spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.ink10,
  },
  dividerLabel: {
    letterSpacing: 2,
  },
  socialGap: {
    height: spacing.sm,
  },
  footer: {
    marginTop: spacing.xl,
    alignItems: "center",
  },
  footerLink: {
    fontWeight: "700",
  },
});
