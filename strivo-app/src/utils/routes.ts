import type { Href } from "expo-router";

/** Perfil próprio é a aba "profile"; o de terceiros é uma tela empilhada. */
export function profileHref(userId: string, myId: string | undefined): Href {
  if (userId === myId) return "/profile";
  return { pathname: "/screens/profile/other-user-profile", params: { userId } };
}

export function communityHref(userId: string, tab: "followers" | "following"): Href {
  return { pathname: "/screens/profile/followers", params: { userId, tab } };
}
