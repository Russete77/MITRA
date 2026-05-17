// ============================================================================
// MITRA App — Tela: Cadastro Facial
// ============================================================================
// Conforme doc v4 §7.2 — Integração Control iD para reconhecimento facial
// ============================================================================
import { useState } from "react";
import { View, Text, StyleSheet, Alert } from "react-native";
import { router } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/hooks/useProfile";
import { api } from "@/lib/api";
import { Button, Card, Header, Badge, colors, spacing } from "@mitra/ui";

type EnrollmentStep = "info" | "capture" | "processing" | "success" | "error";

export default function FacialEnrollmentScreen() {
  const { user } = useAuth();
  const { profile, refetch } = useProfile();
  const [permission, requestPermission] = useCameraPermissions();
  const [step, setStep] = useState<EnrollmentStep>("info");
  const [message, setMessage] = useState("");

  const isEnrolled = profile?.face_enrolled ?? false;

  const handleCapture = async () => {
    setStep("processing");

    try {
      const { data, error } = await api("face-enrollment", {
        method: "POST",
        body: {
          action: isEnrolled ? "re-enroll" : "enroll",
          user_id: user?.id,
        },
      });

      if (error) {
        setStep("error");
        setMessage(error);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else {
        setStep("success");
        setMessage(
          isEnrolled
            ? "Cadastro facial atualizado com sucesso!"
            : "Cadastro facial realizado! Agora você pode usar o reconhecimento facial para check-in."
        );
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await refetch();
      }
    } catch {
      setStep("error");
      setMessage("Erro de conexão. Tente novamente.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  // Sem permissão de câmera
  if (permission && !permission.granted && step !== "info") {
    return (
      <View style={styles.container}>
        <Header title="Cadastro Facial" showBack onBack={() => router.back()} />
        <View style={styles.centered}>
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Câmera necessária</Text>
            <Text style={styles.cardText}>
              Precisamos de acesso à câmera para capturar sua face.
            </Text>
            <Button
              title="Permitir Câmera"
              onPress={requestPermission}
              variant="primary"
              size="lg"
            />
          </Card>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Cadastro Facial" showBack onBack={() => router.back()} />

      <View style={styles.content}>
        {step === "info" && (
          <View style={styles.centered}>
            <Card style={styles.card}>
              <View style={styles.statusRow}>
                <Text style={styles.cardTitle}>Reconhecimento Facial</Text>
                <Badge
                  variant={isEnrolled ? "success" : "warning"}
                  label={isEnrolled ? "Ativo" : "Pendente"}
                />
              </View>

              <Text style={styles.cardText}>
                {isEnrolled
                  ? "Seu cadastro facial está ativo. Você pode atualizá-lo caso sua aparência tenha mudado significativamente."
                  : "O cadastro facial permite check-in automático nos totens da academia. O processo é rápido e seguro."}
              </Text>

              <View style={styles.infoList}>
                <Text style={styles.infoItem}>
                  1. Posicione seu rosto no centro da câmera
                </Text>
                <Text style={styles.infoItem}>
                  2. Mantenha uma expressão neutra
                </Text>
                <Text style={styles.infoItem}>
                  3. Certifique-se de boa iluminação
                </Text>
                <Text style={styles.infoItem}>
                  4. Remova óculos escuros e bonés
                </Text>
              </View>

              <Button
                title={isEnrolled ? "Atualizar Cadastro" : "Iniciar Cadastro"}
                onPress={() => {
                  if (!permission?.granted) {
                    requestPermission();
                  }
                  setStep("capture");
                }}
                variant="primary"
                size="lg"
              />

              <Text style={styles.privacyText}>
                Seus dados biométricos são armazenados com criptografia e usados
                exclusivamente para check-in. Conforme LGPD, você pode solicitar
                a exclusão a qualquer momento.
              </Text>
            </Card>
          </View>
        )}

        {step === "capture" && (
          <View style={styles.cameraSection}>
            <CameraView
              style={styles.camera}
              facing="front"
            >
              <View style={styles.faceOverlay}>
                <View style={styles.faceGuide} />
                <Text style={styles.guideText}>
                  Posicione seu rosto dentro do contorno
                </Text>
              </View>
            </CameraView>
            <View style={styles.captureActions}>
              <Button
                title="Capturar"
                onPress={handleCapture}
                variant="primary"
                size="lg"
              />
              <Button
                title="Cancelar"
                onPress={() => setStep("info")}
                variant="outline"
                size="md"
              />
            </View>
          </View>
        )}

        {step === "processing" && (
          <View style={styles.centered}>
            <Card style={styles.card}>
              <Text style={styles.processingEmoji}>🔄</Text>
              <Text style={styles.cardTitle}>Processando...</Text>
              <Text style={styles.cardText}>
                Estamos cadastrando sua face. Isso pode levar alguns segundos.
              </Text>
            </Card>
          </View>
        )}

        {(step === "success" || step === "error") && (
          <View style={styles.centered}>
            <Card
              style={[
                styles.card,
                step === "success" ? styles.successBorder : styles.errorBorder,
              ]}
            >
              <Text style={styles.resultEmoji}>
                {step === "success" ? "✅" : "❌"}
              </Text>
              <Text style={styles.cardTitle}>
                {step === "success" ? "Sucesso!" : "Falha no cadastro"}
              </Text>
              <Text style={styles.cardText}>{message}</Text>
              <Button
                title={step === "success" ? "Voltar" : "Tentar Novamente"}
                onPress={() => {
                  if (step === "success") {
                    router.back();
                  } else {
                    setStep("info");
                  }
                }}
                variant={step === "success" ? "primary" : "outline"}
                size="lg"
              />
            </Card>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.md,
  },
  card: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: { fontSize: 20, fontWeight: "700", color: colors.dark },
  cardText: { fontSize: 14, color: colors.gray, lineHeight: 20 },
  infoList: { gap: spacing.xs },
  infoItem: { fontSize: 14, color: colors.dark, lineHeight: 20 },
  privacyText: {
    fontSize: 11,
    color: colors.gray,
    lineHeight: 15,
    textAlign: "center",
  },
  cameraSection: { flex: 1 },
  camera: { flex: 1 },
  faceOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  faceGuide: {
    width: 220,
    height: 280,
    borderRadius: 110,
    borderWidth: 3,
    borderColor: colors.primary,
    borderStyle: "dashed",
  },
  guideText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "600",
    marginTop: spacing.md,
    textAlign: "center",
  },
  captureActions: {
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.backgroundDark,
  },
  processingEmoji: { fontSize: 48, textAlign: "center" },
  resultEmoji: { fontSize: 64, textAlign: "center" },
  successBorder: { borderColor: colors.success, borderWidth: 2 },
  errorBorder: { borderColor: colors.error, borderWidth: 2 },
});
