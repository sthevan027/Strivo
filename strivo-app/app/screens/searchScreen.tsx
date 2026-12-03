import { Avatar } from "@/src/components/strivo/Avatar";
import { useSignedMedia } from "@/src/lib/media";
import { loadRecentSearches, pushRecent, saveRecentSearches } from "@/src/lib/recentSearches";
import { supabase } from "@/src/lib/supabase";
import { colors, fonts, radii } from "@/src/theme/strivo";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Check, ChevronDown, Play, Search, SlidersHorizontal, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Tela Pesquisar — protótipo: design/prototype/Pesquisa.dc.html
// Sem busca ativa: grade "Explorar". Com o campo em foco: filtro, buscas
// recentes e categorias. Com texto: resultados.

interface SearchUser {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  is_following: boolean;
}

interface FeedPost {
  id: number;
  caption: string | null;
  author: { id: string; name: string; avatar: string | null };
  media: { id: number; path: string; kind: "photo" | "video" }[];
}

const FILTERS = ["Tudo", "Lives", "Vídeos", "Contas", "Hashtags", "Sons"] as const;
type Filter = (typeof FILTERS)[number];

// Categorias do protótipo ("Explorar categorias").
const CATEGORIES: { name: string; colors: [string, string] }[] = [
  { name: "Jogos", colors: ["#1f8a4a", "#0b2a1a"] },
  { name: "Música", colors: ["#7B4BD8", "#1a1030"] },
  { name: "Esportes", colors: ["#d94a3b", "#2a0f0c"] },
  { name: "Culinária", colors: ["#d99a2b", "#2a1c08"] },
];

const TILE = 128;
const GAP = 1;

