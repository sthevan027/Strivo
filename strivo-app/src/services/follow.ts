import { supabase } from "../lib/supabase";

export async function followUser(myId: string, userId: string) {
  return supabase.from("follows").insert({
    follower_id: myId,
    following_id: userId,
  });
}

export async function unfollowUser(myId: string, userId: string) {
  return supabase
    .from("follows")
    .delete()
    .eq("follower_id", myId)
    .eq("following_id", userId);
}

export async function checkIfFollowing(myId: string, userId: string) {
  const { data } = await supabase
    .from("follows")
    .select("follower_id")
    .eq("follower_id", myId)
    .eq("following_id", userId)
    .maybeSingle();
  return !!data;
}

/** Segue ou deixa de seguir; lança erro para a tela poder desfazer a UI otimista. */
export async function setFollowing(myId: string, userId: string, follow: boolean): Promise<void> {
  const { error } = follow ? await followUser(myId, userId) : await unfollowUser(myId, userId);
  // 23505 = já seguia (unique violation): o estado final é o desejado.
  if (error && error.code !== "23505") throw error;
}
