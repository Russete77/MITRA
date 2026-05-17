// ============================================================================
// MITRA App — Tela: Cadastro
// ============================================================================
// Design-ref: F1 "Entrada" — ScreenSignup
// Re-skin: MITRA design system (square corners, ink/yellow palette, Archivo/DM Sans)
// LÓGICA PRESERVADA: signUp(email, password, fullName) + navegação existente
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
import { Link, useRouter } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import {
  Button,
  Typography,
  Icon,
  MitraMark,
  colors,
  spacing,
} from "@mitra/ui";

// ── Local Field component (avoid 4x duplication) ─────────────────────────────

interface FieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoComplete?: "name" | "email" | "tel" | "off";
  secureTextEntry?: boolean;
  rightIcon?: React.ReactNode;
}

function Field({
  label,
  placeholder,
  value,
  onChangeText,
  keyboardType = "default",
  autoCapitalize = "sentences",
  autoComplete = "off",
  secureTextEntry = false,
  rightIcon,
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const filled = value.trim().length > 0;

  return (
    <View style={fieldStyles.wrapper}>
      <Typography
        variant="label"
        color={colors.ink50}
        style={fieldStyles.label}
      >
        {label}
      </Typography>
      <View
        style={[
          fieldStyles.inputRow,
          { borderBottomColor: focused || filled ? colors.ink : colors.ink10 },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={colors.ink30}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          secureTextEntry={secureTextEntry}
          style={fieldStyles.input}
        />
        {rightIcon}
      </View>
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.lg,
  },
  label: {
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
});

// ── Progress bar ─────────────────────────────────────────────────────────────

function ProgressBar({ total, active }: { total: number; active: number }) {
  return (
    <View style={progressStyles.row}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            progressStyles.segment,
            {
              backgroundColor:
                i < active ? colors.ink : colors.ink10,
            },
          ]}
        />
      ))}
    </View>
  );
}

const progressStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 4,
    marginBottom: spacing.xl,
  },
  segment: {
    flex: 1,
    height: 4,
  },
});

// ── Objetivo chips ────────────────────────────────────────────────────────────

const OBJETIVOS = ["Hipertrofia", "Emagrecer", "Condicionar", "Saúde"] as const;
type Objetivo = (typeof OBJETIVOS)[number] | null;

function ObjetivoChips({
  selected,
  onSelect,
}: {
  selected: Objetivo;
  onSelect: (v: Objetivo) => void;
}) {
  return (
    <View>
      <Typography
        variant="label"
        color={colors.ink50}
        style={chipStyles.sectionLabel}
      >
        OBJETIVO PRINCIPAL
      </Typography>
      <View style={chipStyles.row}>
        {OBJETIVOS.map((obj) => {
          const isSelected = selected === obj;
          return (
            <Pressable
              key={obj}
              onPress={() => onSelect(isSelected ? null : obj)}
              accessibilityRole="button"
              accessibilityLabel={obj}
              accessibilityState={{ selected: isSelected }}
              hitSlop={4}
              style={[
                chipStyles.chip,
                isSelected
                  ? chipStyles.chipSelected
                  : chipStyles.chipUnselected,
              ]}
            >
              <Typography
                variant="label"
                color={isSelected ? colors.yellow : colors.ink}
              >
                {obj.toUpperCase()}
              </Typography>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const chipStyles = StyleSheet.create({
  sectionLabel: {
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  chipSelected: {
    backgroundColor: colors.ink,
  },
  chipUnselected: {
    borderWidth: 1,
    borderColor: colors.ink10,
    backgroundColor: "transparent",
  },
});

// ── Screen ────────────────────────────────────────────────────────────────────

export default function RegisterScreen() {
  // ── Auth logic (unchanged) ────────────────────────────────────────────────
  const { signUp } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // ── Extra fields (UI-only, not persisted) ─────────────────────────────────
  const [nascimento, setNascimento] = useState("");
  const [celular, setCelular] = useState("");
  const [cpf, setCpf] = useState("");
  const [objetivo, setObjetivo] = useState<Objetivo>(null);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password) {
      setRegisterError("Preencha todos os campos.");
      return;
    }
    if (password !== confirmPassword) {
      setRegisterError("As senhas não coincidem.");
      return;
    }
    if (password.length < 6) {
      setRegisterError("A senha deve ter pelo menos 6 caracteres.");
      return;
    }

    setRegisterError(null);
    setIsLoading(true);
    const { error } = await signUp(email.trim(), password, fullName.trim());
    setIsLoading(false);

    if (error) {
      setRegisterError(error);
    } else {
      Alert.alert(
        "Cadastro realizado!",
        "Verifique seu e-mail para confirmar a conta.",
        [{ text: "OK", onPress: () => router.replace("/auth/login") }]
      );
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
              PASSO 2/4 · SEU PERFIL
            </Typography>
            <Typography variant="h1" color={colors.ink} style={styles.title}>
              Quem é você?
            </Typography>
          </View>

          {/* Progress bar — 4 segments, segment 2 active */}
          <ProgressBar total={4} active={2} />

          {/* Fields */}
          <Field
            label="NOME"
            placeholder="Seu nome completo"
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
            autoComplete="name"
          />
          <Field
            label="NASCIMENTO"
            placeholder="DD/MM/AAAA"
            value={nascimento}
            onChangeText={setNascimento}
            keyboardType="numeric"
          />
          <Field
            label="CELULAR"
            placeholder="(11) 9 0000-0000"
            value={celular}
            onChangeText={setCelular}
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          <Field
            label="CPF"
            placeholder="000.000.000-00"
            value={cpf}
            onChangeText={setCpf}
            keyboardType="numeric"
          />
          <Field
            label="E-MAIL"
            placeholder="seu@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Field
            label="SENHA"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Field
            label="CONFIRMAR SENHA"
            placeholder="Repita a senha"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
          />

          {/* Objetivo chips */}
          <ObjetivoChips selected={objetivo} onSelect={setObjetivo} />

          {/* Error */}
          {registerError && (
            <Typography
              variant="bodySmall"
              color={colors.error}
              style={styles.errorText}
            >
              {registerError}
            </Typography>
          )}

          {/* CTA */}
          <Button
            title="CONTINUAR"
            onPress={handleRegister}
            loading={isLoading}
            variant="secondary"
            fullWidth
            rightIcon={<Icon name="arrow" size={18} color={colors.white} />}
          />

          {/* Footer — link to login */}
          <Link href="/auth/login" asChild>
            <Pressable
              style={styles.footer}
              accessibilityRole="button"
              accessibilityLabel="Já tem conta? Entrar"
              hitSlop={8}
            >
              <Typography variant="body" color={colors.ink70} align="center">
                Já tem conta?{" "}
                <Typography variant="body" color={colors.ink} style={styles.footerLink}>
                  Entrar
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
  errorText: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  footer: {
    marginTop: spacing.xl,
    alignItems: "center",
  },
  footerLink: {
    fontWeight: "700",
  },
});
