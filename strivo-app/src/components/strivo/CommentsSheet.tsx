import { BottomSheet } from "@/src/components/ui/BottomSheet";
import { useAuth } from "@/src/contexts/AuthContext";
import { useFeedback } from "@/src/contexts/FeedbackContext";
import { addComment, Comment, deleteComment, fetchComments, shortAgo } from "@/src/services/posts";
import { colors, fonts } from "@/src/theme/strivo";
import { Send, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Avatar } from "./Avatar";

type Props = {
  postId: number | null;
  /** Dono do post: pode apagar qualquer comentário dele. */
  postAuthorId?: string;
  onClose: () => void;
  /** Avisa a tela quando o total muda (para atualizar o contador). */
  onCountChange?: (postId: number, count: number) => void;
};

/** Folha de comentários (protótipo: Videos/Perfil), com respostas e envio real. */
export function CommentsSheet({ postId, postAuthorId, onClose, onCountChange }: Props) {
  const { user } = useAuth();
  const { confirm, toast } = useFeedback();
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);

  const load = useCallback(async (id: number) => {
    setLoading(true);
    try {
      const list = await fetchComments(id);
      setComments(list);
      onCountChange?.(id, list.length);
    } catch {
      setComments([]);
      toast("Não foi possível carregar os comentários");
    } finally {
      setLoading(false);
    }
  }, [onCountChange, toast]);

  useEffect(() => {
    if (postId === null) return;
    const run = async () => {
      await load(postId);
    };
    run();
  }, [postId, load]);

  function close() {
    setDraft("");
    setReplyTo(null);
    onClose();
  }

  async function send() {
    const text = draft.trim();
    if (!text || postId === null || sending) return;
    if (!user) {
      toast("Entre na sua conta para comentar");
      return;
    }
    setSending(true);
    try {
      await addComment(postId, user.id, text, replyTo?.id);
      setDraft("");
      setReplyTo(null);
      await load(postId);
    } catch {
      toast("Não foi possível enviar o comentário");
    } finally {
      setSending(false);
    }
  }

  async function remove(c: Comment) {
    const ok = await confirm({ title: "Apagar comentário?", message: "Essa ação não pode ser desfeita.", confirmLabel: "Apagar" });
    if (!ok || postId === null) return;
    try {
      await deleteComment(c.id);
      await load(postId);
      toast("Comentário apagado");
    } catch {
      toast("Não foi possível apagar o comentário");
    }
  }

  // Respostas aparecem logo abaixo do comentário original.
  const roots = comments.filter((c) => c.parentId === null);
  const repliesOf = (id: number) => comments.filter((c) => c.parentId === id);
  const title = comments.length === 1 ? "1 comentário" : `${comments.length} comentários`;

  const row = (c: Comment, isReply: boolean) => {
    const canDelete = user && (c.author.id === user.id || postAuthorId === user.id);
    return (
      <View key={c.id} style={[styles.comment, isReply && styles.reply]}>
        <Avatar uri={c.author.avatar} name={c.author.name} seed={c.author.id} size={isReply ? 28 : 36} />
        <View style={styles.body}>
          <Text style={styles.user}>{c.author.name}</Text>
          <Text style={styles.text}>{c.body}</Text>
          <View style={styles.meta}>
            <Text style={styles.time}>
              {shortAgo(c.createdAt)}
              {c.editedAt ? " · editado" : ""}
            </Text>
            {!isReply ? (
              <Pressable onPress={() => setReplyTo(c)} accessibilityRole="button">
                <Text style={styles.metaAction}>Responder</Text>
              </Pressable>
            ) : null}
            {canDelete ? (
              <Pressable onPress={() => remove(c)} accessibilityRole="button">
                <Text style={styles.metaAction}>Apagar</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  return (
    <BottomSheet visible={postId !== null} onClose={close} title={loading && comments.length === 0 ? "Comentários" : title}>
      {loading && comments.length === 0 ? (
        <ActivityIndicator color={colors.text} style={{ marginVertical: 32 }} />
      ) : comments.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Ainda não há comentários</Text>
          <Text style={styles.emptyText}>Seja a primeira pessoa a comentar.</Text>
        </View>
      ) : (
        roots.map((c) => (
          <View key={c.id}>
            {row(c, false)}
            {repliesOf(c.id).map((r) => row(r, true))}
          </View>
        ))
      )}

      {replyTo ? (
        <View style={styles.replyBar}>
          <Text style={styles.replyText} numberOfLines={1}>
            Respondendo a <Text style={{ fontFamily: fonts.bodyBold }}>{replyTo.author.name}</Text>
          </Text>
          <Pressable onPress={() => setReplyTo(null)} accessibilityRole="button" accessibilityLabel="Cancelar resposta">
            <X size={16} color={colors.textMuted} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.inputRow}>
        <Avatar uri={user?.avatar} name={user?.username ?? user?.name} seed={user?.id} size={32} />
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={send}
          placeholder={replyTo ? `Responder a ${replyTo.author.name}...` : "Adicionar comentário..."}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          accessibilityLabel="Comentário"
          maxLength={1000}
        />
        <Pressable onPress={send} style={styles.send} accessibilityRole="button" accessibilityLabel="Enviar" disabled={sending}>
          {sending ? (
            <ActivityIndicator color={colors.text} size="small" />
          ) : (
            <Send size={20} color={draft.trim() ? colors.text : colors.textDim} strokeWidth={2} />
          )}
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  comment: { flexDirection: "row", gap: 12, paddingTop: 12, paddingBottom: 4, paddingHorizontal: 16 },
  reply: { paddingLeft: 64 },
  body: { flex: 1, minWidth: 0 },
  user: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 13 },
  text: { color: colors.text, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, marginTop: 2 },
  meta: { flexDirection: "row", gap: 14, marginTop: 4 },
  time: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12 },
  metaAction: { color: colors.textMuted, fontFamily: fonts.bodySemibold, fontSize: 12 },
  empty: { alignItems: "center", paddingVertical: 40, gap: 6 },
  emptyTitle: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 15 },
  emptyText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13 },
  replyBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 8,
    backgroundColor: "#151B21",
  },
  replyText: { flex: 1, color: colors.textMuted, fontFamily: fonts.body, fontSize: 12 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.input,
    paddingHorizontal: 16,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 14,
    outlineWidth: 0,
  },
  send: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
});
