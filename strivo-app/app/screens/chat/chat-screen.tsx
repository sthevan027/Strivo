import { Avatar } from "@/src/components/strivo/Avatar";
import { BottomSheet } from "@/src/components/ui/BottomSheet";
import { MenuRow } from "@/src/components/ui/MenuRow";
import { UnavailableState } from "@/src/components/ui/StateScreen";
import { useFeedback } from "@/src/contexts/FeedbackContext";
import {
  deleteConversations,
  deleteMessage,
  editMessage,
  formatWhen,
  Message,
  reactToMessage,
  sendMessage,
  setMuted,
  useConversation,
} from "@/src/services/conversations";
import { colors, fonts } from "@/src/theme/strivo";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  BellOff,
  ChevronLeft,
  Copy,
  CornerUpLeft,
  FileText,
  Flag,
  Image as ImageIcon,
  Mic,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Trash2,
  User,
  UserX,
  Video,
  X,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Conversa individual — protótipo: design/prototype/Mensagens.dc.html (thread).

const REACTIONS = ["❤️", "😂", "😮", "😢", "👍"];

export default function ChatScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { conversation, loading } = useConversation(id);
  const { confirm, toast } = useFeedback();
  const scroll = useRef<ScrollView>(null);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [options, setOptions] = useState<Message | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);

  const count = conversation?.messages.length ?? 0;
  useEffect(() => {
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [count]);

  if (!conversation) {
    return loading ? (
      <SafeAreaView style={[styles.container, { justifyContent: "center" }]}>
        <ActivityIndicator color={colors.text} />
      </SafeAreaView>
    ) : (
      <UnavailableState />
    );
  }
  const { peer, messages } = conversation;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/conversations"));

  async function submit() {
    const text = draft.trim();
    if (!text || !conversation) return;
    const wasEditing = editing;
    const wasReply = replyTo;
    setDraft("");
    setEditing(null);
    setReplyTo(null);
    try {
      if (wasEditing) await editMessage(conversation.id, wasEditing.id, text);
      else await sendMessage(conversation.id, text, wasReply?.id);
    } catch {
      setDraft(text);
      setEditing(wasEditing);
      setReplyTo(wasReply);
      toast("Não foi possível enviar. Tente de novo.");
    }
  }

  async function removeMessage(m: Message) {
    setOptions(null);
    const ok = await confirm({
      title: "Apagar mensagem?",
      message: "A mensagem será apagada para você e para a outra pessoa.",
      confirmLabel: "Apagar",
    });
    if (ok && conversation) {
      try {
        await deleteMessage(conversation.id, m.id);
        toast("Mensagem apagada");
      } catch {
        toast("Não foi possível apagar a mensagem");
      }
    }
  }

  async function removeConversation() {
    setMenuOpen(false);
    const ok = await confirm({
      title: "Excluir conversa?",
      message: "As mensagens serão apagadas deste aparelho. Essa ação não pode ser desfeita.",
      confirmLabel: "Excluir",
    });
    if (ok && conversation) {
      try {
        await deleteConversations([conversation.id]);
        goBack();
        toast("Conversa excluída");
      } catch {
        toast("Não foi possível excluir a conversa");
      }
    }
  }

  const soon = (label: string) => () => {
    setMenuOpen(false);
    setAttachOpen(false);
    toast(`${label} ainda não está disponível`);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Voltar">
          <ChevronLeft size={28} color={colors.text} strokeWidth={2} />
        </Pressable>
        <Pressable
          style={styles.peer}
          onPress={() => router.push({ pathname: "/screens/profile/other-user-profile", params: { userId: peer.id } })}
          accessibilityRole="link"
          accessibilityLabel={`Perfil de ${peer.name}`}
        >
          <Avatar uri={peer.avatar} name={peer.name} seed={peer.id} size={38} />
          <Text style={styles.peerName} numberOfLines={1}>
            {peer.name}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMenuOpen(true)}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Mais opções"
        >
          <MoreHorizontal size={24} color={colors.text} strokeWidth={1.8} />
        </Pressable>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled">
          {messages.length === 0 ? (
            <View style={styles.intro}>
              <Avatar uri={peer.avatar} name={peer.name} seed={peer.id} size={72} />
              <Text style={styles.introName}>{peer.name}</Text>
              <Text style={styles.introText}>Comece a conversa com uma mensagem.</Text>
            </View>
          ) : (
            <Text style={styles.day}>{formatWhen(messages[0].at)}</Text>
          )}

          {messages.map((m) => (
            <Bubble
              key={m.id}
              message={m}
              peerName={peer.name}
              peerAvatar={peer.avatar}
              peerId={peer.id}
              onLongPress={() => setOptions(m)}
            />
          ))}
        </ScrollView>

        {replyTo || editing ? (
          <View style={styles.contextBar}>
            {editing ? (
              <Pencil size={18} color={colors.link} />
            ) : (
              <CornerUpLeft size={18} color={colors.link} />
            )}
            <View style={styles.flex}>
              <Text style={styles.contextTitle}>
                {editing ? "Editando mensagem" : `Respondendo a ${replyTo?.mine ? "você" : peer.name}`}
              </Text>
              <Text style={styles.contextText} numberOfLines={1}>
                {(editing ?? replyTo)?.text}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setReplyTo(null);
                if (editing) setDraft("");
                setEditing(null);
              }}
              style={styles.contextClose}
              accessibilityRole="button"
              accessibilityLabel={editing ? "Cancelar edição" : "Cancelar resposta"}
            >
              <X size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.composer}>
          <Pressable
            onPress={() => setAttachOpen(true)}
            style={styles.attach}
            accessibilityRole="button"
            accessibilityLabel="Anexar"
          >
            <Plus size={22} color={colors.text} strokeWidth={2} />
          </Pressable>
          <View style={styles.inputWrap}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={submit}
              placeholder="Mensagem..."
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Mensagem"
              returnKeyType="send"
              style={styles.input}
            />
            <Pressable
              onPress={soon("Mensagem de áudio")}
              style={styles.inputButton}
              accessibilityRole="button"
              accessibilityLabel="Mensagem de áudio"
            >
              <Mic size={20} color={colors.text} strokeWidth={1.8} />
            </Pressable>
            <Pressable
              onPress={submit}
              style={[styles.inputButton, styles.send]}
              accessibilityRole="button"
              accessibilityLabel="Enviar"
            >
              <Send size={17} color={colors.onPrimary} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <BottomSheet visible={!!options} onClose={() => setOptions(null)} scrollable={false}>
        <View style={styles.reactions}>
          {REACTIONS.map((e) => (
            <Pressable
              key={e}
              onPress={() => {
                if (options) {
                  reactToMessage(conversation.id, options.id, e).catch(() => toast("Não foi possível reagir"));
                }
                setOptions(null);
              }}
              style={[styles.reaction, options?.reaction === e && styles.reactionOn]}
              accessibilityRole="button"
              accessibilityLabel={`Reagir com ${e}`}
            >
              <Text style={styles.reactionText}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <MenuRow
          icon={<CornerUpLeft size={20} color={colors.text} />}
          label="Responder"
          onPress={() => {
            setReplyTo(options);
            setEditing(null);
            setOptions(null);
          }}
        />
        <MenuRow
          icon={<Copy size={20} color={colors.text} />}
          label="Copiar"
          onPress={async () => {
            if (options) await Clipboard.setStringAsync(options.text);
            setOptions(null);
            toast("Mensagem copiada");
          }}
        />
        {options?.mine ? (
          <>
            <MenuRow
              icon={<Pencil size={20} color={colors.text} />}
              label="Editar"
              onPress={() => {
                setEditing(options);
                setReplyTo(null);
                setDraft(options.text);
                setOptions(null);
              }}
            />
            <MenuRow
              icon={<Trash2 size={20} color={colors.danger} />}
              label="Apagar mensagem"
              danger
              onPress={() => options && removeMessage(options)}
            />
          </>
        ) : (
          <MenuRow icon={<Flag size={20} color={colors.danger} />} label="Denunciar" danger onPress={soon("Denunciar")} />
        )}
      </BottomSheet>

      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)} scrollable={false}>
        <MenuRow
          icon={<User size={20} color={colors.text} />}
          label="Ver perfil"
          onPress={() => {
            setMenuOpen(false);
            router.push({ pathname: "/screens/profile/other-user-profile", params: { userId: peer.id } });
          }}
        />
        <MenuRow
          icon={<BellOff size={20} color={colors.text} />}
          label={conversation.muted ? "Ativar notificações" : "Silenciar notificações"}
          onPress={async () => {
            setMenuOpen(false);
            try {
              await setMuted(conversation.id, !conversation.muted);
              toast(conversation.muted ? "Notificações ativadas" : "Conversa silenciada");
            } catch {
              toast("Não foi possível atualizar");
            }
          }}
        />
        <MenuRow icon={<UserX size={20} color={colors.danger} />} label="Bloquear" danger onPress={soon("Bloquear")} />
        <MenuRow icon={<Flag size={20} color={colors.danger} />} label="Denunciar" danger onPress={soon("Denunciar")} />
        <MenuRow icon={<Trash2 size={20} color={colors.danger} />} label="Excluir conversa" danger onPress={removeConversation} />
      </BottomSheet>

      <BottomSheet visible={attachOpen} onClose={() => setAttachOpen(false)} scrollable={false}>
        <MenuRow icon={<ImageIcon size={20} color={colors.text} />} label="Foto" onPress={soon("Enviar foto")} />
        <MenuRow icon={<Video size={20} color={colors.text} />} label="Vídeo" onPress={soon("Enviar vídeo")} />
        <MenuRow icon={<FileText size={20} color={colors.text} />} label="Arquivo" onPress={soon("Enviar arquivo")} />
      </BottomSheet>
    </SafeAreaView>
  );
}

