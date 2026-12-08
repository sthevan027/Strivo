import { FeedPost } from "@/src/components/feed/feed-post";
import { Avatar } from "@/src/components/ui/avatar";
import { BottomSheet } from "@/src/components/ui/bottom-sheet";
import { Button } from "@/src/components/ui/button";
import { SheetAction } from "@/src/components/ui/sheet-action";
import { AppText } from "@/src/components/ui/text";
import { useToast } from "@/src/components/ui/toast";
import { useAuth } from "@/src/contexts/AuthContext";
import { supabase } from "@/src/lib/supabase";
import {
  deletePost,
  getFeedPage,
  type FeedCursor,
  type FeedPost as FeedPostData,
} from "@/src/services/feed";
import { setFollowing } from "@/src/services/follow";
import { getSignedUrls } from "@/src/services/media";
import { getFollowingIds } from "@/src/services/profile";
import { colors } from "@/src/theme/tokens";
import { profileHref } from "@/src/utils/routes";
import { useRouter } from "expo-router";
import { Bell, ImageOff, Plus, Trash2, UserRound } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const PAGE_SIZE = 10;

interface Creator {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
}

export default function HomeScreen() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const myId = user?.id;

  const [posts, setPosts] = useState<FeedPostData[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [following, setFollowingIds] = useState<Set<string>>(new Set());
  const [creators, setCreators] = useState<Creator[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sheetPost, setSheetPost] = useState<FeedPostData | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const cursor = useRef<FeedCursor | null>(null);
  const hasMore = useRef(true);

  const signMedia = useCallback(async (page: FeedPostData[]) => {
    const paths = page.flatMap((p) => p.media.map((m) => m.path));
    if (paths.length === 0) return;
    const urls = await getSignedUrls(paths);
    setMediaUrls((prev) => ({ ...prev, ...urls }));
  }, []);

  /** Carrega a primeira página; lança erro para quem chamou decidir o aviso. */
  const loadFirstPage = useCallback(async () => {
    const [{ posts: page, next }, followingIds, ranking] = await Promise.all([
      getFeedPage(PAGE_SIZE, null),
      myId ? getFollowingIds(myId) : Promise.resolve(new Set<string>()),
      supabase.rpc("get_ranking", { p_limit: 12 }),
    ]);
    cursor.current = next;
    hasMore.current = !!next;
    setPosts(page);
    setFollowingIds(followingIds);
    setCreators(((ranking.data ?? []) as Creator[]).filter((c) => c.id !== myId));
    setStatus("ready");
    signMedia(page);
  }, [myId, signMedia]);

  const initialLoad = useCallback(() => {
    setStatus("loading");
    loadFirstPage().catch((err) => {
      console.warn("Erro ao carregar o feed:", err);
      setStatus("error");
    });
  }, [loadFirstPage]);

  useEffect(() => {
    initialLoad();
  }, [initialLoad]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadFirstPage();
    } catch (err) {
      console.warn("Erro ao atualizar o feed:", err);
      toast("Não foi possível atualizar o feed");
    } finally {
      setRefreshing(false);
    }
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore.current || !cursor.current) return;
    setLoadingMore(true);
    try {
      const { posts: page, next } = await getFeedPage(PAGE_SIZE, cursor.current);
      cursor.current = next;
      hasMore.current = !!next;
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...page.filter((p) => !seen.has(p.id))];
      });
      signMedia(page);
    } catch (err) {
      console.warn("Erro ao paginar o feed:", err);
      toast("Não foi possível carregar mais publicações");
    } finally {
      setLoadingMore(false);
    }
  };

  const toggleFollow = useCallback(
    async (authorId: string) => {
      if (!myId) return;
      const follow = !following.has(authorId);
      const apply = (on: boolean) =>
        setFollowingIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(authorId);
          else next.delete(authorId);
          return next;
        });

      apply(follow);
      try {
        await setFollowing(myId, authorId, follow);
      } catch {
        apply(!follow);
        toast(follow ? "Não foi possível seguir" : "Não foi possível deixar de seguir");
      }
    },
    [following, myId, toast],
  );

  const openProfile = useCallback(
    (authorId: string) => router.push(profileHref(authorId, myId)),
    [router, myId],
  );

  const closeSheet = () => {
    setSheetPost(null);
    setConfirmDelete(false);
  };

  const removePost = async () => {
    if (!sheetPost) return;
    setDeleting(true);
    try {
      await deletePost(sheetPost.id);
      setPosts((prev) => prev.filter((p) => p.id !== sheetPost.id));
      closeSheet();
      toast("Publicação excluída");
    } catch {
      toast("Não foi possível excluir");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <HomeHeader
        onCreate={() => router.push("/screens/create/create-post")}
        onNotifications={() => router.push("/screens/notifications")}
      />

      {status === "loading" ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.fg.muted} />
        </View>
      ) : status === "error" ? (
        <View className="flex-1 items-center justify-center gap-4 px-10">
          <AppText weight="bold" className="text-center text-[17px]">
            Não foi possível carregar o feed
          </AppText>
          <AppText className="text-center text-[14px] text-fg-muted">
            Verifique sua conexão e tente de novo.
          </AppText>
          <Button
            title="Tentar de novo"
            height={46}
            pill
            className="self-stretch"
            onPress={initialLoad}
          />
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(p) => String(p.id)}
          renderItem={({ item }) => (
            <FeedPost
              post={item}
              mediaUrls={mediaUrls}
              isMine={item.author_id === myId}
              isFollowing={following.has(item.author_id)}
              onToggleFollow={toggleFollow}
              onOpenProfile={openProfile}
              onMore={setSheetPost}
            />
          )}
          ListHeaderComponent={
            <CreatorsRow
              creators={creators}
              onCreate={() => router.push("/screens/create/create-post")}
              onOpen={openProfile}
            />
          }
          ListEmptyComponent={
            <View className="items-center gap-2 px-10 pt-16">
              <ImageOff size={36} color={colors.fg.subtle} strokeWidth={1.6} />
              <AppText weight="bold" className="text-center text-[16px]">
                Nada por aqui ainda
              </AppText>
              <AppText className="text-center text-[14px] text-fg-muted">
                Siga criadores ou faça a primeira publicação.
              </AppText>
            </View>
          }
          ListFooterComponent={
            loadingMore ? <ActivityIndicator color={colors.fg.muted} className="py-6" /> : null
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.6}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.fg.muted} />
          }
          extraData={{ following, mediaUrls }}
        />
      )}

      <BottomSheet visible={!!sheetPost} onClose={closeSheet}>
        {sheetPost && !confirmDelete && (
          <View className="pt-2">
            <SheetAction
              icon={UserRound}
              label="Ver perfil"
              onPress={() => {
                const authorId = sheetPost.author_id;
                closeSheet();
                openProfile(authorId);
              }}
            />
            {sheetPost.author_id === myId && (
              <SheetAction
                icon={Trash2}
                label="Excluir publicação"
                danger
                onPress={() => setConfirmDelete(true)}
              />
            )}
          </View>
        )}
        {sheetPost && confirmDelete && (
          <View className="gap-3 px-[22px] pt-4">
            <AppText display="bold" className="text-[18px]">
              Excluir publicação?
            </AppText>
            <AppText className="text-[14px] text-fg-muted">
              Ela some do seu perfil e do feed. Não dá para desfazer.
            </AppText>
            <View className="mt-2 flex-row gap-3">
              <Button title="Cancelar" variant="secondary" height={48} className="flex-1" onPress={closeSheet} />
              <Button
                title="Excluir"
                variant="danger"
                height={48}
                className="flex-1"
                loading={deleting}
                onPress={removePost}
              />
            </View>
          </View>
        )}
      </BottomSheet>
    </SafeAreaView>
  );
}