export default function SearchScreen() {
  const router = useRouter();
  const input = useRef<TextInput>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(false);
  const [filter, setFilter] = useState<Filter>("Tudo");
  const [filterOpen, setFilterOpen] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const [results, setResults] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [explore, setExplore] = useState<FeedPost[]>([]);
  const [exploreLoading, setExploreLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setRecents(await loadRecentSearches());
      try {
        const { data } = await supabase.rpc("get_feed", {
          p_limit: 30,
          p_cursor_at: null,
          p_cursor_id: null,
        });
        setExplore(((data ?? []) as FeedPost[]).filter((p) => p.media.length > 0));
      } catch (err) {
        console.log("Erro explorar:", err);
      } finally {
        setExploreLoading(false);
      }
    };
    load();
  }, []);

  const term = q.trim();
  // Só contas têm busca no banco hoje; os outros filtros ainda não têm dados.
  const searchesAccounts = filter === "Tudo" || filter === "Contas";

  useEffect(() => {
    if (term.length < 2 || !searchesAccounts) return;
    let alive = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const { data, error } = await supabase.rpc("search_users", {
          q: term,
          current_user_id: session?.user.id ?? "00000000-0000-0000-0000-000000000000",
        });
        if (error) throw error;
        if (alive) setResults((data ?? []) as SearchUser[]);
      } catch {
        if (alive) setResults([]);
      } finally {
        if (alive) setSearching(false);
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [term, searchesAccounts]);

  const remember = useCallback(
    (value: string) => {
      const next = pushRecent(recents, value);
      setRecents(next);
      saveRecentSearches(next);
    },
    [recents],
  );

  function cancel() {
    setQ("");
    setActive(false);
    setFilterOpen(false);
    Keyboard.dismiss();
  }

  function pick(value: string) {
    setQ(value);
    setActive(true);
    remember(value);
  }

  function removeRecent(index: number) {
    const next = recents.filter((_, i) => i !== index);
    setRecents(next);
    saveRecentSearches(next);
  }

  function clearRecents() {
    setRecents([]);
    saveRecentSearches([]);
  }

  const openProfile = (userId: string) =>
    router.push({ pathname: "/screens/profile/other-user-profile", params: { userId } });

  const shownResults = term.length >= 2 && searchesAccounts ? results : [];
  const urls = useSignedMedia(explore.flatMap((p) => p.media.filter((m) => m.kind === "photo").map((m) => m.path)));

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Pressable style={styles.field} onPress={() => input.current?.focus()}>
          <Search size={18} color={colors.textMuted} strokeWidth={2} />
          <TextInput
            ref={input}
            value={q}
            onChangeText={(t) => {
              setQ(t);
              setActive(true);
            }}
            onFocus={() => setActive(true)}
            onSubmitEditing={() => remember(q)}
            placeholder="Pesquisar no Strivo"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Pesquisar no Strivo"
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            style={styles.input}
          />
          {q.length > 0 ? (
            <Pressable onPress={() => setQ("")} accessibilityRole="button" accessibilityLabel="Limpar" hitSlop={8}>
              <X size={18} color={colors.textMuted} strokeWidth={2} />
            </Pressable>
          ) : null}
        </Pressable>
        {active ? (
          <Pressable onPress={cancel} style={styles.cancel} accessibilityRole="button">
            <Text style={styles.cancelText}>Cancelar</Text>
          </Pressable>
        ) : null}
      </View>

      {!active ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.exploreContent}>
          {exploreLoading ? (
            <ActivityIndicator color={colors.text} style={styles.loading} />
          ) : explore.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                Quando houver publicações com foto ou vídeo, elas aparecem aqui para você explorar.
              </Text>
            </View>
          ) : (
            <ExploreGrid posts={explore} urls={urls} onOpen={(p) => openProfile(p.author.id)} />
          )}
        </ScrollView>
      ) : (
        <View style={styles.overlay}>
          <View style={styles.filterRow}>
            <Pressable
              onPress={() => setFilterOpen((o) => !o)}
              style={[styles.filterChip, filterOpen && { backgroundColor: "#2F3842" }]}
              accessibilityRole="button"
              accessibilityLabel={`Filtrar por: ${filter}`}
            >
              <SlidersHorizontal size={16} color={colors.text} strokeWidth={2} />
              <Text style={styles.filterText}>{filter}</Text>
              <ChevronDown size={16} color={colors.textMuted} strokeWidth={2.4} />
            </Pressable>
          </View>

          {term === "" ? (
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {recents.length > 0 ? (
                <>
                  <View style={styles.recentHeader}>
                    <Text style={styles.recentLabel}>Você buscou</Text>
                    <Pressable onPress={clearRecents} accessibilityRole="button">
                      <Text style={styles.link}>Limpar</Text>
                    </Pressable>
                  </View>
                  <View style={styles.recentList}>
                    {recents.map((r, i) => (
                      <View key={r} style={styles.recentChip}>
                        <Pressable onPress={() => pick(r)} style={styles.recentPick}>
                          <Text style={styles.recentText}>{r}</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => removeRecent(i)}
                          style={styles.recentRemove}
                          accessibilityRole="button"
                          accessibilityLabel={`Remover ${r}`}
                        >
                          <X size={14} color={colors.textMuted} strokeWidth={2.4} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </>
              ) : null}

              <Text style={styles.sectionTitle}>Explorar categorias</Text>
              <View style={styles.categories}>
                {CATEGORIES.map((c) => (
                  <Pressable key={c.name} onPress={() => pick(c.name.toLowerCase())} style={styles.categoryWrap}>
                    <LinearGradient
                      colors={c.colors}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.category}
                    >
                      <Text style={styles.categoryText}>{c.name}</Text>
                    </LinearGradient>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.results}>
              {searching && shownResults.length === 0 ? (
                <ActivityIndicator color={colors.text} style={styles.loading} />
              ) : shownResults.length > 0 ? (
                shownResults.map((u) => (
                  <Pressable
                    key={u.id}
                    style={styles.resultRow}
                    onPress={() => {
                      remember(q);
                      openProfile(u.id);
                    }}
                    accessibilityRole="link"
                  >
                    <Avatar uri={u.avatar} name={u.username ?? u.name} seed={u.id} size={44} />
                    <View style={styles.resultBody}>
                      <Text style={styles.resultTitle} numberOfLines={1}>
                        {u.username ?? u.name}
                      </Text>
                      <Text style={styles.resultSub} numberOfLines={1}>
                        {u.username ? u.name : "Conta"}
                        {u.is_following ? " · Seguindo" : ""}
                      </Text>
                    </View>
                  </Pressable>
                ))
              ) : term.length < 2 && searchesAccounts ? null : (
                <Text style={styles.noResults}>
                  Nenhum resultado para <Text style={styles.noResultsTerm}>{term}</Text>.{"\n"}
                  Tente outro termo ou mude o filtro.
                </Text>
              )}
            </ScrollView>
          )}

          {filterOpen ? (
            <View style={styles.menu}>
              <Text style={styles.menuLabel}>FILTRAR POR</Text>
              {FILTERS.map((f) => (
                <Pressable
                  key={f}
                  onPress={() => {
                    setFilter(f);
                    setFilterOpen(false);
                  }}
                  style={styles.menuItem}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: f === filter }}
                >
                  <Text style={styles.menuText}>{f}</Text>
                  {f === filter ? <Check size={18} color={colors.text} strokeWidth={2.4} /> : null}
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      )}
    </SafeAreaView>
  );
}

/** Grade "Explorar": um bloco grande (2×2) seguido de linhas de 3, com 1px entre as peças. */
function ExploreGrid({
  posts,
  urls,
  onOpen,
}: {
  posts: FeedPost[];
  urls: Record<string, string>;
  onOpen: (p: FeedPost) => void;
}) {
  const [big, side1, side2, ...rest] = posts;
  const rows: FeedPost[][] = [];
  for (let i = 0; i < rest.length; i += 3) rows.push(rest.slice(i, i + 3));

  return (
    <View style={{ gap: GAP }}>
      <View style={styles.gridRow}>
        <Tile post={big} urls={urls} style={{ flex: 2, height: TILE * 2 + GAP }} onOpen={onOpen} />
        <View style={{ flex: 1, gap: GAP }}>
          {side1 ? <Tile post={side1} urls={urls} style={{ height: TILE }} onOpen={onOpen} /> : null}
          {side2 ? <Tile post={side2} urls={urls} style={{ height: TILE }} onOpen={onOpen} /> : null}
        </View>
      </View>
      {rows.map((row, i) => (
        <View key={i} style={styles.gridRow}>
          {[0, 1, 2].map((k) =>
            row[k] ? (
              <Tile key={row[k].id} post={row[k]} urls={urls} style={{ flex: 1, height: TILE }} onOpen={onOpen} />
            ) : (
              <View key={k} style={{ flex: 1 }} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function Tile({
  post,
  urls,
  style,
  onOpen,
}: {
  post: FeedPost;
  urls: Record<string, string>;
  style: object;
  onOpen: (p: FeedPost) => void;
}) {
  const media = post.media[0];
  const isVideo = media.kind === "video";
  return (
    <Pressable
      onPress={() => onOpen(post)}
      style={[styles.tile, style]}
      accessibilityRole="button"
      accessibilityLabel={post.caption ?? `Publicação de ${post.author.name}`}
    >
      {!isVideo && urls[media.path] ? (
        <Image source={{ uri: urls[media.path] }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : null}
      {isVideo ? (
        <View style={styles.tileIcon}>
          <Play size={16} color={colors.text} fill={colors.text} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },

  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 16,
    paddingRight: 12,
    zIndex: 12,
  },
  field: {
    flex: 1,
    minWidth: 0,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 14,
    paddingVertical: 0,
    // Na web, tira o contorno de foco do navegador (o campo já tem borda própria).
    outlineWidth: 0,
  },
  cancel: { height: 40, justifyContent: "center", paddingHorizontal: 4 },
  cancelText: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 14 },

  exploreContent: { paddingTop: 16, paddingBottom: 24 },
  gridRow: { flexDirection: "row", gap: GAP },
  tile: { backgroundColor: colors.card, overflow: "hidden" },
  tileIcon: { position: "absolute", right: 8, top: 8 },

  loading: { marginTop: 40 },
  empty: { paddingHorizontal: 36, paddingTop: 48 },
  emptyText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, textAlign: "center" },

  overlay: { flex: 1 },
  filterRow: { flexDirection: "row", paddingTop: 6, paddingBottom: 8, paddingHorizontal: 16 },
  filterChip: {
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.input,
  },
  filterText: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 13 },

  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  recentLabel: {
    color: colors.textMuted,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  link: { color: colors.link, fontFamily: fonts.bodySemibold, fontSize: 13 },
  recentList: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  recentChip: {
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  recentPick: { height: 36, justifyContent: "center", paddingLeft: 14, paddingRight: 6 },
  recentText: { color: colors.text, fontFamily: fonts.body, fontSize: 14 },
  recentRemove: { width: 30, height: 36, alignItems: "center", justifyContent: "center" },

  sectionTitle: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    paddingTop: 22,
    paddingBottom: 10,
    paddingHorizontal: 16,
  },
  categories: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 16, paddingBottom: 24 },
  categoryWrap: { width: "48.5%" },
  category: { height: 64, borderRadius: radii.lg, justifyContent: "center", paddingHorizontal: 14 },
  categoryText: { color: "#FFFFFF", fontFamily: fonts.display, fontSize: 15 },

  results: { paddingVertical: 6 },
  resultRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  resultBody: { flex: 1, minWidth: 0 },
  resultTitle: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 14 },
  resultSub: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12, marginTop: 1 },
  noResults: {
    color: colors.textMuted,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  noResultsTerm: { color: colors.text, fontFamily: fonts.bodyBold },

  menu: {
    position: "absolute",
    top: 54,
    left: 16,
    width: 210,
    zIndex: 30,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 6,
    shadowColor: "#000",
    shadowOpacity: 0.55,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  menuLabel: {
    color: colors.textMuted,
    fontFamily: fonts.bodySemibold,
    fontSize: 11,
    letterSpacing: 0.4,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 6,
  },
  menuItem: {
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  menuText: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 14 },
});