function Bubble({
  message,
  peerName,
  peerAvatar,
  peerId,
  onLongPress,
}: {
  message: Message;
  peerName: string;
  peerAvatar: string | null;
  peerId: string;
  onLongPress: () => void;
}) {
  const mine = message.mine;
  const time = new Date(message.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  return (
    <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}>
      {!mine ? <Avatar uri={peerAvatar} name={peerName} seed={peerId} size={28} /> : null}
      <View style={[styles.bubbleCol, { alignItems: mine ? "flex-end" : "flex-start", maxWidth: mine ? "74%" : "76%" }]}>
        <Pressable
          onLongPress={onLongPress}
          delayLongPress={350}
          style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}
          accessibilityHint="Toque e segure para ver opções"
        >
          {message.replyTo ? (
            <View style={styles.quote}>
              <Text style={[styles.quoteText, mine && { color: colors.bubbleOutText }]} numberOfLines={1}>
                {message.replyTo.text}
              </Text>
            </View>
          ) : null}
          <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>
            {message.text}
            <Text style={styles.bubbleTime}>
              {"   "}
              {message.edited ? "editada · " : ""}
              {time}
            </Text>
          </Text>
        </Pressable>
        {message.reaction ? (
          <View style={styles.reactionBadge}>
            <Text style={styles.reactionBadgeText}>{message.reaction}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 4,
    paddingRight: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  peer: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  peerName: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 15, flexShrink: 1 },

  messages: { flexGrow: 1, justifyContent: "flex-end", paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  day: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 11, textAlign: "center", marginBottom: 4 },
  intro: { alignItems: "center", gap: 8, paddingBottom: 24 },
  introName: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 17, marginTop: 4 },
  introText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13 },

  bubbleRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  bubbleCol: {},
  bubble: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16 },
  bubbleMine: { backgroundColor: colors.bubbleOut },
  bubbleTheirs: { backgroundColor: colors.bubbleIn, borderWidth: 1, borderColor: "rgba(255,255,255,0.06)" },
  bubbleText: { color: colors.text, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  bubbleTextMine: { color: colors.bubbleOutText, fontFamily: fonts.bodyMedium },
  bubbleTime: { fontSize: 11, opacity: 0.55 },
  quote: {
    marginBottom: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: colors.link,
    backgroundColor: "rgba(128,128,128,0.2)",
    maxWidth: 220,
  },
  quoteText: { color: colors.text, fontFamily: fonts.body, fontSize: 12, opacity: 0.9 },
  reactionBadge: {
    marginTop: -8,
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: colors.input,
    borderWidth: 2,
    borderColor: colors.bg,
  },
  reactionBadgeText: { fontSize: 13 },

  contextBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#151B21",
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  contextTitle: { color: colors.link, fontFamily: fonts.bodyBold, fontSize: 12 },
  contextText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12 },
  contextClose: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },

  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 10,
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  attach: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.control,
    alignItems: "center",
    justifyContent: "center",
  },
  inputWrap: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.input,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 4,
    gap: 4,
  },
  input: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fonts.body, fontSize: 14, outlineWidth: 0 },
  inputButton: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  send: { backgroundColor: colors.primary },

  reactions: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  reaction: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.input },
  reactionOn: { borderWidth: 2, borderColor: colors.text },
  reactionText: { fontSize: 24 },
});
