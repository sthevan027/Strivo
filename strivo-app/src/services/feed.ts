import { supabase } from "../lib/supabase";
import { getPublicProfiles } from "./profile";

export interface FeedMedia {
  id: number;
  path: string;
  kind: "photo" | "video";
  mime_type: string;
}

export interface FeedPost {
  id: number;
  author_id: string;
  caption: string | null;
  created_at: string;
  author: { id: string; name: string; username: string | null; avatar: string | null };
  media: FeedMedia[];
}

export interface FeedCursor {
  created_at: string;
  id: number;
}

interface FeedRow extends Omit<FeedPost, "author"> {
  author: { id: string; name: string; avatar: string | null };
}

/**
 * Uma página do feed (RPC get_feed, paginação por cursor). A RPC não devolve
 * o @ do autor, então ele é completado pela view pública numa só consulta.
 */
export async function getFeedPage(
  limit: number,
  cursor: FeedCursor | null,
): Promise<{ posts: FeedPost[]; next: FeedCursor | null }> {
  const { data, error } = await supabase.rpc("get_feed", {
    p_limit: limit,
    p_cursor_at: cursor?.created_at ?? null,
    p_cursor_id: cursor?.id ?? null,
  });
  if (error) throw error;

  const rows = (data ?? []) as FeedRow[];
  const page = rows.slice(0, limit);
  const profiles = await getPublicProfiles(page.map((r) => r.author_id)).catch(
    () => new Map(),
  );

  const posts: FeedPost[] = page.map((row) => ({
    ...row,
    author: { ...row.author, username: profiles.get(row.author_id)?.username ?? null },
  }));

  const last = posts[posts.length - 1];
  return {
    posts,
    next: rows.length > limit && last ? { created_at: last.created_at, id: last.id } : null,
  };
}

export async function deletePost(postId: number): Promise<void> {
  const { error } = await supabase.from("posts").delete().eq("id", postId);
  if (error) throw error;
}
