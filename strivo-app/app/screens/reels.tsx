import { Avatar } from "@/src/components/strivo/Avatar";
import { VideoItem, VideoSlide } from "@/src/components/strivo/VideoSlide";
import { BottomSheet } from "@/src/components/ui/BottomSheet";
import { Button } from "@/src/components/ui/Button";
import { useAuth } from "@/src/contexts/AuthContext";
import { useFeedback } from "@/src/contexts/FeedbackContext";
import { followUser, unfollowUser } from "@/src/services/follow";
import { supabase } from "@/src/lib/supabase";
import { colors, displayFont, fonts, radii } from "@/src/theme/strivo";
import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { EyeOff, Flag, Link2, Search, Send, Share2, Video } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  LayoutChangeEvent,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewToken,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Aba Vídeos — protótipo: design/prototype/Videos.dc.html
// Vídeos em tela cheia, um por vez, com as abas "Para você" e "Seguindo".

interface FeedPost {
  id: number;
  caption: string | null;
  author: { id: string; name: string; avatar: string | null };
  media: { id: number; path: string; kind: "photo" | "video" }[];
}

type Tab = "forYou" | "following";
type Sheet = null | "comments" | "share" | "more";

function mediaUrl(path: string) {
  return supabase.storage.from("posts").getPublicUrl(path).data.publicUrl;
}

