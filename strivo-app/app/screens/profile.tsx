import { Avatar } from "@/src/components/strivo/Avatar";
import { CommentsSheet } from "@/src/components/strivo/CommentsSheet";
import { BottomSheet } from "@/src/components/ui/BottomSheet";
import { MenuRow } from "@/src/components/ui/MenuRow";
import { useAuth } from "@/src/contexts/AuthContext";
import { useFeedback } from "@/src/contexts/FeedbackContext";
import { useSignedMedia } from "@/src/lib/media";
import { supabase } from "@/src/lib/supabase";
import { fetchPostStats, PostStats, setLiked as saveLike } from "@/src/services/posts";
import { colors, fonts, radii } from "@/src/theme/strivo";
import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  Grid3X3,
  Heart,
  Link2,
  MessageCircle,
  Play,
  Plus,
  QrCode,
  Radio,
  Send,
  Settings,
  Share2,
  SquarePlay,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { Image, Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Perfil próprio — protótipo: design/prototype/Perfil.dc.html

type Tab = "posts" | "videos" | "lives";

interface ProfilePost {
  id: number;
  caption: string | null;
  createdAt: string;
  media: { path: string; kind: "photo" | "video" } | null;
}

function formatCount(n: number) {
  if (n < 1000) return String(n);
  return `${(Math.round(n / 100) / 10).toString().replace(".", ",")} mil`;
}

function timeAgo(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 60) return min <= 1 ? "agora" : `há ${min} minutos`;
  const h = Math.floor(min / 60);
  if (h < 24) return h === 1 ? "há 1 hora" : `há ${h} horas`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ontem";
  if (d < 7) return `há ${d} dias`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [tab, setTab] = useState<Tab>("posts");
  const [shareOpen, setShareOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [viewerStart, setViewerStart] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [postsRes, followersRes, followingRes] = await Promise.all([
        supabase
          .from("posts")
          .select("id, caption, created_at, post_media(order, media(path, kind))")
          .eq("author_id", user.id)
          .order("created_at", { ascending: false })
          .limit(60),
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", user.id),
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", user.id),
      ]);
      if (postsRes.error) console.log("Erro posts do perfil:", postsRes.error);
      setPosts(
        (postsRes.data ?? []).map((p: any) => {
          const first = [...(p.post_media ?? [])].sort((a, b) => a.order - b.order)[0]?.media ?? null;
          return { id: p.id, caption: p.caption, createdAt: p.created_at, media: first };
        }),
      );
      setFollowers(followersRes.count ?? 0);
      setFollowing(followingRes.count ?? 0);
    };
    load();
  }, [user]);

  const urls = useSignedMedia(posts.flatMap((p) => (p.media?.kind === "photo" ? [p.media.path] : [])));
  const username = user?.username ?? "usuario";
  const displayName = user?.name ?? username;
  const profileUrl = `https://strivo.app/${username}`;

  const tiles =
    tab === "posts"
      ? posts.filter((p) => p.media?.kind !== "video")
      : tab === "videos"
        ? posts.filter((p) => p.media?.kind === "video")
        : [];

  async function copyUrl() {
    await Clipboard.setStringAsync(profileUrl);
    setShareOpen(false);
    toast("URL do perfil copiada");
  }

  async function shareProfile() {
    setShareOpen(false);
    try {
      await Share.share({ message: profileUrl });
    } catch {
      // A pessoa fechou a folha de compartilhamento.
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={styles.banner}>
          <LinearGradient colors={["#1F3A4A", "#14202A", colors.bg]} style={StyleSheet.absoluteFill} />
          <LinearGradient
            colors={["rgba(0,0,0,0.55)", "transparent"]}
            style={styles.bannerShade}
            pointerEvents="none"
          />
          <Pressable
            onPress={() => setAccountOpen(true)}
            style={styles.account}
            accessibilityRole="button"
            accessibilityLabel="Trocar de conta"
          >
            <Text style={styles.accountName}>{username}</Text>
            <ChevronDown size={18} color={colors.text} strokeWidth={2.2} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/screens/configuration")}
            style={styles.settings}
            accessibilityRole="button"
            accessibilityLabel="Configurações"
          >
            <Settings size={24} color={colors.text} strokeWidth={1.8} />
          </Pressable>
        </View>

        <View style={styles.identity}>
          <View style={styles.avatarRing}>
            <Avatar uri={user?.avatar} name={displayName} seed={user?.id} size={88} />
          </View>
          <View style={styles.stats}>
            <Stat value={posts.length} label="publicações" />
            <Stat value={followers} label="seguidores" />
            <Stat value={following} label="seguindo" />
          </View>
        </View>

        <View style={styles.bioBlock}>
          <Text style={styles.displayName}>{displayName}</Text>
          {user?.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => router.push("/screens/edit-profile")}
            style={styles.action}
            accessibilityRole="button"
          >
            <Text style={styles.actionText}>Editar perfil</Text>
          </Pressable>
          <Pressable onPress={() => setShareOpen(true)} style={styles.action} accessibilityRole="button">
            <Text style={styles.actionText}>Compartilhar perfil</Text>
          </Pressable>
        </View>

        <View style={styles.tabs}>
          <TabIcon selected={tab === "posts"} onPress={() => setTab("posts")} label="Publicações">
            <Grid3X3 size={22} color={tab === "posts" ? colors.text : colors.textDisabled} strokeWidth={1.8} />
          </TabIcon>
          <TabIcon selected={tab === "videos"} onPress={() => setTab("videos")} label="Vídeos">
            <SquarePlay size={22} color={tab === "videos" ? colors.text : colors.textDisabled} strokeWidth={1.8} />
          </TabIcon>
          <TabIcon selected={tab === "lives"} onPress={() => setTab("lives")} label="Lives">
            <Radio size={22} color={tab === "lives" ? colors.text : colors.textDisabled} strokeWidth={1.8} />
          </TabIcon>
        </View>

        {tiles.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {tab === "posts" ? "Nenhuma publicação ainda" : tab === "videos" ? "Nenhum vídeo ainda" : "Nenhuma live salva"}
            </Text>
            <Text style={styles.emptyText}>
              {tab === "lives"
                ? "Suas lives encerradas aparecem aqui."
                : "Quando você publicar, aparece aqui no seu perfil."}
            </Text>
            {tab !== "lives" ? (
              <Pressable
                onPress={() => router.push("/screens/create/create-post")}
                style={styles.emptyButton}
                accessibilityRole="button"
              >
                <Plus size={16} color={colors.onPrimary} strokeWidth={2.4} />
                <Text style={styles.emptyButtonText}>Criar</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.grid}>
            {Array.from({ length: Math.ceil(tiles.length / 3) }, (_, r) => (
              <View key={r} style={styles.gridRow}>
                {[0, 1, 2].map((k) => {
                  const i = r * 3 + k;
                  const p = tiles[i];
                  if (!p) return <View key={k} style={styles.tileSpacer} />;
                  return (
              <Pressable
                key={p.id}
                onPress={() => setViewerStart(i)}
                style={[styles.tile, { aspectRatio: tab === "videos" ? 0.78 : 1 }]}
                accessibilityRole="button"
                accessibilityLabel={p.caption ?? "Abrir publicação"}
              >
                {p.media?.kind === "photo" ? (
                  urls[p.media.path] ? (
                    <Image source={{ uri: urls[p.media.path] }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  ) : null
                ) : p.media?.kind === "video" ? (
                  <View style={styles.tileVideo}>
                    <Play size={22} color={colors.text} fill={colors.text} />
                  </View>
                ) : (
                  <Text style={styles.tileText} numberOfLines={5}>
                    {p.caption}
                  </Text>
                )}
              </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <BottomSheet visible={shareOpen} onClose={() => setShareOpen(false)} title="Compartilhar perfil" scrollable={false}>
        <MenuRow icon={<Link2 size={20} color={colors.text} />} label="Copiar URL do Perfil" onPress={copyUrl} />
        <MenuRow icon={<Share2 size={20} color={colors.text} />} label="Compartilhar perfil" onPress={shareProfile} />
        <MenuRow
          icon={<QrCode size={20} color={colors.text} />}
          label="Baixar QR Code"
          onPress={() => {
            setShareOpen(false);
            toast("QR Code ainda não está disponível");
          }}
        />
      </BottomSheet>

      <BottomSheet visible={accountOpen} onClose={() => setAccountOpen(false)} title="Trocar de conta" scrollable={false}>
        <View style={styles.accountRow}>
          <Avatar uri={user?.avatar} name={displayName} seed={user?.id} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.accountRowUser} numberOfLines={1}>
              {username}
            </Text>
            <Text style={styles.accountRowName} numberOfLines={1}>
              {displayName}
            </Text>
          </View>
          <Check size={20} color={colors.text} strokeWidth={2.4} />
        </View>
        <MenuRow
          icon={<Plus size={20} color={colors.text} />}
          label="Adicionar conta"
          onPress={() => {
            setAccountOpen(false);
            toast("Várias contas ainda não estão disponíveis");
          }}
        />
      </BottomSheet>

      <PostViewer
        posts={tiles}
        urls={urls}
        start={viewerStart}
        title={tab === "videos" ? "Vídeos" : "Publicações"}
        username={username}
        avatar={user?.avatar ?? null}
        userId={user?.id}
        onClose={() => setViewerStart(null)}
        onShare={async () => {
          await Clipboard.setStringAsync(profileUrl);
          toast("Link copiado");
        }}
      />
    </SafeAreaView>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{formatCount(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function TabIcon({
  selected,
  onPress,
  label,
  children,
}: {
  selected: boolean;
  onPress: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tab, selected && styles.tabSelected]}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
    >
      {children}
    </Pressable>
  );
}

/** Lista das publicações a partir da que foi tocada (protótipo: visualização "Publicações"). */
function PostViewer({
  posts,
  urls,
  start,
  title,
  username,
  avatar,
  userId,
  onClose,
  onShare,
}: {
  posts: ProfilePost[];
  urls: Record<string, string>;
  start: number | null;
  title: string;
  username: string;
  avatar: string | null;
  userId?: string;
  onClose: () => void;
  onShare: () => void;
}) {
  // Salvar ainda não tem tabela: vale só nesta sessão. Curtidas e comentários são reais.
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [stats, setStats] = useState<Record<number, PostStats>>({});
  const [commentsFor, setCommentsFor] = useState<number | null>(null);
  const ordered = start === null ? [] : [...posts.slice(start), ...posts.slice(0, start)];
  const open = start !== null;

  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetchPostStats(posts.map((p) => p.id)).then((s) => {
      if (alive) setStats(s);
    });
    return () => {
      alive = false;
    };
  }, [open, posts]);

  async function toggleLike(id: number) {
    if (!userId) return;
    const before = stats[id] ?? { likeCount: 0, commentCount: 0, likedByMe: false };
    const liked = !before.likedByMe;
    setStats((s) => ({ ...s, [id]: { ...before, likedByMe: liked, likeCount: Math.max(0, before.likeCount + (liked ? 1 : -1)) } }));
    try {
      await saveLike(id, userId, liked);
    } catch {
      setStats((s) => ({ ...s, [id]: before }));
    }
  }

  const toggle = (set: Set<number>, id: number) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  return (
    <Modal visible={start !== null} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.viewerHeader}>
          <Pressable onPress={onClose} style={styles.viewerBack} accessibilityRole="button" accessibilityLabel="Voltar">
            <ChevronLeft size={28} color={colors.text} strokeWidth={2} />
          </Pressable>
          <View>
            <Text style={styles.viewerUser}>{username}</Text>
            <Text style={styles.viewerTitle}>{title}</Text>
          </View>
        </View>
        <ScrollView>
          {ordered.map((p) => (
            <View key={p.id} style={styles.article}>
              <View style={styles.articleHead}>
                <Avatar uri={avatar} name={username} seed={userId} size={32} />
                <View>
                  <Text style={styles.articleUser}>{username}</Text>
                  <Text style={styles.articleKind}>{p.media?.kind === "video" ? "Vídeo" : "Publicação"}</Text>
                </View>
              </View>
              <View style={[styles.articleMedia, { aspectRatio: p.media?.kind === "video" ? 0.9 : 1 }]}>
                {p.media?.kind === "photo" ? (
                  urls[p.media.path] ? (
                    <Image source={{ uri: urls[p.media.path] }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  ) : null
                ) : p.media?.kind === "video" ? (
                  <Play size={36} color={colors.text} fill={colors.text} />
                ) : (
                  <Text style={styles.articleTextOnly}>{p.caption}</Text>
                )}
              </View>
              <View style={styles.articleActions}>
                <Pressable onPress={() => toggleLike(p.id)} accessibilityRole="button" accessibilityLabel="Curtir">
                  <Heart
                    size={26}
                    color={stats[p.id]?.likedByMe ? colors.live : colors.text}
                    fill={stats[p.id]?.likedByMe ? colors.live : "transparent"}
                    strokeWidth={1.8}
                  />
                </Pressable>
                <Pressable onPress={() => setCommentsFor(p.id)} accessibilityRole="button" accessibilityLabel="Comentar">
                  <MessageCircle size={26} color={colors.text} strokeWidth={1.8} />
                </Pressable>
                <Pressable onPress={onShare} accessibilityRole="button" accessibilityLabel="Compartilhar">
                  <Send size={24} color={colors.text} strokeWidth={1.8} />
                </Pressable>
                <View style={{ flex: 1 }} />
                <Pressable onPress={() => setSaved((s) => toggle(s, p.id))} accessibilityRole="button" accessibilityLabel="Salvar">
                  <Bookmark
                    size={24}
                    color={colors.text}
                    fill={saved.has(p.id) ? colors.text : "transparent"}
                    strokeWidth={1.8}
                  />
                </Pressable>
              </View>
              {stats[p.id]?.likeCount ? (
                <Text style={styles.articleLikes}>
                  {stats[p.id].likeCount === 1 ? "1 curtida" : `${stats[p.id].likeCount.toLocaleString("pt-BR")} curtidas`}
                </Text>
              ) : null}
              {p.caption && p.media ? (
                <Text style={styles.articleCaption}>
                  <Text style={{ fontFamily: fonts.bodyBold }}>{username} </Text>
                  {p.caption}
                </Text>
              ) : null}
              <Pressable onPress={() => setCommentsFor(p.id)} accessibilityRole="button">
                <Text style={styles.articleWhen}>
                  {stats[p.id]?.commentCount
                    ? `${stats[p.id].commentCount} ${stats[p.id].commentCount === 1 ? "comentário" : "comentários"} · `
                    : ""}
                  {timeAgo(p.createdAt)}
                </Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
        <CommentsSheet
          postId={commentsFor}
          postAuthorId={userId}
          onClose={() => setCommentsFor(null)}
          onCountChange={(id, count) =>
            setStats((s) => ({ ...s, [id]: { ...(s[id] ?? { likeCount: 0, likedByMe: false }), commentCount: count } }))
          }
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },

  banner: { height: 132, overflow: "hidden" },
  bannerShade: { position: "absolute", left: 0, right: 0, top: 0, height: 72 },
  account: {
    position: "absolute",
    top: 8,
    left: 8,
    height: 40,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  accountName: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 16 },
  settings: {
    position: "absolute",
    top: 8,
    right: 10,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  identity: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 16, marginTop: -44 },
  avatarRing: { width: 96, height: 96, borderRadius: 48, padding: 4, backgroundColor: colors.bg },
  stats: { flex: 1, flexDirection: "row", paddingBottom: 4, marginLeft: 4 },
  stat: { flex: 1, alignItems: "center" },
  statValue: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 17 },
  statLabel: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12, marginTop: 1 },

  bioBlock: { paddingTop: 14, paddingHorizontal: 16 },
  displayName: { color: colors.text, fontFamily: fonts.display, fontSize: 17, lineHeight: 21 },
  bio: { color: colors.text, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 10 },

  actions: { flexDirection: "row", gap: 8, paddingTop: 14, paddingHorizontal: 16 },
  action: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.control,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 13 },

  tabs: { flexDirection: "row", marginTop: 16, borderTopWidth: 1, borderTopColor: colors.divider },
  tab: {
    flex: 1,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabSelected: { borderBottomColor: colors.text },

  grid: { gap: 2 },
  gridRow: { flexDirection: "row", gap: 2 },
  tile: { flex: 1, backgroundColor: colors.card, overflow: "hidden" },
  tileSpacer: { flex: 1 },
  tileVideo: { flex: 1, alignItems: "center", justifyContent: "center" },
  tileText: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 12, lineHeight: 16, padding: 8 },

  empty: { alignItems: "center", paddingTop: 40, paddingHorizontal: 36, gap: 8 },
  emptyTitle: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 15 },
  emptyText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13, textAlign: "center", lineHeight: 19 },
  emptyButton: {
    marginTop: 8,
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: colors.primary,
  },
  emptyButtonText: { color: colors.onPrimary, fontFamily: fonts.bodyBold, fontSize: 14 },

  accountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 12,
    marginBottom: 6,
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  accountRowUser: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 15 },
  accountRowName: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13 },

  viewerHeader: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  viewerBack: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  viewerUser: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12 },
  viewerTitle: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 16 },
  article: { paddingBottom: 18 },
  articleHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  articleUser: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 14 },
  articleKind: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12 },
  articleMedia: { width: "100%", backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  articleTextOnly: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 18, lineHeight: 26, padding: 24 },
  articleActions: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 14, paddingTop: 10 },
  articleLikes: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 14, paddingHorizontal: 14, paddingTop: 8 },
  articleCaption: { color: colors.text, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, paddingHorizontal: 14, paddingTop: 8 },
  articleWhen: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12, paddingHorizontal: 14, paddingTop: 6 },
});
