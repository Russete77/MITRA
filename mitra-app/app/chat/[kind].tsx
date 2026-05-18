// ============================================================================
// MITRA App — Tela: Chat (coach | support) — modelo pool da unidade
// ============================================================================
import { useEffect, useState, useRef, memo } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Typography, Icon, colors, spacing } from "@mitra/ui";
import { useChat } from "@/hooks/useChat";
import { signedImageUrl, type ChatMessage, type ThreadKind } from "@/lib/messaging";

const Bubble = memo(function Bubble({
  m,
  cache,
}: {
  m: ChatMessage;
  cache: React.MutableRefObject<Record<string, string>>;
}) {
  const mine = m.sender_role === "student";
  const [imgUrl, setImgUrl] = useState<string | null>(
    m.attachment_path ? cache.current[m.attachment_path] ?? null : null,
  );
  useEffect(() => {
    const p = m.attachment_path;
    if (!p) return;
    if (cache.current[p]) {
      setImgUrl(cache.current[p]);
      return;
    }
    signedImageUrl(p).then((u) => {
      if (u) {
        cache.current[p] = u;
        setImgUrl(u);
      }
    });
  }, [m.attachment_path]);
  return (
    <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}>
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
        {imgUrl && <Image source={{ uri: imgUrl }} style={styles.bubbleImg} />}
        {m.body ? (
          <Typography variant="body" color={mine ? colors.white : colors.ink}>
            {m.body}
          </Typography>
        ) : null}
      </View>
    </View>
  );
});

export default function ChatScreen() {
  const params = useLocalSearchParams<{ kind: string }>();
  const kind: ThreadKind = params.kind === "support" ? "support" : "coach";
  const { messages, loading, sending, send, sendImage } = useChat(kind);
  const [text, setText] = useState("");
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const urlCache = useRef<Record<string, string>>({});
  const insets = useSafeAreaInsets();

  const title = kind === "coach" ? "Seu coach" : "Suporte";

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) sendImage(res.assets[0].uri);
  };

  const onSend = () => {
    if (!text.trim()) return;
    send(text);
    setText("");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Icon name="arrowLeft" size={24} color={colors.ink} />
        </Pressable>
        <Typography variant="h2" color={colors.ink} style={styles.headerTitle}>
          {title}
        </Typography>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={({ item }) => <Bubble m={item} cache={urlCache} />}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <View style={styles.center}>
                <Typography variant="body" color={colors.ink50} align="center">
                  Envie sua primeira mensagem. O time responde em breve.
                </Typography>
              </View>
            }
          />
          <View style={[styles.inputBar, { paddingBottom: insets.bottom + spacing.md }]}>
            <Pressable
              onPress={pickImage}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Anexar imagem"
            >
              <Icon name="plus" size={24} color={colors.ink50} />
            </Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Mensagem"
              placeholderTextColor={colors.ink30}
              style={styles.input}
              multiline
            />
            <Pressable
              onPress={onSend}
              disabled={sending || !text.trim()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Enviar"
            >
              <Icon
                name="arrow"
                size={24}
                color={sending || !text.trim() ? colors.ink30 : colors.ink}
              />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink10,
  },
  headerTitle: { flex: 1, textAlign: "center" },
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  bubbleRow: { flexDirection: "row" },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  bubble: { maxWidth: "78%", padding: spacing.md },
  bubbleMine: { backgroundColor: colors.ink },
  bubbleTheirs: { backgroundColor: colors.ink10 },
  bubbleImg: { width: 200, height: 200, marginBottom: spacing.xs },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.ink10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: colors.ink,
    maxHeight: 100,
    padding: 0,
  },
});
