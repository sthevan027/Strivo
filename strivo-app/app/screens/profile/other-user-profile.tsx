import { ProfileView } from "@/src/components/profile/profile-view";
import { useAuth } from "@/src/contexts/AuthContext";
import { Redirect, useLocalSearchParams } from "expo-router";

export default function OtherUserProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const { user } = useAuth();

  if (!userId) return <Redirect href="/home" />;
  // Abrir o próprio perfil por aqui leva para a aba, que tem as ações de dono.
  if (userId === user?.id) return <Redirect href="/profile" />;

  return <ProfileView userId={userId} mode="other" />;
}
