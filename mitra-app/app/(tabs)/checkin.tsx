// ============================================================================
// MITRA App — Tela: Check-in (QR Code Scanner)
// ============================================================================
import { useState, useEffect } from "react";
import { View, Text, StyleSheet, Alert, Pressable } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";
import { Button, Card, Typography, colors, spacing } from "@mitra/ui";

type CheckinStatus = "idle" | "scanning" | "processing" | "success" | "error";

export default function CheckinScreen() {
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [status, setStatus] = useState<CheckinStatus>("idle");
  const [scanned, setScanned] = useState(false);
  const [message, setMessage] = useState("");

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    setStatus("processing");

    // Vibração de feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const { data: result, error } = await api("app-api", {
        method: "POST",
        body: {
          action: "manual-checkin",
          qr_data: data,
          user_id: user?.id,
        },
      });

      if (error) {
        setStatus("error");
        setMessage(error);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else {
        setStatus("success");
        setMessage("Check-in realizado com sucesso!");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch {
      setStatus("error");
      setMessage("Erro de conexão. Tente novamente.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const resetScanner = () => {
    setScanned(false);
    setStatus("scanning");
    setMessage("");
  };

  // Sem permissão
  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.centeredContainer}>
        <Card style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Câmera necessária</Text>
          <Text style={styles.permissionText}>
            Precisamos de acesso à câmera para ler o QR Code de check-in.
          </Text>
          <Button
            title="Permitir Câmera"
            onPress={requestPermission}
            variant="primary"
            size="lg"
          />
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Check-in</Text>
        <Text style={styles.headerSubtitle}>
          Aponte a câmera para o QR Code da academia
        </Text>
      </View>

      {/* Camera / Result */}
      {status === "success" || status === "error" ? (
        <View style={styles.resultContainer}>
          <Card
            style={[
              styles.resultCard,
              status === "success" ? styles.successCard : styles.errorCard,
            ]}
          >
            <Text style={styles.resultEmoji}>
              {status === "success" ? "✅" : "❌"}
            </Text>
            <Text style={styles.resultTitle}>
              {status === "success" ? "Check-in OK!" : "Falha no Check-in"}
            </Text>
            <Text style={styles.resultMessage}>{message}</Text>
            <Button
              title="Escanear novamente"
              onPress={resetScanner}
              variant="outline"
              size="md"
            />
          </Card>
        </View>
      ) : (
        <View style={styles.cameraContainer}>
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{
              barcodeTypes: ["qr"],
            }}
            onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
          >
            {/* Overlay com viewfinder */}
            <View style={styles.overlay}>
              <View style={styles.viewfinder}>
                {/* Cantos do viewfinder */}
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
              </View>

              {status === "processing" && (
                <Text style={styles.processingText}>Processando...</Text>
              )}
            </View>
          </CameraView>
        </View>
      )}

      {/* Botão iniciar/parar scan */}
      {status === "idle" && (
        <View style={styles.startButton}>
          <Button
            title="Iniciar Escaneamento"
            onPress={() => setStatus("scanning")}
            variant="primary"
            size="lg"
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundDark,
  },
  centeredContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.lg,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.white,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.whiteAlpha80,
    marginTop: spacing.xs,
  },
  cameraContainer: {
    flex: 1,
    margin: spacing.md,
    borderRadius: 16,
    overflow: "hidden",
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  viewfinder: {
    width: 250,
    height: 250,
    position: "relative",
  },
  corner: {
    position: "absolute",
    width: 40,
    height: 40,
    borderColor: colors.primary,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4 },
  processingText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "600",
    marginTop: spacing.lg,
  },
  resultContainer: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
  },
  resultCard: {
    alignItems: "center",
    padding: spacing.xl,
  },
  successCard: {
    borderColor: colors.success,
    borderWidth: 2,
  },
  errorCard: {
    borderColor: colors.error,
    borderWidth: 2,
  },
  resultEmoji: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  resultTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  resultMessage: {
    fontSize: 14,
    color: colors.gray,
    textAlign: "center",
    marginBottom: spacing.lg,
  },
  permissionCard: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.dark,
  },
  permissionText: {
    fontSize: 14,
    color: colors.gray,
    textAlign: "center",
  },
  startButton: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
});
