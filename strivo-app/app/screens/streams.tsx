import { LiveCard } from "@/src/components/strivo/LiveCard";
import { LIVE_CATEGORIES, LiveCategory } from "@/src/constants/liveCategories";
import { useAuth } from "@/src/contexts/AuthContext";
import { useFeedback } from "@/src/contexts/FeedbackContext";
import {
  fetchFollowedCategories,
  fetchLiveStreams,
  formatViewers,
  LiveStream,
  setCategoryFollowed,
} from "@/src/services/lives";
import { colors, displayFont, fonts } from "@/src/theme/strivo";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft, ChevronRight, Radio } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Tela Lives — protótipo: design/prototype/Lives.dc.html
// Três visões: início (em alta, categorias e uma faixa por categoria),
// todas as categorias e o detalhe de uma categoria.

type View_ = { kind: "home" } | { kind: "all" } | { kind: "category"; id: string };

export default function Streams() {
  const { toast } = useFeedback();
  const { user } = useAuth();
  const [view, setView] = useState<View_>({ kind: "home" });
  const [lives, setLives] = useState<LiveStream[]>([]);
  const [loading, setLoading] = useState(true);
  const [followed, setFollowed] = useState<string[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [list, followedIds] = await Promise.all([fetchLiveStreams(), fetchFollowedCategories()]);
        setLives(list);
        setFollowed(followedIds);
      } catch (err) {
        console.log("Erro lives:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // O botão voltar do Android sai das subvisões antes de sair da aba.
  useEffect(() => {
    if (view.kind === "home") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setView({ kind: "home" });
      return true;
    });
    return () => sub.remove();
  }, [view.kind]);

  const byCategory = useMemo(() => {
    const map: Record<string, LiveStream[]> = {};
    for (const l of lives) (map[l.categoryId] ??= []).push(l);
    return map;
  }, [lives]);

  // Categorias ordenadas por quem tem mais gente assistindo agora.
  const categories = useMemo(
    () =>
      LIVE_CATEGORIES.map((c) => ({
        ...c,
        viewers: (byCategory[c.id] ?? []).reduce((sum, l) => sum + l.viewers, 0),
      })).sort((a, b) => b.viewers - a.viewers),
    [byCategory],
  );

  const trending = useMemo(() => [...lives].sort((a, b) => b.viewers - a.viewers).slice(0, 8), [lives]);

  async function toggleFollow(category: LiveCategory) {
    if (!user) {
      toast("Entre na sua conta para seguir categorias");
      return;
    }
    const isFollowing = followed.includes(category.id);
    const before = followed;
    setFollowed(isFollowing ? followed.filter((id) => id !== category.id) : [...followed, category.id]);
    try {
      await setCategoryFollowed(user.id, category.id, !isFollowing);
      toast(isFollowing ? `Você deixou de seguir ${category.name}` : `Você segue ${category.name}`);
    } catch {
      setFollowed(before);
      toast("Não foi possível atualizar. Tente de novo.");
    }
  }

  const title = view.kind === "home" ? "Lives" : view.kind === "all" ? "Principais categorias" : "Categoria";

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={[styles.header, view.kind === "home" && { paddingLeft: 16 }]}>
        {view.kind !== "home" ? (
          <Pressable
            onPress={() => setView({ kind: "home" })}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <ChevronLeft size={28} color={colors.text} strokeWidth={2} />
          </Pressable>
        ) : null}
        <Text style={styles.headerTitle} accessibilityRole="header">
          {title}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.text} style={styles.loading} />
      ) : view.kind === "home" ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <SectionHeader title="Transmissões em Alta" />
          {trending.length > 0 ? (
            <Carousel>
              {trending.map((l) => (
                <LiveCard key={l.id} live={l} width={236} />
              ))}
            </Carousel>
          ) : (
            <View style={styles.noLives}>
              <Radio size={28} color={colors.textDim} strokeWidth={1.6} />
              <Text style={styles.noLivesTitle}>Ninguém ao vivo agora</Text>
              <Text style={styles.noLivesText}>
                Quando alguém começar uma transmissão, ela aparece aqui.
              </Text>
            </View>
          )}

          <SectionHeader
            title="Principais Categorias"
            action={
              <Pressable
                onPress={() => setView({ kind: "all" })}
                style={styles.allButton}
                accessibilityRole="button"
                accessibilityLabel="Ver todas as categorias"
              >
                <ChevronRight size={20} color={colors.text} strokeWidth={2.2} />
              </Pressable>
            }
          />
          <Carousel>
            {categories.slice(0, 6).map((c) => (
              <CategoryCard
                key={c.id}
                category={c}
                viewers={c.viewers}
                width={118}
                height={158}
                onPress={() => setView({ kind: "category", id: c.id })}
              />
            ))}
          </Carousel>

          {categories
            .filter((c) => (byCategory[c.id] ?? []).length > 0)
            .slice(0, 4)
            .map((c) => (
              <View key={c.id}>
                <SectionHeader
                  title={c.name}
                  action={
                    <Pressable
                      onPress={() => setView({ kind: "category", id: c.id })}
                      style={styles.moreButton}
                      accessibilityRole="button"
                    >
                      <Text style={styles.moreText}>Ver mais</Text>
                      <ChevronRight size={16} color={colors.link} strokeWidth={2.4} />
                    </Pressable>
                  }
                />
                <Carousel>
                  {byCategory[c.id].map((l) => (
                    <LiveCard key={l.id} live={l} width={210} />
                  ))}
                </Carousel>
              </View>
            ))}
        </ScrollView>
      ) : view.kind === "all" ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Text style={styles.allIntro}>As categorias com mais gente assistindo agora</Text>
          <View style={styles.allGrid}>
            {categories.map((c) => (
              <View key={c.id} style={styles.allCell}>
                <CategoryCard
                  category={c}
                  viewers={c.viewers}
                  height={178}
                  onPress={() => setView({ kind: "category", id: c.id })}
                />
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <CategoryDetail
          category={LIVE_CATEGORIES.find((c) => c.id === view.id) ?? LIVE_CATEGORIES[0]}
          lives={byCategory[view.id] ?? []}
          following={followed.includes(view.id)}
          onToggleFollow={toggleFollow}
        />
      )}
    </SafeAreaView>
  );
}

