import { supabase } from "../lib/supabase";
import type { PublicProfile } from "../types/profile";

/** Regras de username: 3–30 caracteres, letras minúsculas, números, "." e "_". */
export const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;

/** Normaliza o que o usuário digita: sem espaços, minúsculo, só caracteres aceitos. */
export function normalizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s/g, "")
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 30);
}

/**
 * Consulta a view pública (legível por anon) — `user_profile` tem RLS
 * restrito ao dono. Lança erro se a consulta falhar, para a tela poder
 * diferenciar "em uso" de "não deu para verificar".
 */
export async function isUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_profile_public")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (error) throw error;
  return !data;
}

export const INTEREST_OPTIONS = [
  "Jogos",
  "Música",
  "Esportes",
  "Culinária",
  "Só conversando",
  "Tecnologia",
  "Arte e criatividade",
  "Ciência",
  "Podcasts",
  "Educação",
  "IRL",
  "Entretenimento",
  "Humor",
  "Cinema e séries",
] as const;

/**
 * Guarda os interesses no user_metadata do Supabase Auth (não há coluna
 * no schema ainda). Quando o feed passar a usá-los, migrar para tabela.
 */
export async function saveInterests(interests: string[]): Promise<void> {
  const { error } = await supabase.auth.updateUser({ data: { interests } });
  if (error) throw error;
}

// ── Leitura de perfis ─────────────────────────────────────────────────────

const PUBLIC_COLUMNS = "id, name, username, bio, avatar, created_at";

/** Perfil de qualquer usuário pela view pública (sem colunas sensíveis). */
export async function getPublicProfile(userId: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase
    .from("user_profile_public")
    .select(PUBLIC_COLUMNS)
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Vários perfis de uma vez, indexados por id. */
export async function getPublicProfiles(ids: string[]): Promise<Map<string, PublicProfile>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const { data, error } = await supabase
    .from("user_profile_public")
    .select(PUBLIC_COLUMNS)
    .in("id", unique);
  if (error) throw error;
  return new Map((data ?? []).map((p) => [p.id, p]));
}

export interface ProfileCounts {
  posts: number;
  followers: number;
  following: number;
}

export async function getProfileCounts(userId: string): Promise<ProfileCounts> {
  const count = (query: PromiseLike<{ count: number | null; error: unknown }>) =>
    Promise.resolve(query).then(({ count, error }) => {
      if (error) throw error;
      return count ?? 0;
    });

  const [posts, followers, following] = await Promise.all([
    count(supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", userId)),
    count(supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", userId)),
    count(supabase.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", userId)),
  ]);
  return { posts, followers, following };
}

/** Ids de quem `userId` segue — usado para marcar "Seguindo" em listas. */
export async function getFollowingIds(userId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", userId);
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.following_id as string));
}

export type CommunityTab = "followers" | "following";

/** Seguidores ou seguidos de um usuário, mais recentes primeiro. */
export async function listCommunity(
  userId: string,
  tab: CommunityTab,
  limit = 200,
): Promise<PublicProfile[]> {
  const followers = tab === "followers";
  const { data, error } = await supabase
    .from("follows")
    .select("follower_id, following_id")
    .eq(followers ? "following_id" : "follower_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  const ids = (data ?? []).map((r) => (followers ? r.follower_id : r.following_id) as string);
  const profiles = await getPublicProfiles(ids);
  return ids.map((id) => profiles.get(id)).filter((p): p is PublicProfile => !!p);
}

// ── Publicações do perfil ─────────────────────────────────────────────────

export interface ProfilePost {
  id: number;
  caption: string | null;
  created_at: string;
  /** Primeira mídia da publicação (capa da grade). */
  cover: { path: string; kind: "photo" | "video" } | null;
  mediaCount: number;
}

interface PostRow {
  id: number;
  caption: string | null;
  created_at: string;
  post_media: { order: number; media: { path: string; kind: "photo" | "video" } | null }[];
}

export async function getUserPosts(userId: string, limit = 60): Promise<ProfilePost[]> {
  const { data, error } = await supabase
    .from("posts")
    .select("id, caption, created_at, post_media(order, media(path, kind))")
    .eq("author_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  return ((data ?? []) as unknown as PostRow[]).map((row) => {
    const media = [...(row.post_media ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((pm) => pm.media)
      .filter((m): m is NonNullable<typeof m> => !!m);
    return {
      id: row.id,
      caption: row.caption,
      created_at: row.created_at,
      cover: media[0] ?? null,
      mediaCount: media.length,
    };
  });
}

// ── Edição do próprio perfil ──────────────────────────────────────────────

export const BIO_MAX = 150;

export interface ProfileUpdate {
  name: string;
  username: string;
  bio: string;
}

export async function updateOwnProfile(userId: string, update: ProfileUpdate): Promise<void> {
  const { error } = await supabase
    .from("user_profile")
    .update({
      name: update.name.trim(),
      username: update.username,
      bio: update.bio.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  if (error) throw error;
}
