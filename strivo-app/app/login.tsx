import { TermsSheet } from "@/src/components/terms-sheet";
import { Button } from "@/src/components/ui/button";
import { LogoWordmark } from "@/src/components/ui/logo";
import { AppText } from "@/src/components/ui/text";
import { TextField } from "@/src/components/ui/text-field";
import { useAuth } from "@/src/contexts/AuthContext";
import { colors } from "@/src/theme/tokens";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Lock, Mail } from "lucide-react-native";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [termsOpen, setTermsOpen] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  const canSubmit = email.trim().length > 0 && password.length > 0;

  async function handleLogin() {
    if (!canSubmit || loading) return;
    setErrorMsg("");
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/home");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="h-14 flex-row items-center pl-6 pr-5 pt-2">
            <LogoWordmark />
          </View>

          <View className="flex-1 px-6">
            <HeroCards />

            <AppText
              display
              accessibilityRole="header"
              className="mt-[22px] text-[27px] leading-[31px] tracking-[-0.5px]"
            >
              {"Sua comunidade\nestá ao vivo."}
            </AppText>
            <AppText className="mt-2 text-[14px] leading-[20px] text-fg-muted">
              Entre para assistir lives, postar vídeos e conversar com quem
              você segue.
            </AppText>

            <View className="mt-[22px] gap-2.5">
              <TextField
                icon={Mail}
                placeholder="E-mail"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                submitBehavior="submit"
              />
              <TextField
                ref={passwordRef}
                icon={Lock}
                placeholder="Senha"
                password
                value={password}
                onChangeText={setPassword}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={handleLogin}
              />
            </View>

            <View className="mt-2 flex-row justify-end">
              <Pressable
                onPress={() => router.push("/recover")}
                accessibilityRole="link"
                className="min-h-9 justify-center"
              >
                <AppText weight="semibold" className="text-[13px] text-fg-muted">
                  Esqueceu a senha?
                </AppText>
              </Pressable>
            </View>

            {errorMsg !== "" && (
              <AppText
                accessibilityLiveRegion="polite"
                weight="semibold"
                className="mt-1 text-[13px] text-danger"
              >
                {errorMsg}
              </AppText>
            )}

            <Button
              title="Entrar"
              arrow
              onPress={handleLogin}
              disabled={!canSubmit}
              loading={loading}
              className="mt-3"
            />

            <View className="min-h-6 flex-1" />

            <View className="flex-row items-center justify-center gap-1.5 pb-1.5">
              <AppText className="text-[14px] text-fg-muted">Novo por aqui?</AppText>
              <Pressable
                onPress={() => router.push("/register")}
                accessibilityRole="link"
                hitSlop={10}
              >
                <AppText weight="bold" className="text-[14px]">
                  Criar conta
                </AppText>
              </Pressable>
            </View>

            <Pressable
              onPress={() => setTermsOpen(true)}
              accessibilityRole="button"
              className="pb-4 pt-1"
            >
              <AppText className="text-center text-[11px] leading-[15px] text-fg-subtle">
                Ao continuar, você concorda com os Termos e a Política de
                Privacidade
              </AppText>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <TermsSheet visible={termsOpen} onClose={() => setTermsOpen(false)} />
    </SafeAreaView>
  );
}

/** Três cartões de live/perfil sobrepostos, decorativos. */
const CARDS = [
  { left: 10, top: 14, rotate: "-9deg", z: 1, from: "#3a5a9a", to: "#0f1424", name: "marina.dev", live: false },
  { left: 196, top: 14, rotate: "9deg", z: 1, from: "#7a3a8a", to: "#160f20", name: "bia.fit", live: true },
  { left: 112, top: 0, rotate: "0deg", z: 2, from: "#d9653b", to: "#2a1410", name: "nath.games", live: true },
] as const;

function HeroCards() {
  return (
    <View
      className="mt-1.5 h-44 w-[324px] self-center"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {CARDS.map((c) => (
        <LinearGradient
          key={c.name}
          colors={[c.from, c.to]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={{
            position: "absolute",
            left: c.left,
            top: c.top,
            width: 118,
            height: 158,
            borderRadius: 18,
            zIndex: c.z,
            transform: [{ rotate: c.rotate }],
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
            shadowColor: "#000",
            shadowOpacity: 0.45,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 10 },
            elevation: c.z * 6,
          }}
        >
          {c.live && (
            <View
              className="absolute left-2.5 top-2.5 rounded-[5px] px-1.5 py-[3px]"
              style={{ backgroundColor: colors.live }}
            >
              <AppText weight="bold" className="text-[11px] tracking-[0.4px] text-white">
                AO VIVO
              </AppText>
            </View>
          )}
          <AppText weight="bold" className="absolute bottom-2.5 left-2.5 text-[12px]">
            {c.name}
          </AppText>
        </LinearGradient>
      ))}
    </View>
  );
}
