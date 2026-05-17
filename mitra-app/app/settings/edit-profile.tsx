// ============================================================================
// MITRA App — Tela: Editar Perfil
// ============================================================================
import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Pressable,
} from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/hooks/useProfile";
import {
  Button,
  Input,
  Header,
  Avatar,
  Card,
  Stack,
  colors,
  spacing,
} from "@mitra/ui";
import { validateName, validatePhone, validateCPF, validateAll } from "@/utils/validation";

export default function EditProfileScreen() {
  const { user } = useAuth();
  const { profile, refetch } = useProfile();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [cpf, setCpf] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Preencher com dados atuais
  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
      setAvatarUrl(profile.avatar_url || null);
    }
  }, [profile]);

  // ── Upload de Avatar ────────────────────────────────────────────────────

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setUploading(true);

    try {
      const ext = asset.uri.split(".").pop() || "jpg";
      const fileName = `${user?.id}/avatar.${ext}`;

      const response = await fetch(asset.uri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, blob, { upsert: true, contentType: `image/${ext}` });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(fileName);

      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;
      setAvatarUrl(publicUrl);

      // Atualizar no banco
      await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user?.id);
    } catch (err) {
      Alert.alert("Erro", "Não foi possível atualizar a foto.");
    } finally {
      setUploading(false);
    }
  };

  // ── Salvar ──────────────────────────────────────────────────────────────

  const handleSave = async () => {
    const validation = validateAll(
      validateName(fullName),
      validatePhone(phone)
    );

    if (!validation.valid) {
      Alert.alert("Atenção", validation.message);
      return;
    }

    setIsLoading(true);

    try {
      const updates: Record<string, unknown> = {
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", user?.id);

      if (error) throw error;

      await refetch();
      Alert.alert("Sucesso", "Perfil atualizado!", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch {
      Alert.alert("Erro", "Não foi possível salvar as alterações.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Header
        title="Editar Perfil"
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <Pressable onPress={handlePickImage} disabled={uploading}>
            <Avatar
              uri={avatarUrl}
              name={fullName}
              size="xl"
            />
            <View style={styles.editAvatarBadge}>
              <Text style={styles.editAvatarText}>
                {uploading ? "..." : "📷"}
              </Text>
            </View>
          </Pressable>
          <Text style={styles.changePhotoText}>
            {uploading ? "Enviando..." : "Toque para alterar a foto"}
          </Text>
        </View>

        {/* Formulário */}
        <Card style={styles.formCard}>
          <Stack spacing="md">
            <Input
              label="Nome completo"
              placeholder="Seu nome e sobrenome"
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
            />

            <Input
              label="E-mail"
              value={user?.email ?? ""}
              editable={false}
              placeholder="E-mail"
            />

            <Input
              label="Telefone"
              placeholder="(11) 99999-9999"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />

            <Button
              title={isLoading ? "Salvando..." : "Salvar Alterações"}
              onPress={handleSave}
              loading={isLoading}
              variant="primary"
              size="lg"
            />
          </Stack>
        </Card>

        {/* Info */}
        <Text style={styles.infoText}>
          Para alterar seu e-mail, entre em contato com a recepção da academia.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { flex: 1 },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  avatarSection: {
    alignItems: "center",
    marginBottom: spacing.lg,
    marginTop: spacing.md,
  },
  editAvatarBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: colors.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: colors.white,
  },
  editAvatarText: { fontSize: 14 },
  changePhotoText: {
    fontSize: 13,
    color: colors.gray,
    marginTop: spacing.sm,
  },
  formCard: { padding: spacing.md },
  infoText: {
    fontSize: 12,
    color: colors.gray,
    textAlign: "center",
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
});
