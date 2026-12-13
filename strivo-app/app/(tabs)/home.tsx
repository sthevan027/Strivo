import { ContentCard } from "@/src/components/strivo/ContentCard";
import { StoryBubble } from "@/src/components/strivo/StoryBubble";
import { Button } from "@/src/components/ui/Button";
import { useSignedMedia } from "@/src/lib/media";
import { supabase } from "@/src/lib/supabase";
import { colors, displayFont, fonts } from "@/src/theme/strivo";
import { useRouter } from "expo-router";
import { Bell, Plus } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Tela Início — protótipo: design/prototype/Main.dc.html
// Cabeçalho com o logo, barra de stories e grade de conteúdos em duas colunas.

interface MediaItem {
  id: number;
  path: string;
  kind: "photo" | "video";
  mime_type?: string;
}

interface FeedPost {
  id: number;
  caption: string | null;
  created_at: string;
  author: { id: string; name: string; avatar: string | null };
  media: MediaItem[];
}

// Linha da barra de stories (RPC get_story_bar, supabase/002_social.sql).
interface StoryAuthor {
  author_id: string;
  name: string;
  avatar: string | null;
  has_unseen: boolean;
  is_me: boolean;
}

const LIMIT = 20;
// Alturas das miniaturas, alternadas como no protótipo para formar a grade.
const TALL = 236;
const SHORT = 180;

/** Divide os posts em duas colunas, alternando cartões altos e baixos. */
function toColumns(posts: FeedPost[]) {
  const left: { post: FeedPost; height: number }[] = [];
  const right: { post: FeedPost; height: number }[] = [];
  posts.forEach((post, i) => {
    const row = Math.floor(i / 2);
    const tallOnLeft = row % 2 === 0;
    if (i % 2 === 0) left.push({ post, height: tallOnLeft ? TALL : SHORT });
    else right.push({ post, height: tallOnLeft ? SHORT : TALL });
  });
  return [left, right];
}

export default function HomeScreen() {
  const router = useRouter();
  const [stories, setStories] = useState<StoryAuthor[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const cursor = useRef<{ created_at: string; id: number } | null>(null);

  // Stories ativos de quem eu sigo; os não vistos vêm primeiro.
  const loadStories = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_story_bar");
    if (error) console.log("Erro stories:", error.message);
    setStories(((data ?? []) as StoryAuthor[]).filter((s) => !s.is_me));
  }, []);

  const loadFeed = useCallback(async (reset: boolean) => {
    try {
      const from = reset ? null : cursor.current;
      const { data, error } = await supabase.rpc("get_feed", {
        p_limit: LIMIT + 1,
        p_cursor_at: from?.created_at ?? null,
        p_cursor_id: from?.id ?? null,
      });
      if (error) throw error;
      const rows: FeedPost[] = data ?? [];
      const hasNext = rows.length > LIMIT;
      const items = hasNext ? rows.slice(0, LIMIT) : rows;
      setPosts((prev) => (reset ? items : [...prev, ...items]));
      setHasMore(hasNext);
      const last = items[items.length - 1];
      if (last) cursor.current = { created_at: last.created_at, id: last.id };
    } catch (err) {
      console.log("Erro feed:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await Promise.all([loadStories(), loadFeed(true)]);
    };
    load();
  }, [loadStories, loadFeed]);

  function onRefresh() {
    setRefreshing(true);
    cursor.current = null;
    loadStories();
    loadFeed(true);
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const nearEnd = layoutMeasurement.height + contentOffset.y >= contentSize.height - 400;
    if (nearEnd && hasMore && !loadingMore && !loading) {
      setLoadingMore(true);
      loadFeed(false);
    }
  }

  const openProfile = (userId: string) =>
    router.push({ pathname: "/screens/profile/other-user-profile", params: { userId } });

  const columns = toColumns(posts);
  const urls = useSignedMedia(posts.flatMap((p) => p.media.filter((m) => m.kind === "photo").map((m) => m.path)));

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.logo} accessibilityRole="header" accessibilityLabel="Strivo">
          <Text style={styles.logoText}>strivo</Text>
          <View style={styles.logoDot} />
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push("/screens/create/create-post")}
            style={styles.headerButton}
            accessibilityRole="button"
            accessibilityLabel="Criar"
          >
            <Plus size={26} color={colors.text} strokeWidth={1.8} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/screens/notifications")}
            style={styles.headerButton}
            accessibilityRole="button"
            accessibilityLabel="Notificações"
          >
            <Bell size={24} color={colors.text} strokeWidth={1.8} />
            <View style={styles.badge} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={200}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />
        }
        contentContainerStyle={styles.scrollContent}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stories}
        >
          <StoryBubble own label="Seu storie" onPress={() => router.push("/screens/story-screen")} />
          {stories.map((s) => (
            <StoryBubble
              key={s.author_id}
              label={s.name}
              uri={s.avatar}
              seed={s.author_id}
              state={s.has_unseen ? "new" : "seen"}
              onPress={() => openProfile(s.author_id)}
            />
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator color={colors.text} style={styles.loading} />
        ) : posts.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nada por aqui ainda</Text>
            <Text style={styles.emptyText}>
              Siga pessoas ou publique algo para ver conteúdos no seu início.
            </Text>
            <Button
              label="Criar publicação"
              shape="pill"
              onPress={() => router.push("/screens/create/create-post")}
              style={styles.emptyButton}
            />
          </View>
        ) : (
          <View style={styles.grid}>
            {columns.map((col, c) => (
              <View key={c} style={styles.column}>
                {col.map(({ post, height }) => {
                  const media = post.media[0];
                  const isVideo = media?.kind === "video";
                  return (
                    <ContentCard
                      key={post.id}
                      title={post.caption}
                      author={post.author}
                      height={height}
                      imageUrl={media && !isVideo ? urls[media.path] ?? null : null}
                      isVideo={isVideo}
                      onAuthorPress={() => openProfile(post.author.id)}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        )}

        {loadingMore ? <ActivityIndicator color={colors.textMuted} style={styles.more} /> : null}
      </ScrollView>
    </SafeAreaView>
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
  logo: { flexDirection: "row", alignItems: "flex-end" },
  logoText: { ...displayFont, fontSize: 26, letterSpacing: -0.5, color: colors.text },
  logoDot: {
    width: 7,
    height: 7,
    borderRadius: 2,
    backgroundColor: colors.brand,
    marginLeft: 3,
    marginBottom: 7,
  },
  headerActions: { flexDirection: "row" },
  headerButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: 9,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.live,
    borderWidth: 2,
    borderColor: colors.bg,
  },

  scrollContent: { paddingBottom: 24 },
  stories: { gap: 6, paddingTop: 6, paddingBottom: 14, paddingHorizontal: 10 },

  grid: { flexDirection: "row", gap: 12, paddingHorizontal: 14 },
  column: { flex: 1, minWidth: 0 },

  loading: { marginTop: 48 },
  more: { marginVertical: 16 },

  empty: { alignItems: "center", paddingHorizontal: 36, paddingTop: 56, gap: 10 },
  emptyTitle: { ...displayFont, fontSize: 18, color: colors.text, textAlign: "center" },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    textAlign: "center",
  },
  emptyButton: { marginTop: 8 },
});
