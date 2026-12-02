import { Avatar } from "@/src/components/strivo/Avatar";
import { BottomSheet } from "@/src/components/ui/BottomSheet";
import { MenuRow } from "@/src/components/ui/MenuRow";
import { useAuth } from "@/src/contexts/AuthContext";
import { useFeedback } from "@/src/contexts/FeedbackContext";
import {
  deleteConversations,
  formatWhen,
  lastPreview,
  markAllRead,
  markRead,
  openConversationWith,
  Peer,
  useConversations,
} from "@/src/services/conversations";
import { supabase } from "@/src/lib/supabase";
import { colors, displayFont, fonts, radii } from "@/src/theme/strivo";
import { useRouter } from "expo-router";
import {
  Check,
  CheckCheck,
  ChevronRight,
  Inbox,
  MessageSquarePlus,
  MoreHorizontal,
  Search,
  Settings,
  SquareCheck,
  Trash2,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Aba Conversas — protótipo: design/prototype/Mensagens.dc.html (lista).

export default function MessagesScreen() {
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const conversations = useConversations();
  const [q, setQ] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);

  const term = q.trim().toLowerCase();
  const rows = term
    ? conversations.filter(
        (c) => c.peer.name.toLowerCase().includes(term) || lastPreview(c).toLowerCase().includes(term),
      )
    : conversations;

  function openThread(id: string) {
    markRead([id]);
    router.push({ pathname: "/screens/chat/chat-screen", params: { id } });
  }

  function toggleSelect(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function endSelection() {
    setSelecting(false);
    setSelected([]);
  }

  async function deleteSelected() {
    const n = selected.length;
    const ok = await confirm({
      title: n === 1 ? "Excluir conversa?" : `Excluir ${n} conversas?`,
      message: "As mensagens serão apagadas deste aparelho. Essa ação não pode ser desfeita.",
      confirmLabel: "Excluir",
    });
    if (!ok) return;
    try {
      await deleteConversations(selected);
      endSelection();
      toast(n === 1 ? "Conversa excluída" : "Conversas excluídas");
    } catch {
      toast("Não foi possível excluir. Tente de novo.");
    }
  }

  async function startWith(peer: Peer) {
    setComposeOpen(false);
    try {
      openThread(await openConversationWith(peer));
    } catch {
      toast("Não foi possível abrir a conversa");
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {selecting ? (selected.length ? `${selected.length} selecionada${selected.length > 1 ? "s" : ""}` : "Selecionar") : "Conversas"}
        </Text>
        {selecting ? (
          <Pressable onPress={endSelection} style={styles.cancel} accessibilityRole="button">
            <Text style={styles.cancelText}>Cancelar</Text>
          </Pressable>
        ) : (
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setComposeOpen(true)}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="Nova mensagem"
            >
              <MessageSquarePlus size={24} color={colors.text} strokeWidth={1.8} />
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
        )}
      </View>

      <View style={styles.searchWrap}>
        <View style={styles.search}>
          <Search size={18} color={colors.textMuted} strokeWidth={2} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Buscar"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Buscar conversas"
            style={styles.searchInput}
            autoCorrect={false}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {rows.map((c) => {
          const isSelected = selected.includes(c.id);
          return (
            <Pressable
              key={c.id}
              onPress={() => (selecting ? toggleSelect(c.id) : openThread(c.id))}
              onLongPress={() => {
                setSelecting(true);
                toggleSelect(c.id);
              }}
              style={styles.row}
              accessibilityRole="button"
              accessibilityState={selecting ? { selected: isSelected } : undefined}
              accessibilityLabel={`Conversa com ${c.peer.name}`}
            >
              {selecting ? (
                <View style={[styles.check, isSelected && styles.checkOn]}>
                  {isSelected ? <Check size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
                </View>
              ) : null}
              <Avatar uri={c.peer.avatar} name={c.peer.name} seed={c.peer.id} size={52} />
              <View style={styles.rowBody}>
                <Text style={[styles.name, c.unread && styles.bold]} numberOfLines={1}>
                  {c.peer.name}
                </Text>
                <Text
                  style={[styles.preview, c.unread && { color: colors.text, fontFamily: fonts.bodyBold }]}
                  numberOfLines={1}
                >
                  {lastPreview(c)}
                </Text>
              </View>
              <View style={styles.rowMeta}>
                <Text style={styles.time}>{formatWhen(c.updatedAt)}</Text>
                {c.unread ? <View style={styles.unread} /> : null}
              </View>
            </Pressable>
          );
        })}

        {rows.length === 0 ? (
          term ? (
            <Text style={styles.noRows}>Nenhuma conversa encontrada.</Text>
          ) : (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Inbox size={36} color={colors.textDim} strokeWidth={1.6} />
              </View>
              <Text style={styles.emptyTitle}>Nenhuma conversa ainda</Text>
              <Text style={styles.emptyText}>Mande uma mensagem para alguém que você segue.</Text>
              <Pressable onPress={() => setComposeOpen(true)} style={styles.emptyButton} accessibilityRole="button">
                <Text style={styles.emptyButtonText}>Nova mensagem</Text>
              </Pressable>
            </View>
          )
        ) : null}
      </ScrollView>

      {selecting && selected.length > 0 ? (
        <View style={styles.selBar}>
          <Pressable
            onPress={() => {
              markRead(selected);
              endSelection();
              toast("Marcadas como lidas");
            }}
            style={styles.selAction}
            accessibilityRole="button"
          >
            <CheckCheck size={20} color={colors.text} />
            <Text style={styles.selText}>Marcar como lida</Text>
          </Pressable>
          <Pressable onPress={deleteSelected} style={styles.selAction} accessibilityRole="button">
            <Trash2 size={20} color={colors.danger} />
            <Text style={[styles.selText, { color: colors.danger }]}>Excluir</Text>
          </Pressable>
        </View>
      ) : null}

      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)} scrollable={false}>
        <MenuRow
          icon={<SquareCheck size={20} color={colors.text} />}
          label="Selecionar conversas"
          onPress={() => {
            setMenuOpen(false);
            setSelecting(true);
          }}
        />
        <MenuRow
          icon={<CheckCheck size={20} color={colors.text} />}
          label="Marcar todas como lidas"
          onPress={() => {
            markAllRead();
            setMenuOpen(false);
            toast("Todas marcadas como lidas");
          }}
        />
        <MenuRow
          icon={<Settings size={20} color={colors.text} />}
          label="Configurações de mensagens"
          onPress={() => {
            setMenuOpen(false);
            toast("Configurações de mensagens chegam em breve");
          }}
        />
      </BottomSheet>

      <ComposeSheet visible={composeOpen} onClose={() => setComposeOpen(false)} onPick={startWith} />
    </SafeAreaView>
  );
}

