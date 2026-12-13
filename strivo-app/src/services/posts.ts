import { supabase } from "../lib/supabase";

// Curtidas e comentários de posts (supabase/002_social.sql, seções 7 e 8).

export type PostStats = { likeCount: number; commentCount: number; likedByMe: boolean };

export type Comment = {
  id: number;
  parentId: number | null;
  body: string;
  createdAt: string;
  editedAt: string | null;
  author: { id: string; name: string; avatar: string | null };
};

/** Curtidas, comentários e "eu curti" de vários posts de uma vez. */
export async function fetchPostStats(postIds: number[]): Promise<Record<number, PostStats>> {
  if (postIds.length === 0) return {};
  const { data, error } = await supabase.rpc("get_post_stats", { p_post_ids: postIds });
  if (error) {
    console.log("Erro get_post_stats:", error.message);
    return {};
  }
  const map: Record<number, PostStats> = {};
  for (const row of data ?? []) {
    map[row.post_id] = {
      likeCount: Number(row.like_count),
      commentCount: Number(row.comment_count),
      likedByMe: !!row.liked_by_me,
    };
  }
  return map;
}

export async function setLiked(postId: number, userId: string, liked: boolean) {
  const { error } = liked
    ? await supabase.from("post_likes").insert({ post_id: postId, user_id: userId })
    : await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId);
  // Curtir duas vezes (chave duplicada) não é erro para quem usa o app.
  if (error && error.code !== "23505") throw error;
}

export async function fetchComments(postId: number): Promise<Comment[]> {
  const { data, error } = await supabase.rpc("get_comments", { p_post_id: postId });
  if (error) throw error;
  return (data ?? []).map((c: any) => ({
    id: c.id,
    parentId: c.parent_id,
    body: c.body,
    createdAt: c.created_at,
    editedAt: c.edited_at,
    author: c.author,
  }));
}

export async function addComment(postId: number, userId: string, body: string, parentId?: number | null) {
  const { error } = await supabase
    .from("post_comments")
    .insert({ post_id: postId, author_id: userId, body: body.trim(), parent_id: parentId ?? null });
  if (error) throw error;
}

export async function deleteComment(commentId: number) {
  const { error } = await supabase.from("post_comments").delete().eq("id", commentId);
  if (error) throw error;
}

/** "agora", "5 min", "3 h", "2 d" ou a data. */
export function shortAgo(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} d`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
