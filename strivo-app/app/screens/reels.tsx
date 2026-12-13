import { CommentsSheet } from "@/src/components/strivo/CommentsSheet";
import { VideoItem, VideoSlide } from "@/src/components/strivo/VideoSlide";
import { BottomSheet } from "@/src/components/ui/BottomSheet";
import { Button } from "@/src/components/ui/Button";
import { useAuth } from "@/src/contexts/AuthContext";
import { useFeedback } from "@/src/contexts/FeedbackContext";
import { followUser, unfollowUser } from "@/src/services/follow";
import { fetchPostStats, PostStats, setLiked } from "@/src/services/posts";
import { signMediaPaths } from "@/src/lib/media";
import { supabase } from "@/src/lib/supabase";
import { colors, displayFont, fonts, radii } from "@/src/theme/strivo";
import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { EyeOff, Flag, Link2, Search, Share2, Video } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  LayoutChangeEvent,
  Pressable,
  Share,
  StyleSheet,
  Text,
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

export default function VideosScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [tab, setTab] = useState<Tab>("forYou");
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [stats, setStats] = useState<Record<number, PostStats>>({});
  const [loading, setLoading] = useState(true);
  const [height, setHeight] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [sheet, setSheet] = useState<Sheet>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [{ data: feed }, follows] = await Promise.all([
          supabase.rpc("get_feed", { p_limit: 50, p_cursor_at: null, p_cursor_id: null }),
          user
            ? supabase.from("follows").select("following_id").eq("follower_id", user.id)
            : Promise.resolve({ data: [] as { following_id: string }[] }),
        ]);
        const withVideo = ((feed ?? []) as FeedPost[]).flatMap((p) => {
          const video = p.media.find((m) => m.kind === "video");
          return video ? [{ post: p, path: video.path }] : [];
        });
        const urls = await signMediaPaths(withVideo.map((v) => v.path));
        const items: VideoItem[] = withVideo
          .filter((v) => urls[v.path])
          .map(({ post, path }) => ({ id: post.id, url: urls[path], caption: post.caption, author: post.author }));
        setVideos(items);
        setStats(await fetchPostStats(items.map((v) => v.id)));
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

  // Curtida otimista: atualiza na hora e desfaz se o banco recusar.
  async function toggleLike(id: number) {
    if (!user) {
      toast("Entre na sua conta para curtir");
      return;
    }
    const before = stats[id] ?? { likeCount: 0, commentCount: 0, likedByMe: false };
    const liked = !before.likedByMe;
    setStats((s) => ({ ...s, [id]: { ...before, likedByMe: liked, likeCount: Math.max(0, before.likeCount + (liked ? 1 : -1)) } }));
    try {
      await setLiked(id, user.id, liked);
    } catch {
      setStats((s) => ({ ...s, [id]: before }));
      toast("Não foi possível curtir. Tente de novo.");
    }
  }

  const onCommentCount = useCallback((postId: number, count: number) => {
    setStats((s) => ({ ...s, [postId]: { ...(s[postId] ?? { likeCount: 0, likedByMe: false }), commentCount: count } }));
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
              liked={!!stats[item.id]?.likedByMe}
              likeCount={stats[item.id]?.likeCount ?? 0}
              commentCount={stats[item.id]?.commentCount ?? 0}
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

      <CommentsSheet
        postId={sheet === "comments" && current ? current.id : null}
        postAuthorId={current?.author.id}
        onClose={() => setSheet(null)}
        onCountChange={onCommentCount}
      />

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
