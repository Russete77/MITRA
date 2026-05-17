// ============================================================================
// MITRA App — Tela: Cadastro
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
import { Link, useRouter } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { Button, Input, Stack, colors, spacing } from "@mitra/ui";

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password) {
      Alert.alert("Atenção", "Preencha todos os campos.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Atenção", "As senhas não coincidem.");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Atenção", "A senha deve ter pelo menos 6 caracteres.");
      return;
    }

    setIsLoading(true);
    const { error } = await signUp(email.trim(), password, fullName.trim());
    setIsLoading(false);

    if (error) {
      Alert.alert("Erro no cadastro", error);
    } else {
      Alert.alert(
        "Cadastro realizado!",
        "Verifique seu e-mail para confirmar a conta.",
        [{ text: "OK", onPress: () => router.replace("/auth/login") }]
      );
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
        <View style={styles.brandSection}>
          <Text style={styles.logo}>MITRA</Text>
          <Text style={styles.title}>Criar Conta</Text>
        </View>

        <View style={styles.formSection}>
          <Stack spacing="md">
            <Input
              label="Nome completo"
              placeholder="Seu nome"
              value={fullName}
              onChangeText={setFullName}
              autoComplete="name"
            />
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
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            <Input
              label="Confirmar senha"
              placeholder="Repita a senha"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
            />
            <Button
              title="Cadastrar"
              onPress={handleRegister}
              loading={isLoading}
              variant="primary"
              size="lg"
            />
          </Stack>

          <View style={styles.links}>
            <Link href="/auth/login" asChild>
              <Pressable>
                <Text style={styles.linkText}>
                  Já tem conta? <Text style={styles.linkHighlight}>Entrar</Text>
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
  container: { flex: 1, backgroundColor: colors.backgroundDark },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  brandSection: { alignItems: "center", marginBottom: spacing.xl },
  logo: { fontSize: 36, fontWeight: "800", color: colors.primary, letterSpacing: 4 },
  title: { fontSize: 20, color: colors.whiteAlpha80, marginTop: spacing.xs },
  formSection: { backgroundColor: colors.white, borderRadius: 16, padding: spacing.lg },
  links: { alignItems: "center", marginTop: spacing.lg },
  linkText: { color: colors.gray, fontSize: 14 },
  linkHighlight: { color: colors.primary, fontWeight: "600" },
});