export default function VideosScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [tab, setTab] = useState<Tab>("forYou");
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [liked, setLiked] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [height, setHeight] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const [{ data: feed }, follows] = await Promise.all([
          supabase.rpc("get_feed", { p_limit: 50, p_cursor_at: null, p_cursor_id: null }),
          user
            ? supabase.from("follows").select("following_id").eq("follower_id", user.id)
            : Promise.resolve({ data: [] as { following_id: string }[] }),
        ]);
        const items: VideoItem[] = ((feed ?? []) as FeedPost[]).flatMap((p) => {
          const video = p.media.find((m) => m.kind === "video");
          return video ? [{ id: p.id, url: mediaUrl(video.path), caption: p.caption, author: p.author }] : [];
        });
        setVideos(items);
        setFollowingIds(new Set((follows.data ?? []).map((f) => f.following_id)));
      } catch (err) {
        console.log("Erro vídeos:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  const list = useMemo(
    () =>
      videos.filter(
        (v) => !hidden.has(v.id) && (tab === "forYou" || followingIds.has(v.author.id)),
      ),
    [videos, hidden, tab, followingIds],
  );
  const current = list[activeIndex];

  // A FlatList exige que a configuração de visibilidade nunca mude depois de
  // montada. useState com inicializador garante a mesma referência sempre
  // (useCallback não basta com o React Compiler ligado).
  const [viewabilityPairs] = useState(() => [
    {
      viewabilityConfig: { itemVisiblePercentThreshold: 60 },
      onViewableItemsChanged: ({ viewableItems }: { viewableItems: ViewToken[] }) => {
        const first = viewableItems[0];
        if (first?.index != null) setActiveIndex(first.index);
      },
    },
  ]);

  const toggleLike = useCallback((id: number) => {
    // Ainda não existe tabela de curtidas: a curtida vale só nesta sessão.
    setLiked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  async function toggleFollow(authorId: string) {
    if (!user) return;
    const isFollowing = followingIds.has(authorId);
    const next = new Set(followingIds);
    if (isFollowing) next.delete(authorId);
    else next.add(authorId);
    setFollowingIds(next);
    const { error } = isFollowing
      ? await unfollowUser(user.id, authorId)
      : await followUser(user.id, authorId);
    if (error) {
      setFollowingIds(followingIds);
      toast("Não foi possível atualizar. Tente de novo.");
    }
  }

  const link = current ? Linking.createURL(`/post/${current.id}`) : "";

  async function copyLink() {
    await Clipboard.setStringAsync(link);
    setSheet(null);
    toast("Link copiado");
  }

  async function shareElsewhere() {
    setSheet(null);
    try {
      await Share.share({ message: link });
    } catch {
      // A pessoa fechou a folha de compartilhamento.
    }
  }

  function notInterested() {
    if (!current) return;
    setHidden((prev) => new Set(prev).add(current.id));
    setSheet(null);
    toast("Vamos mostrar menos vídeos assim");
  }

  function switchTab(next: Tab) {
    setTab(next);
    setActiveIndex(0);
  }

  return (
    <View style={styles.container} onLayout={(e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height)}>
      {loading || height === 0 ? (
        <ActivityIndicator color={colors.text} style={styles.loading} />
      ) : list.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Video size={36} color={colors.textDim} strokeWidth={1.6} />
          </View>
          <Text style={styles.emptyTitle}>
            {tab === "following" ? "Nenhum vídeo de quem você segue" : "Nenhum vídeo ainda"}
          </Text>
          <Text style={styles.emptyText}>
            {tab === "following"
              ? "Siga criadores para ver os vídeos deles aqui."
              : "Os vídeos publicados no Strivo aparecem aqui."}
          </Text>
          <Button
            label="Criar vídeo"
            shape="pill"
            onPress={() => router.push("/screens/create/create-post")}
            style={{ marginTop: 10 }}
          />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(v) => String(v.id)}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          viewabilityConfigCallbackPairs={viewabilityPairs}
          windowSize={3}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          renderItem={({ item, index }) => (
            <VideoSlide
              item={item}
              height={height}
              active={index === activeIndex && sheet === null}
              liked={liked.has(item.id)}
              likeCount={liked.has(item.id) ? 1 : 0}
              following={followingIds.has(item.author.id)}
              isOwn={item.author.id === user?.id}
              onLike={() => toggleLike(item.id)}
              onComments={() => setSheet("comments")}
              onShare={() => setSheet("share")}
              onMore={() => setSheet("more")}
              onFollow={() => toggleFollow(item.author.id)}
              onAuthor={() =>
                router.push({ pathname: "/screens/profile/other-user-profile", params: { userId: item.author.id } })
              }
            />
          )}
        />
      )}

      <SafeAreaView edges={["top"]} style={styles.topBar} pointerEvents="box-none">
        <View style={styles.tabs}>
          <TabButton label="Para você" selected={tab === "forYou"} onPress={() => switchTab("forYou")} />
          <TabButton label="Seguindo" selected={tab === "following"} onPress={() => switchTab("following")} />
        </View>
        <Pressable
          onPress={() => router.navigate("/(tabs)/search")}
          style={styles.search}
          accessibilityRole="button"
          accessibilityLabel="Pesquisar"
        >
          <Search size={24} color={colors.text} strokeWidth={2} />
        </Pressable>
      </SafeAreaView>

      <BottomSheet visible={sheet === "comments"} onClose={() => setSheet(null)} title="Comentários" scrollable={false}>
        <View style={styles.commentsEmpty}>
          <Text style={styles.commentsEmptyTitle}>Ainda não há comentários</Text>
          <Text style={styles.commentsEmptyText}>Seja a primeira pessoa a comentar.</Text>
        </View>
        <View style={styles.commentRow}>
          <Avatar uri={user?.avatar} name={user?.username ?? user?.name} seed={user?.id} size={32} />
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Adicionar comentário..."
            placeholderTextColor={colors.textMuted}
            style={styles.commentInput}
            accessibilityLabel="Comentário"
          />
          <Pressable
            onPress={() => toast("Comentários ainda não estão disponíveis")}
            style={styles.commentSend}
            accessibilityRole="button"
            accessibilityLabel="Enviar"
          >
            <Send size={20} color={draft.trim() ? colors.text : colors.textDim} strokeWidth={2} />
          </Pressable>
        </View>
      </BottomSheet>

      <BottomSheet visible={sheet === "share"} onClose={() => setSheet(null)} title="Compartilhar vídeo" scrollable={false}>
        <MenuRow icon={<Link2 size={20} color={colors.text} />} label="Copiar link" onPress={copyLink} />
        <MenuRow icon={<Share2 size={20} color={colors.text} />} label="Compartilhar em outro app" onPress={shareElsewhere} />
      </BottomSheet>

      <BottomSheet visible={sheet === "more"} onClose={() => setSheet(null)} scrollable={false}>
        <MenuRow icon={<Link2 size={20} color={colors.text} />} label="Copiar link" onPress={copyLink} />
        <MenuRow icon={<EyeOff size={20} color={colors.text} />} label="Não tenho interesse" onPress={notInterested} />
        <MenuRow
          icon={<Flag size={20} color={colors.danger} />}
          label="Denunciar"
          danger
          onPress={() => {
            setSheet(null);
            toast("Denúncias ainda não estão disponíveis");
          }}
        />
      </BottomSheet>
    </View>
  );
}

function TabButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tab, selected && styles.tabSelected]}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.tabText, selected && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function MenuRow({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={styles.menuRow} accessibilityRole="button">
      <View style={styles.menuIcon}>{icon}</View>
      <Text style={[styles.menuText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  loading: { marginTop: 120 },

  topBar: { position: "absolute", top: 0, left: 0, right: 0 },
  tabs: { height: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 22 },
  tab: { paddingVertical: 6, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabSelected: { borderBottomColor: colors.text },
  tabText: { color: "#B8BEC4", fontFamily: fonts.bodySemibold, fontSize: 15 },
  search: {
    position: "absolute",
    right: 10,
    bottom: 10,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },

  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 36,
    backgroundColor: colors.bg,
  },
  emptyIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  emptyTitle: { ...displayFont, color: colors.text, fontSize: 20, textAlign: "center" },
  emptyText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, textAlign: "center" },

  commentsEmpty: { alignItems: "center", paddingVertical: 40, gap: 6 },
  commentsEmptyTitle: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 15 },
  commentsEmptyText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13 },
  commentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  commentInput: {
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
  commentSend: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },

  menuRow: { height: 58, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16 },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    justifyContent: "center",
  },
  menuText: { flex: 1, color: colors.text, fontFamily: fonts.bodyMedium, fontSize: 15 },
});
