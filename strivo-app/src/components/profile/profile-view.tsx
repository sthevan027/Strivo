import { Avatar } from "@/src/components/ui/avatar";
import { BottomSheet } from "@/src/components/ui/bottom-sheet";
import { Button } from "@/src/components/ui/button";
import { SheetAction } from "@/src/components/ui/sheet-action";
import { AppText } from "@/src/components/ui/text";
import { useToast } from "@/src/components/ui/toast";
import { useAuth } from "@/src/contexts/AuthContext";
import { checkIfFollowing, setFollowing } from "@/src/services/follow";
import { getSignedUrls } from "@/src/services/media";
import {
  getProfileCounts,
  getPublicProfile,
  getUserPosts,
  type ProfileCounts,
  type ProfilePost,
} from "@/src/services/profile";
import { colors } from "@/src/theme/tokens";
import type { PublicProfile } from "@/src/types/profile";
import { avatarTone, formatCount } from "@/src/utils/format";
import { communityHref } from "@/src/utils/routes";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import {
  ChevronLeft,
  Copy,
  Grid3x3,
  Layers,
  MoreHorizontal,
  PlayCircle,
  Radio,
  Settings,
  Share2,
  Users,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Tab = "posts" | "videos" | "lives";

const BANNER_HEIGHT = 132;
const GRID_GAP = 2;

interface ProfileViewProps {
  userId: string;
  /** Perfil próprio (aba) ou de outra pessoa (tela empilhada com voltar). */
  mode: "own" | "other";
}

export function ProfileView({ userId, mode }: ProfileViewProps) {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const myId = user?.id;
  const isMe = userId === myId;

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [counts, setCounts] = useState<ProfileCounts | null>(null);
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [isFollowing, setIsFollowing] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>("posts");
  const [menuOpen, setMenuOpen] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const load = useCallback(async () => {
    const [p, c, list, followingMe] = await Promise.all([
      getPublicProfile(userId),
      getProfileCounts(userId),
      getUserPosts(userId),
      myId && !isMe ? checkIfFollowing(myId, userId) : false,
    ]);
    if (!p) {
      setStatus("missing");
      return;
    }
    setProfile(p);
    setCounts(c);
    setPosts(list);
    setIsFollowing(followingMe);
    setStatus("ready");

    const paths = list.flatMap((post) => (post.cover?.kind === "photo" ? [post.cover.path] : []));
    if (paths.length) getSignedUrls(paths).then(setCovers).catch(() => {});
  }, [userId, myId, isMe]);

  // Recarrega ao voltar para a tela (ex.: depois de editar o perfil ou publicar).
  useFocusEffect(
    useCallback(() => {
      load().catch((err) => {
        console.warn("Erro ao carregar perfil:", err);
        setStatus((s) => (s === "ready" ? s : "error"));
      });
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } catch {
      toast("Não foi possível atualizar o perfil");
    } finally {
      setRefreshing(false);
    }
  };

  const toggleFollow = async () => {
    if (!myId || followBusy) return;
    const follow = !isFollowing;
    setFollowBusy(true);
    setIsFollowing(follow);
    setCounts((c) => c && { ...c, followers: Math.max(0, c.followers + (follow ? 1 : -1)) });
    try {
      await setFollowing(myId, userId, follow);
    } catch {
      setIsFollowing(!follow);
      setCounts((c) => c && { ...c, followers: Math.max(0, c.followers + (follow ? -1 : 1)) });
      toast(follow ? "Não foi possível seguir" : "Não foi possível deixar de seguir");
    } finally {
      setFollowBusy(false);
    }
  };

  const handle = profile?.username ?? profile?.name ?? "";

  const shareProfile = () => {
    setMenuOpen(false);
    Share.share({ message: `Siga @${handle} no Strivo` }).catch(() => {});
  };

  const copyHandle = async () => {
    setMenuOpen(false);
    await Clipboard.setStringAsync(`@${handle}`);
    toast("Nome de usuário copiado");
  };

  if (status === "loading") {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator color={colors.fg.muted} />
      </View>
    );
  }

  if (status !== "ready" || !profile || !counts) {
    return (
      <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
        {mode === "other" && <BackButton onPress={() => router.back()} />}
        <View className="flex-1 items-center justify-center gap-4 px-10">
          <AppText weight="bold" className="text-center text-[17px]">
            {status === "missing" ? "Perfil não encontrado" : "Não foi possível carregar o perfil"}
          </AppText>
          {status === "error" && (
            <Button
              title="Tentar de novo"
              height={46}
              pill
              className="self-stretch"
              onPress={() => {
                setStatus("loading");
                load().catch(() => setStatus("error"));
              }}
            />
          )}
        </View>
      </View>
    );
  }

  const visible = tab === "posts" ? posts : tab === "videos" ? posts.filter((p) => p.cover?.kind === "video") : [];
  const cell = (width - GRID_GAP * 2) / 3;

  const header = (
    <View>
      {/* Banner (ainda sem upload de capa: gradiente no tom do avatar) */}
      <View style={{ height: BANNER_HEIGHT + insets.top }}>
        <LinearGradient
          colors={[avatarTone(profile.id), colors.canvas]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View
          className="absolute left-0 right-0 flex-row items-center justify-between px-2"
          style={{ top: insets.top + 8 }}
        >
          {mode === "own" ? (
            <AppText weight="bold" className="px-2 text-[16px]" numberOfLines={1}>
              {handle}
            </AppText>
          ) : (
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Voltar"
              className="h-10 flex-row items-center gap-1 rounded-full bg-black/45 pl-2 pr-3"
            >
              <ChevronLeft size={22} color={colors.fg.DEFAULT} />
              <AppText weight="bold" className="max-w-[220px] text-[16px]" numberOfLines={1}>
                {handle}
              </AppText>
            </Pressable>
          )}

          {mode === "own" ? (
            <Pressable
              onPress={() => router.push("/screens/configuration")}
              accessibilityRole="button"
              accessibilityLabel="Configurações"
              className="h-10 w-10 items-center justify-center"
            >
              <Settings size={24} color={colors.fg.DEFAULT} strokeWidth={1.8} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => setMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Mais opções"
              className="h-10 w-10 items-center justify-center rounded-full bg-black/45"
            >
              <MoreHorizontal size={22} color={colors.fg.DEFAULT} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Avatar + números */}
      <View className="flex-row items-end gap-2 px-4" style={{ marginTop: -44 }}>
        <Avatar id={profile.id} label={handle} uri={profile.avatar} size={96} ring={colors.line.strong} />
        <View className="flex-1 flex-row justify-around pb-2">
          <Stat value={counts.posts} label="publicações" />
          <Stat
            value={counts.followers}
            label="seguidores"
            onPress={() => router.push(communityHref(profile.id, "followers"))}
          />
          <Stat
            value={counts.following}
            label="seguindo"
            onPress={() => router.push(communityHref(profile.id, "following"))}
          />
        </View>
      </View>

      {/* Nome e bio */}
      <View className="gap-1 px-4 pt-3">
        <AppText weight="bold" className="text-[18px]">
          {profile.name}
        </AppText>
        {!!profile.bio && <AppText className="text-[14px] leading-[21px]">{profile.bio}</AppText>}
      </View>

      {/* Ações */}
      <View className="flex-row gap-2 px-4 pb-4 pt-4">
        {isMe ? (
          <>
            <Button
              title="Editar perfil"
              variant="secondary"
              height={36}
              className="flex-1"
              onPress={() => router.push("/screens/edit-profile")}
            />
            <Button title="Compartilhar perfil" variant="secondary" height={36} className="flex-1" onPress={shareProfile} />
          </>
        ) : (
          <>
            <Button
              title={isFollowing ? "Seguindo" : "Seguir"}
              variant={isFollowing ? "secondary" : "primary"}
              height={36}
              className="flex-1"
              onPress={toggleFollow}
              accessibilityLabel={isFollowing ? "Deixar de seguir" : "Seguir"}
            />
            <Pressable
              onPress={() => router.push(communityHref(profile.id, "followers"))}
              accessibilityRole="button"
              accessibilityLabel="Comunidade"
              className="h-9 w-[42px] items-center justify-center rounded-[10px] bg-surface-muted active:opacity-80"
            >
              <Users size={18} color={colors.fg.DEFAULT} />
            </Pressable>
          </>
        )}
      </View>

      {/* Abas */}
      <View className="flex-row border-t border-line">
        <TabButton icon={Grid3x3} label="Publicações" active={tab === "posts"} onPress={() => setTab("posts")} />
        <TabButton icon={PlayCircle} label="Vídeos" active={tab === "videos"} onPress={() => setTab("videos")} />
        <TabButton icon={Radio} label="Lives" active={tab === "lives"} onPress={() => setTab("lives")} />
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-canvas">
      <FlatList
        data={visible}
        key="grid"
        numColumns={3}
        keyExtractor={(p) => String(p.id)}
        columnWrapperStyle={{ gap: GRID_GAP }}
        ItemSeparatorComponent={() => <View style={{ height: GRID_GAP }} />}
        ListHeaderComponent={header}
        renderItem={({ item }) => <GridCell post={item} uri={item.cover ? covers[item.cover.path] : undefined} size={cell} />}
        ListEmptyComponent={<EmptyTab tab={tab} isMe={isMe} />}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.fg.muted} />
        }
        contentContainerStyle={{ paddingBottom: 24 }}
      />

      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)}>
        <View className="pt-2">
          <SheetAction icon={Share2} label="Compartilhar perfil" onPress={shareProfile} />
          <SheetAction icon={Copy} label="Copiar nome de usuário" onPress={copyHandle} />
        </View>
      </BottomSheet>
    </View>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Voltar"
      className="ml-1 h-11 w-11 items-center justify-center"
    >
      <ChevronLeft size={26} color={colors.fg.DEFAULT} />
    </Pressable>
  );
}