function HomeHeader({ onCreate, onNotifications }: { onCreate: () => void; onNotifications: () => void }) {
  return (
    <View className="h-14 flex-row items-center justify-between pl-4 pr-[6px]">
      <View className="flex-row items-end" accessibilityRole="header" accessibilityLabel="Strivo">
        <AppText display className="text-[26px] tracking-[-0.5px]">
          strivo
        </AppText>
        <View className="mb-[7px] ml-[3px] h-[7px] w-[7px] rounded-[2px] bg-brand" />
      </View>
      <View className="flex-row">
        <Pressable
          onPress={onCreate}
          accessibilityRole="button"
          accessibilityLabel="Criar"
          className="h-11 w-11 items-center justify-center"
        >
          <Plus size={26} color={colors.fg.DEFAULT} strokeWidth={1.8} />
        </Pressable>
        <Pressable
          onPress={onNotifications}
          accessibilityRole="button"
          accessibilityLabel="Notificações"
          className="h-11 w-11 items-center justify-center"
        >
          <Bell size={24} color={colors.fg.DEFAULT} strokeWidth={1.8} />
        </Pressable>
      </View>
    </View>
  );
}

/** Faixa do topo: atalho para publicar + criadores em destaque (ranking). */
function CreatorsRow({
  creators,
  onCreate,
  onOpen,
}: {
  creators: Creator[];
  onCreate: () => void;
  onOpen: (id: string) => void;
}) {
  return (
    <View className="mb-2 border-b border-line">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, paddingHorizontal: 10, paddingTop: 6, paddingBottom: 14 }}
      >
        <Pressable
          onPress={onCreate}
          accessibilityRole="button"
          accessibilityLabel="Nova publicação"
          className="w-[72px] items-center gap-[7px]"
        >
          <View
            className="h-16 w-16 items-center justify-center rounded-full bg-surface"
            style={{ borderWidth: 2, borderStyle: "dashed", borderColor: "#8A929B" }}
          >
            <Plus size={30} color={colors.fg.DEFAULT} strokeWidth={2.2} />
          </View>
          <AppText className="text-[11px]" numberOfLines={1}>
            Publicar
          </AppText>
        </Pressable>

        {creators.map((c) => {
          const handle = c.username ?? c.name;
          return (
            <Pressable
              key={c.id}
              onPress={() => onOpen(c.id)}
              accessibilityRole="link"
              accessibilityLabel={`Perfil de ${handle}`}
              className="w-[72px] items-center gap-[7px]"
            >
              <Avatar id={c.id} label={handle} uri={c.avatar} size={64} ring={colors.line.strong} />
              <AppText className="max-w-[68px] text-[11px]" numberOfLines={1}>
                {handle}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
