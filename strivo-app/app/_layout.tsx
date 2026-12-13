// Estilos do NativeWind (classes className) para o app inteiro.
import "../global.css";
import { AuthProvider, useAuth } from "@/src/contexts/AuthContext";
import { FeedbackProvider } from "@/src/contexts/FeedbackContext";
import { colors } from "@/src/theme/strivo";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { Sora_700Bold, Sora_800ExtraBold } from "@expo-google-fonts/sora";
import { useFonts } from "expo-font";
import { router, Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

SplashScreen.preventAutoHideAsync().catch(() => {});

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const skipAuth = process.env.EXPO_PUBLIC_SKIP_AUTH === "true";

  useEffect(() => {
    if (skipAuth) return;
    if (isLoading) return;

    const inAuthGroup =
      segments[0] === "login" ||
      segments[0] === "register" ||
      segments[0] === "verify-email" ||
      segments[0] === "update-password" ||
      segments[0] === "auth"; // covers auth/callback OAuth flow
    // Acesso temporário para visualizar/testar a tela de transmissão sem login.
    const isLivePreview = segments[0] === "screens" && segments[1] === "live";
    const isPasswordRecovery = segments[0] === "update-password";

    if (!user && !inAuthGroup && !isLivePreview) {
      router.replace("/login");
    } else if (user && inAuthGroup && !isPasswordRecovery) {
      router.replace("/(tabs)/home");
    }
  }, [user, isLoading, segments, skipAuth]);

  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Sora_700Bold,
    Sora_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // Se a fonte falhar, o app segue com a fonte do sistema em vez de travar.
  if (!ready) return null;

  return (
    <AuthProvider>
      <FeedbackProvider>
        <StatusBar style="light" />
        <RouteGuard>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
            }}
          />
        </RouteGuard>
      </FeedbackProvider>
    </AuthProvider>
  );
}
