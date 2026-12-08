import "../global.css";
import { ToastProvider } from "@/src/components/ui/toast";
import { AuthProvider, useAuth } from "@/src/contexts/AuthContext";
import { colors } from "@/src/theme/tokens";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { Sora_700Bold, Sora_800ExtraBold } from "@expo-google-fonts/sora";
import { useFonts } from "expo-font";
import { router, SplashScreen, Stack, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Só para visitantes: quem já está logado é mandado para o início. */
const GUEST_ONLY = new Set(["login"]);
/**
 * Acessíveis sem login. `register` e `recover` ficam fora de GUEST_ONLY
 * porque abrem sessão no meio do fluxo (cadastro → interesses; código de
 * recuperação → nova senha) e a própria tela decide para onde seguir.
 */
const PUBLIC = new Set([...GUEST_ONLY, "register", "recover", "verify-email", "auth"]);

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;
    const first = (segments[0] ?? "") as string;

    if (!user && !PUBLIC.has(first)) {
      router.replace("/login");
    } else if (user && GUEST_ONLY.has(first)) {
      router.replace("/home");
    }
  }, [user, isLoading, segments]);

  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Sora_700Bold,
    Sora_800ExtraBold,
  });

  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <AuthProvider>
      <ToastProvider>
        <StatusBar style="light" />
        <RouteGuard>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.canvas },
            }}
          />
        </RouteGuard>
      </ToastProvider>
    </AuthProvider>
  );
}