function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action}
    </View>
  );
}

function Carousel({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
      {children}
    </ScrollView>
  );
}

function CategoryArt({ category, style }: { category: LiveCategory; style: object }) {
  return (
    <LinearGradient
      colors={category.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.art, style]}
    />
  );
}

function CategoryCard({
  category,
  viewers,
  width,
  height,
  onPress,
}: {
  category: LiveCategory;
  viewers: number;
  width?: number;
  height: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={width ? { width } : undefined}
      accessibilityRole="button"
      accessibilityLabel={`Categoria ${category.name}`}
    >
      <View>
        <CategoryArt category={category} style={{ height }} />
        <Text style={styles.artName} numberOfLines={2}>
          {category.name}
        </Text>
      </View>
      <View style={styles.watching}>
        {viewers > 0 ? (
          <>
            <View style={styles.watchingDot} />
            <Text style={styles.watchingText}>{formatViewers(viewers)} assistindo</Text>
          </>
        ) : (
          <Text style={styles.watchingText}>Ninguém ao vivo</Text>
        )}
      </View>
    </Pressable>
  );
}

function CategoryDetail({
  category,
  lives,
  following,
  onToggleFollow,
}: {
  category: LiveCategory;
  lives: LiveStream[];
  following: boolean;
  onToggleFollow: (c: LiveCategory) => void;
}) {
  const [sub, setSub] = useState<string | null>(null);
  const shown = sub ? lives.filter((l) => l.subcategory === sub) : lives;
  const viewers = lives.reduce((sum, l) => sum + l.viewers, 0);
  const chips: (string | null)[] = [null, ...category.subcategories];

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <View style={styles.catHeader}>
        <CategoryArt category={category} style={styles.catArt} />
        <View style={styles.catInfo}>
          <Text style={styles.catName}>{category.name}</Text>
          <Text style={styles.catStats}>
            {lives.length > 0
              ? `${formatViewers(viewers)} assistindo · ${lives.length} ${lives.length === 1 ? "live" : "lives"}`
              : "Nenhuma live agora"}
          </Text>
          <Pressable
            onPress={() => onToggleFollow(category)}
            style={[styles.followButton, following && { backgroundColor: colors.control }]}
            accessibilityRole="button"
            accessibilityState={{ selected: following }}
          >
            <Text style={[styles.followText, following && { color: colors.text }]}>
              {following ? "Seguindo" : "Seguir categoria"}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {chips.map((c) => {
          const selected = sub === c;
          return (
            <Pressable
              key={c ?? "todas"}
              onPress={() => setSub(c)}
              style={[styles.chip, selected && { backgroundColor: colors.primary }]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.chipText, selected && { color: colors.onPrimary }]}>{c ?? "Tudo"}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {shown.length === 0 ? (
        <Text style={styles.catEmpty}>
          {sub ? "Nenhuma live nessa subcategoria agora." : "Nenhuma live nessa categoria agora."}
        </Text>
      ) : (
        <>
          <Text style={styles.nowTitle}>Ao vivo agora</Text>
          <View style={styles.liveGrid}>
            {shown.map((l, i) =>
              i % 2 === 0 ? (
                <View key={l.id} style={styles.liveRow}>
                  <LiveCard live={l} />
                  {shown[i + 1] ? <LiveCard live={shown[i + 1]} /> : <View style={{ flex: 1 }} />}
                </View>
              ) : null,
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },

  header: { height: 56, flexDirection: "row", alignItems: "center", paddingRight: 6 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { ...displayFont, flex: 1, fontSize: 22, color: colors.text },

  loading: { marginTop: 48 },
  content: { paddingBottom: 24 },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 18,
    paddingBottom: 10,
    paddingHorizontal: 16,
  },
  sectionTitle: { color: colors.text, fontFamily: fonts.display, fontSize: 17 },
  carousel: { gap: 12, paddingHorizontal: 16 },
  allButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  moreButton: { flexDirection: "row", alignItems: "center", gap: 2 },
  moreText: { color: colors.link, fontFamily: fonts.bodyBold, fontSize: 13 },

  noLives: {
    marginHorizontal: 16,
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: colors.card,
    alignItems: "center",
    gap: 6,
  },
  noLivesTitle: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 15, marginTop: 4 },
  noLivesText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13, textAlign: "center", lineHeight: 19 },

  art: { borderRadius: 12 },
  artName: {
    position: "absolute",
    left: 10,
    right: 8,
    bottom: 10,
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: 17,
  },
  watching: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  watchingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.live },
  watchingText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 11 },

  allIntro: {
    color: colors.textMuted,
    fontFamily: fonts.body,
    fontSize: 13,
    paddingTop: 4,
    paddingBottom: 12,
    paddingHorizontal: 16,
  },
  allGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 16, columnGap: 12, paddingHorizontal: 16 },
  allCell: { width: "47.9%" },

  catHeader: { flexDirection: "row", gap: 14, paddingTop: 6, paddingBottom: 12, paddingHorizontal: 16 },
  catArt: { width: 96, height: 128 },
  catInfo: { flex: 1, minWidth: 0, justifyContent: "center", gap: 6 },
  catName: { color: colors.text, fontFamily: fonts.display, fontSize: 22, lineHeight: 25 },
  catStats: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13 },
  followButton: {
    alignSelf: "flex-start",
    height: 36,
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    marginTop: 4,
  },
  followText: { color: colors.onPrimary, fontFamily: fonts.bodyBold, fontSize: 13 },

  chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  chip: {
    height: 36,
    justifyContent: "center",
    paddingHorizontal: 15,
    borderRadius: 18,
    backgroundColor: colors.input,
  },
  chipText: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 13 },
  catEmpty: {
    color: colors.textMuted,
    fontFamily: fonts.body,
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 28,
    paddingHorizontal: 24,
  },
  nowTitle: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    paddingTop: 4,
    paddingBottom: 8,
    paddingHorizontal: 16,
  },
  liveGrid: { gap: 14, paddingHorizontal: 16 },
  liveRow: { flexDirection: "row", gap: 10 },
});
