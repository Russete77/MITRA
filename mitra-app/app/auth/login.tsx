// ============================================================================
// MITRA App — Tela: Login
// ============================================================================
import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
  Alert,
} from "react-native";
import { Link } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { Button, Input, Typography, Stack, colors, spacing, typography as typo } from "@mitra/ui";

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Atenção", "Preencha e-mail e senha.");
      return;
    }

    setIsLoading(true);
    const { error } = await signIn(email.trim(), password);
    setIsLoading(false);

    if (error) {
      Alert.alert("Erro ao entrar", error);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo / Branding */}
        <View style={styles.brandSection}>
          <Text style={styles.logo}>MITRA</Text>
          <Text style={styles.subtitle}>Academia</Text>
        </View>

        {/* Form */}
        <View style={styles.formSection}>
          <Stack spacing="md">
            <Input
              label="E-mail"
              placeholder="seu@email.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />

            <Input
              label="Senha"
              placeholder="Sua senha"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
            />

            <Button
              title="Entrar"
              onPress={handleLogin}
              loading={isLoading}
              variant="primary"
              size="lg"
            />
          </Stack>

          {/* Links */}
          <View style={styles.links}>
            <Link href="/auth/forgot-password" asChild>
              <Pressable>
                <Text style={styles.linkText}>Esqueceu a senha?</Text>
              </Pressable>
            </Link>

            <Link href="/auth/register" asChild>
              <Pressable>
                <Text style={styles.linkText}>
                  Não tem conta? <Text style={styles.linkHighlight}>Cadastre-se</Text>
                </Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundDark,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  brandSection: {
    alignItems: "center",
    marginBottom: spacing.xxl,
  },
  logo: {
    fontSize: 48,
    fontWeight: "800",
    color: colors.primary,
    letterSpacing: 6,
  },
  subtitle: {
    fontSize: 16,
    color: colors.whiteAlpha80,
    letterSpacing: 4,
    marginTop: spacing.xs,
  },
  formSection: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: spacing.lg,
  },
  links: {
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  linkText: {
    color: colors.gray,
    fontSize: 14,
  },
  linkHighlight: {
    color: colors.primary,
    fontWeight: "600",
  },
});
