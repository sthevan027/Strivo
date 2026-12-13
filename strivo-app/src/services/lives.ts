import { signMediaPaths } from "../lib/media";
import { supabase } from "../lib/supabase";

// Lives (supabase/002_social.sql, seção 11). O banco guarda os metadados da
// transmissão; o vídeo ao vivo em si depende do serviço de streaming, que
// ainda vai ser escolhido.

export type LiveStream = {
  id: string;
  title: string;
  streamer: { id: string; name: string; avatar: string | null };
  categoryId: string;
  subcategory: string;
  tags: string[];
  viewers: number;
  thumbnailUrl: string | null;
};

export async function fetchLiveStreams(): Promise<LiveStream[]> {
  const { data, error } = await supabase.rpc("get_live_streams");
  if (error) {
    console.log("Erro get_live_streams:", error.message);
    return [];
  }
  const rows = (data ?? []) as any[];
  const urls = await signMediaPaths(rows.map((r) => r.thumbnail_path).filter(Boolean));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    streamer: r.streamer,
    categoryId: r.category_id,
    subcategory: r.subcategory ?? "",
    tags: r.tags ?? [],
    viewers: r.viewer_count,
    thumbnailUrl: r.thumbnail_path ? urls[r.thumbnail_path] ?? null : null,
  }));
}

export async function fetchFollowedCategories(): Promise<string[]> {
  const { data, error } = await supabase.from("category_follows").select("category_id");
  if (error) {
    console.log("Erro category_follows:", error.message);
    return [];
  }
  return (data ?? []).map((r) => r.category_id);
}

export async function setCategoryFollowed(userId: string, categoryId: string, follow: boolean) {
  const { error } = follow
    ? await supabase.from("category_follows").insert({ user_id: userId, category_id: categoryId })
    : await supabase.from("category_follows").delete().eq("user_id", userId).eq("category_id", categoryId);
  if (error && error.code !== "23505") throw error;
}

/** 12400 → "12,4 mil", como no protótipo. */
export function formatViewers(n: number) {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return `${(k >= 100 ? Math.round(k) : Math.round(k * 10) / 10).toString().replace(".", ",")} mil`;
}