function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={`${value} ${label}`}
      className="items-center"
    >
      <AppText weight="bold" className="text-[17px]">
        {formatCount(value)}
      </AppText>
      <AppText className="text-[12px] text-fg-muted">{label}</AppText>
    </Pressable>
  );
}

function TabButton({
  icon: Icon,
  label,
  active,
  onPress,
}: {
  icon: typeof Grid3x3;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      className="h-12 flex-1 items-center justify-center"
      style={{ borderBottomWidth: 2, borderBottomColor: active ? colors.fg.DEFAULT : "transparent" }}
    >
      <Icon size={22} color={active ? colors.fg.DEFAULT : colors.fg.subtle} strokeWidth={1.8} />
    </Pressable>
  );
}

function GridCell({ post, uri, size }: { post: ProfilePost; uri: string | undefined; size: number }) {
  const isVideo = post.cover?.kind === "video";
  return (
    <View style={{ width: size, height: size * (4 / 3) }} className="bg-surface">
      {uri ? (
        <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" transition={150} />
      ) : (
        <View className="flex-1 items-center justify-center p-2">
          {isVideo ? (
            <PlayCircle size={28} color={colors.fg.muted} strokeWidth={1.6} />
          ) : (
            <AppText className="text-center text-[12px] text-fg-muted" numberOfLines={4}>
              {post.caption ?? ""}
            </AppText>
          )}
        </View>
      )}
      {post.mediaCount > 1 && (
        <View className="absolute right-[6px] top-[6px]">
          <Layers size={16} color="#FFFFFF" />
        </View>
      )}
    </View>
  );
}

function EmptyTab({ tab, isMe }: { tab: Tab; isMe: boolean }) {
  const text =
    tab === "lives"
      ? "Nenhuma live por aqui ainda."
      : tab === "videos"
        ? "Nenhum vídeo publicado."
        : isMe
          ? "Você ainda não publicou nada."
          : "Nenhuma publicação ainda.";
  return (
    <View className="items-center px-10 pt-12">
      <AppText className="text-center text-[14px] text-fg-muted">{text}</AppText>
    </View>
  );
}
