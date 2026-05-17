// ============================================================================
// MITRA App — Tela: Esqueceu a Senha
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
import { supabase } from "@/lib/supabase";
import { Button, Input, Stack, colors, spacing } from "@mitra/ui";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    if (!email.trim()) {
      Alert.alert("Atenção", "Informe seu e-mail.");
      return;
    }

    setIsLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setIsLoading(false);

    if (error) {
      Alert.alert("Erro", error.message);
    } else {
      setSent(true);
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
          <Text style={styles.title}>Recuperar Senha</Text>
        </View>

        <View style={styles.formSection}>
          {sent ? (
            <View style={styles.sentBox}>
              <Text style={styles.sentTitle}>E-mail enviado!</Text>
              <Text style={styles.sentText}>
                Verifique sua caixa de entrada para redefinir a senha.
              </Text>
              <Link href="/auth/login" asChild>
                <Pressable style={styles.backButton}>
                  <Text style={styles.linkHighlight}>Voltar ao login</Text>
                </Pressable>
              </Link>
            </View>
          ) : (
            <Stack spacing="md">
              <Text style={styles.description}>
                Informe seu e-mail e enviaremos instruções para redefinir sua senha.
              </Text>
              <Input
                label="E-mail"
                placeholder="seu@email.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Button
                title="Enviar"
                onPress={handleReset}
                loading={isLoading}
                variant="primary"
                size="lg"
              />
              <Link href="/auth/login" asChild>
                <Pressable>
                  <Text style={[styles.linkText, { textAlign: "center" }]}>
                    Voltar ao login
                  </Text>
                </Pressable>
              </Link>
            </Stack>
          )}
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
  description: { color: colors.gray, fontSize: 14, lineHeight: 20, textAlign: "center" },
  sentBox: { alignItems: "center", gap: spacing.md },
  sentTitle: { fontSize: 20, fontWeight: "700", color: colors.success },
  sentText: { color: colors.gray, fontSize: 14, textAlign: "center" },
  backButton: { marginTop: spacing.md },
  linkText: { color: colors.gray, fontSize: 14 },
  linkHighlight: { color: colors.primary, fontWeight: "600", fontSize: 16 },
});
