// ============================================================================
// MITRA App — Tela: Check-in (QR Code Scanner) — re-skin F1-T6
// ============================================================================
import { useState } from "react";
import { View, StyleSheet, Alert, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";
import { Button, Icon, Typography, colors, spacing } from "@mitra/ui";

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
        router.push("/checkin-success");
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

  // Sem permissão — loading
  if (!permission) {
    return <View style={styles.container} />;
  }

  // Permissão negada
  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.permissionBody}>
          <View style={styles.permissionIconWrap}>
            <Icon name="qr" size={48} color={colors.yellow} />
          </View>
          <Typography
            variant="h1"
            color={colors.white}
            align="center"
            style={styles.permissionTitle}
          >
            Câmera necessária
          </Typography>
          <Typography
            variant="body"
            color={colors.ink30}
            align="center"
            style={styles.permissionText}
          >
            Precisamos de acesso à câmera para ler o QR Code de check-in.
          </Typography>
          <Button
            title="Permitir câmera"
            onPress={requestPermission}
            variant="primary"
            fullWidth
            accessibilityRole="button"
            accessibilityLabel="Permitir câmera"
            hitSlop={8}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView edges={["top"]} style={styles.safeHeader}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
            style={styles.headerClose}
          >
            <Icon name="close" size={24} color={colors.white} />
          </Pressable>
          <View style={styles.headerAccent}>
            <Icon name="flame" size={24} color={colors.yellow} />
          </View>
        </View>

        <View style={styles.titleRow}>
          <Typography variant="h1" color={colors.white} style={styles.title}>
            Aproxime da catraca.
          </Typography>
        </View>
      </SafeAreaView>

      {/* Camera / Error result */}
      {status === "error" ? (
        <View style={styles.errorContainer}>
          <View style={styles.errorCard}>
            <View style={styles.errorIconWrap}>
              <Icon name="close" size={36} color={colors.error} />
            </View>
            <Typography
              variant="h2"
              color={colors.white}
              align="center"
              style={styles.errorTitle}
            >
              Falha no Check-in
            </Typography>
            <Typography
              variant="body"
              color={colors.ink30}
              align="center"
              style={styles.errorMessage}
            >
              {message}
            </Typography>
            <Button
              title="Tentar de novo"
              onPress={resetScanner}
              variant="primary"
              fullWidth
              accessibilityRole="button"
              accessibilityLabel="Tentar de novo"
              hitSlop={8}
            />
          </View>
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
                {/* Cantos do viewfinder — amarelo MITRA */}
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
                {/* Borda interna suave */}
                <View style={styles.viewfinderInner} />
              </View>

              {status === "processing" && (
                <Typography
                  variant="body"
                  color={colors.white}
                  align="center"
                  style={styles.processingText}
                >
                  Processando...
                </Typography>
              )}
            </View>
          </CameraView>
        </View>
      )}

      {/* Botão iniciar scan */}
      {status === "idle" && (
        <View style={styles.startButton}>
          <Button
            title="Iniciar Escaneamento"
            onPress={() => setStatus("scanning")}
            variant="primary"
            fullWidth
            accessibilityRole="button"
            accessibilityLabel="Iniciar Escaneamento"
            hitSlop={8}
          />
        </View>
      )}

      {/* Footer — unidade */}
      {status !== "error" && (
        <SafeAreaView edges={["bottom"]} style={styles.footer}>
          <View style={styles.unitCard}>
            <View style={styles.unitInfo}>
              <Icon name="pin" size={16} color={colors.yellow} />
              <Typography
                variant="label"
                color={colors.white}
                style={styles.unitName}
              >
                MITRA · Unidade principal
              </Typography>
            </View>
            <Pressable
              onPress={() => Alert.alert("Unidade", "Em breve")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Trocar unidade"
            >
              <Typography variant="bodySmall" color={colors.yellow}>
                Trocar unidade
              </Typography>
            </Pressable>
          </View>
        </SafeAreaView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  // ── Safe header ─────────────────────────────────────────────
  safeHeader: {
    backgroundColor: colors.ink,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerClose: {
    padding: spacing.xs,
  },
  headerAccent: {
    padding: spacing.xs,
  },
  titleRow: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: {
    fontSize: 34,
    lineHeight: 38,
  },
  // ── Camera ──────────────────────────────────────────────────
  cameraContainer: {
    flex: 1,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    overflow: "hidden",
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  viewfinder: {
    width: 260,
    height: 260,
    position: "relative",
  },
  viewfinderInner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  corner: {
    position: "absolute",
    width: 44,
    height: 44,
    borderColor: colors.yellow,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4 },
  processingText: {
    marginTop: spacing.xl,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  // ── Start button ─────────────────────────────────────────────
  startButton: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.ink,
  },
  // ── Error state ──────────────────────────────────────────────
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  errorCard: {
    backgroundColor: colors.ink70,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
  },
  errorIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: colors.error,
    alignItems: "center",
    justifyContent: "center",
  },
  errorTitle: {
    fontWeight: "700",
  },
  errorMessage: {
    marginBottom: spacing.sm,
  },
  // ── Permission denied ────────────────────────────────────────
  permissionBody: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  permissionIconWrap: {
    width: 96,
    height: 96,
    borderWidth: 2,
    borderColor: colors.yellow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  permissionTitle: {
    fontSize: 28,
    lineHeight: 32,
  },
  permissionText: {
    marginBottom: spacing.sm,
  },
  // ── Footer ───────────────────────────────────────────────────
  footer: {
    backgroundColor: colors.ink,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  unitCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.ink70,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  unitInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  unitName: {
    textTransform: "uppercase",
    letterSpacing: 1,
  },
});