/** "Nova mensagem": busca contas reais (search_users) para começar uma conversa. */
function ComposeSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (peer: Peer) => void;
}) {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; name: string; username: string | null; avatar: string | null }[]>([]);
  const [loading, setLoading] = useState(false);
  const term = q.trim();

  useEffect(() => {
    if (term.length < 2) return;
    let alive = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      const { data } = await supabase.rpc("search_users", {
        q: term,
        current_user_id: user?.id ?? "00000000-0000-0000-0000-000000000000",
      });
      if (alive) {
        setResults(data ?? []);
        setLoading(false);
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [term, user?.id]);

  const shown = term.length >= 2 ? results : [];

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Nova mensagem">
      <View style={styles.composeSearch}>
        <View style={styles.search}>
          <Search size={18} color={colors.textMuted} strokeWidth={2} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Para: nome ou @"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Buscar pessoa"
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>
      </View>
      {loading && shown.length === 0 ? <ActivityIndicator color={colors.text} style={{ marginVertical: 24 }} /> : null}
      {shown.map((u) => (
        <Pressable
          key={u.id}
          onPress={() => onPick({ id: u.id, name: u.username ?? u.name, avatar: u.avatar })}
          style={styles.contact}
          accessibilityRole="button"
        >
          <Avatar uri={u.avatar} name={u.username ?? u.name} seed={u.id} size={44} />
          <View style={styles.rowBody}>
            <Text style={styles.name} numberOfLines={1}>
              {u.username ?? u.name}
            </Text>
            {u.username ? (
              <Text style={styles.preview} numberOfLines={1}>
                {u.name}
              </Text>
            ) : null}
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </Pressable>
      ))}
      {!loading && term.length >= 2 && shown.length === 0 ? (
        <Text style={styles.noRows}>Ninguém encontrado com “{term}”.</Text>
      ) : null}
      {term.length < 2 ? <Text style={styles.composeHint}>Digite pelo menos 2 letras para buscar.</Text> : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 16,
    paddingRight: 6,
  },
  title: { ...displayFont, fontSize: 22, color: colors.text },
  headerActions: { flexDirection: "row" },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  cancel: { height: 44, justifyContent: "center", paddingHorizontal: 12 },
  cancelText: { color: colors.link, fontFamily: fonts.bodyBold, fontSize: 14 },

  searchWrap: { paddingHorizontal: 16, paddingBottom: 8 },
  search: {
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.input,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fonts.body, fontSize: 14, outlineWidth: 0 },

  list: { paddingTop: 4, paddingBottom: 24 },
  row: { height: 72, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.textDisabled,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  rowBody: { flex: 1, minWidth: 0 },
  name: { color: colors.text, fontFamily: fonts.body, fontSize: 14 },
  bold: { fontFamily: fonts.bodyBold },
  preview: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13, marginTop: 2 },
  rowMeta: { alignItems: "flex-end", gap: 6 },
  time: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 11 },
  unread: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.brand },

  noRows: {
    color: colors.textMuted,
    fontFamily: fonts.body,
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  empty: { alignItems: "center", paddingTop: 64, paddingHorizontal: 36, gap: 10 },
  emptyIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  emptyTitle: { ...displayFont, fontSize: 20, color: colors.text, textAlign: "center" },
  emptyText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, textAlign: "center" },
  emptyButton: {
    marginTop: 10,
    height: 48,
    minWidth: 200,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  emptyButtonText: { color: colors.onPrimary, fontFamily: fonts.bodyBold, fontSize: 15 },

  selBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    backgroundColor: colors.bg,
  },
  selAction: { flex: 1, height: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  selText: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 14 },

  composeSearch: { paddingHorizontal: 16, paddingBottom: 8 },
  contact: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  composeHint: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13, textAlign: "center", paddingVertical: 24 },
});
