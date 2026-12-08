import { ProfileView } from "@/src/components/profile/profile-view";
import { useAuth } from "@/src/contexts/AuthContext";

export default function MyProfileTab() {
  const { user } = useAuth();
  // O RouteGuard garante sessão; sem usuário não há o que mostrar ainda.
  if (!user) return null;
  return <ProfileView userId={user.id} mode="own" />;
}
