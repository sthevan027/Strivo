import { Avatar } from "@/src/components/ui/avatar";
import { Button } from "@/src/components/ui/button";
import { AppText } from "@/src/components/ui/text";
import { useToast } from "@/src/components/ui/toast";
import { useAuth } from "@/src/contexts/AuthContext";
import { setFollowing } from "@/src/services/follow";
import {
  getFollowingIds,
  getProfileCounts,
  listCommunity,
  type CommunityTab,
} from "@/src/services/profile";
import { colors, fonts } from "@/src/theme/tokens";
import type { PublicProfile } from "@/src/types/profile";
import { profileHref } from "@/src/utils/routes";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, Search, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const TABS: { key: CommunityTab; label: string }[] = [
  { key: "followers", label: "Seguidores" },
  { key: "following", label: "Seguindo" },
];

export default function CommunityScreen() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const myId = user?.id;
  const params = useLocalSearchParams<{ userId?: string; tab?: string }>();
  const userId = params.userId ?? myId ?? "";

  const [tab, setTab] = useState<CommunityTab>(params.tab === "following" ? "following" : "followers");
  const [lists, setLists] = useState<Partial<Record<CommunityTab, PublicProfile[]>>>({});
  const [totals, setTotals] = useState<Record<CommunityTab, number> | null>(null);
  const [myFollowing, setMyFollowing] = useState<Set<string>>(new Set());
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");

  const loadTab = useCallback(
    async (t: CommunityTab) => {
      setError(false);
      try {
        const people = await listCommunity(userId, t);
        setLists((prev) => ({ ...prev, [t]: people }));
      } catch (err) {
        console.warn("Erro ao carregar comunidade:", err);
        setError(true);
      }
    },
    [userId],
  );

  useEffect(() => {
    if (!userId) return;
    getProfileCounts(userId)
      .then((c) => setTotals({ followers: c.followers, following: c.following }))
      .catch(() => {});
    if (myId) getFollowingIds(myId).then(setMyFollowing).catch(() => {});
  }, [userId, myId]);

  useEffect(() => {
    if (userId && !lists[tab]) loadTab(tab);
  }, [tab, userId, lists, loadTab]);

  const people = lists[tab];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!people || !q) return people;
    return people.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.username ?? "").toLowerCase().includes(q),
    );
  }, [people, query]);

  const toggleFollow = async (target: string) => {
    if (!myId) return;
    const follow = !myFollowing.has(target);
    const apply = (on: boolean) =>
      setMyFollowing((prev) => {
        const next = new Set(prev);
        if (on) next.add(target);
        else next.delete(target);
        return next;
      });
    apply(follow);
    try {
      await setFollowing(myId, target, follow);
    } catch {
      apply(!follow);
      toast(follow ? "Não foi possível seguir" : "Não foi possível deixar de seguir");
    }
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      {/* Cabeçalho */}
      <View className="h-14 flex-row items-center px-1">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/profile"))}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          className="h-11 w-11 items-center justify-center"
        >
          <ChevronLeft size={26} color={colors.fg.DEFAULT} />
        </Pressable>
        <AppText weight="bold" accessibilityRole="header" className="flex-1 text-center text-[16px]">
          Comunidade
        </AppText>
        <View className="w-11" />
      </View>

      {/* Abas */}
      <View className="flex-row border-b border-line" accessibilityRole="tablist">
        {TABS.map(({ key, label }) => {
          const active = key === tab;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              className="h-12 flex-1 flex-row items-center justify-center gap-1.5"
              style={{ borderBottomWidth: 2, borderBottomColor: active ? colors.fg.DEFAULT : "transparent" }}
            >
              <AppText weight="bold" className="text-[14px]" style={{ color: active ? colors.fg.DEFAULT : colors.fg.muted }}>
                {label}
              </AppText>
              {totals && (
                <AppText className="text-[14px] text-fg-muted">{totals[key]}</AppText>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Busca */}
      <View className="mx-4 my-3 h-11 flex-row items-center gap-2 rounded-full bg-surface px-4">
        <Search size={18} color={colors.fg.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Pesquisar"
          placeholderTextColor={colors.fg.subtle}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Pesquisar na comunidade"
          className="flex-1 text-[15px] text-fg"
          style={{ fontFamily: fonts.regular }}
        />
        {query !== "" && (
          <Pressable onPress={() => setQuery("")} accessibilityLabel="Limpar busca" hitSlop={8}>
            <X size={16} color={colors.fg.muted} />
          </Pressable>
        )}
      </View>

      {error ? (
        <View className="items-center gap-4 px-10 pt-12">
          <AppText className="text-center text-[14px] text-fg-muted">
            Não foi possível carregar a lista.
          </AppText>
          <Button title="Tentar de novo" height={44} pill className="self-stretch" onPress={() => loadTab(tab)} />
        </View>
      ) : !filtered ? (
        <ActivityIndicator color={colors.fg.muted} className="pt-12" />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 8 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <PersonRow
              person={item}
              isMe={item.id === myId}
              isFollowing={myFollowing.has(item.id)}
              onOpen={() => router.push(profileHref(item.id, myId))}
              onToggleFollow={() => toggleFollow(item.id)}
            />
          )}
          ListEmptyComponent={
            <AppText className="pt-12 text-center text-[14px] text-fg-muted">
              {query
                ? "Ninguém encontrado."
                : tab === "followers"
                  ? "Ainda sem seguidores."
                  : "Ainda não segue ninguém."}
            </AppText>
          }
        />
      )}
    </SafeAreaView>
  );
}

function PersonRow({
  person,
  isMe,
  isFollowing,
  onOpen,
  onToggleFollow,
}: {
  person: PublicProfile;
  isMe: boolean;
  isFollowing: boolean;
  onOpen: () => void;
  onToggleFollow: () => void;
}) {
  const handle = person.username ?? person.name;
  return (
    <View className="flex-row items-center gap-3 rounded-2xl bg-surface p-3">
      <Pressable
        onPress={onOpen}
        accessibilityRole="link"
        accessibilityLabel={`Perfil de ${handle}`}
        className="flex-1 flex-row items-center gap-3"
      >
        <Avatar id={person.id} label={handle} uri={person.avatar} size={48} />
        <View className="flex-1">
          <AppText weight="bold" className="text-[15px]" numberOfLines={1}>
            {person.name}
          </AppText>
          {!!person.username && (
            <AppText className="text-[13px] text-fg-muted" numberOfLines={1}>
              @{person.username}
            </AppText>
          )}
        </View>
      </Pressable>
      {!isMe && (
        <Pressable
          onPress={onToggleFollow}
          accessibilityRole="button"
          accessibilityLabel={isFollowing ? `Deixar de seguir ${handle}` : `Seguir ${handle}`}
          className="h-9 items-center justify-center rounded-full px-4 active:opacity-80"
          style={
            isFollowing
              ? { borderWidth: 1, borderColor: colors.line.strong }
              : { backgroundColor: colors.fg.DEFAULT }
          }
        >
          <AppText
            weight="bold"
            className="text-[13px]"
            style={{ color: isFollowing ? colors.fg.DEFAULT : colors.canvas }}
          >
            {isFollowing ? "Seguindo" : "Seguir"}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
