import { TermsSheet } from "@/src/components/terms-sheet";
import { Button } from "@/src/components/ui/button";
import { StepHeader } from "@/src/components/ui/step-header";
import { AppText } from "@/src/components/ui/text";
import { TextField } from "@/src/components/ui/text-field";
import { useAuth } from "@/src/contexts/AuthContext";
import {
  isUsernameAvailable,
  normalizeUsername,
  USERNAME_PATTERN,
} from "@/src/services/profile";
import { colors } from "@/src/theme/tokens";
import { router } from "expo-router";
import { Check, Lock, Mail, User } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type UsernameStatus = "idle" | "checking" | "available" | "taken" | "error";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

/** Mesma pontuação do design: 0–4. */
function passwordScore(pw: string): number {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 8) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[A-Z]/.test(pw) || /[^a-zA-Z0-9]/.test(pw)) score++;
  return score;
}

const SCORE_COLORS = [colors.danger, colors.danger, colors.warning, colors.success, colors.success];
const SCORE_LABELS = ["Senha fraca.", "Senha fraca.", "Senha razoável.", "Senha forte.", "Senha forte."];

export default function RegisterScreen() {
  const { register } = useAuth();
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState<UsernameStatus>("idle");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  // Verifica disponibilidade com debounce; ignora respostas atrasadas.
  useEffect(() => {
    if (!USERNAME_PATTERN.test(username)) {
      setStatus("idle");
      return;
    }
    setStatus("checking");
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const free = await isUsernameAvailable(username);
        if (!cancelled) setStatus(free ? "available" : "taken");
      } catch {
        if (!cancelled) setStatus("error");
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [username]);

  const score = passwordScore(password);
  const emailOk = EMAIL_PATTERN.test(email.trim());
  // "error" (falha de rede na checagem) não bloqueia: o banco ainda garante unicidade.
  const usernameOk = status === "available" || status === "error";
  const canSubmit = usernameOk && emailOk && password.length >= MIN_PASSWORD && accepted;

  const usernameHint = (() => {
    if (username.length < 3) return { text: "Use 3 ou mais caracteres.", color: colors.fg.muted };
    switch (status) {
      case "checking":
        return { text: "Verificando…", color: colors.fg.muted };
      case "available":
        return { text: `@${username} está disponível`, color: colors.success };
      case "taken":
        return { text: `@${username} já está em uso.`, color: colors.danger };
      case "error":
        return { text: "Não foi possível verificar agora.", color: colors.fg.muted };
      default:
        return { text: "Use letras minúsculas, números, \".\" ou \"_\".", color: colors.fg.muted };
    }
  })();

  async function handleSubmit() {
    if (!canSubmit || loading) return;
    setErrorMsg("");
    setLoading(true);
    try {
      const { needsConfirmation } = await register({
        name: username,
        username,
        email: email.trim(),
        password,
      });
      router.replace(needsConfirmation ? "/verify-email" : "/interests");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao criar conta.");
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
        <StepHeader
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/login"))}
          step={{ current: 1, total: 2 }}
          right={
            <AppText className="pr-3.5 text-[13px] text-fg-muted">Passo 1 de 2</AppText>
          }
        />

        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <AppText
            display
            accessibilityRole="header"
            className="text-[28px] leading-[32px] tracking-[-0.5px]"
          >
            {"Vamos criar\nsua conta"}
          </AppText>
          <AppText className="mt-2 text-[14px] leading-[20px] text-fg-muted">
            Leva menos de um minuto. Você pode mudar o usuário depois.
          </AppText>

          <View className="mt-6 gap-2.5">
            <TextField
              icon={User}
              placeholder="seunome"
              accessibilityLabel="Nome de usuário"
              value={username}
              onChangeText={(v) => setUsername(normalizeUsername(v))}
              autoCapitalize="none"
              autoComplete="username-new"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              submitBehavior="submit"
              right={<UsernameBadge status={status} />}
            />
            <AppText
              accessibilityLiveRegion="polite"
              className="-mt-0.5 mb-1 ml-1 text-[12px]"
              style={{ color: usernameHint.color }}
            >
              {usernameHint.text}
            </AppText>

            <TextField
              ref={emailRef}
              icon={Mail}
              placeholder="voce@email.com"
              accessibilityLabel="E-mail"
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
              placeholder="Crie uma senha"
              accessibilityLabel="Senha"
              password
              value={password}
              onChangeText={setPassword}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
            />

            <View className="mt-0.5 flex-row gap-1.5" importantForAccessibility="no">
              {[0, 1, 2, 3].map((i) => (
                <View
                  key={i}
                  className="h-1 flex-1 rounded-sm"
                  style={{
                    backgroundColor: i < score ? SCORE_COLORS[score] : colors.surface.muted,
                  }}
                />
              ))}
            </View>
            <AppText className="ml-0.5 text-[12px] text-fg-muted">
              {password.length === 0
                ? `Use ${MIN_PASSWORD} ou mais caracteres, com números e letras.`
                : password.length < MIN_PASSWORD
                  ? `Senha muito curta. Use ${MIN_PASSWORD} ou mais caracteres.`
                  : SCORE_LABELS[score]}
            </AppText>
          </View>

          <View className="mt-[18px] flex-row items-start gap-3">
            <Pressable
              onPress={() => setAccepted((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: accepted }}
              accessibilityLabel="Aceito os Termos e a Política de Privacidade"
              hitSlop={10}
              className="h-[22px] w-[22px] items-center justify-center rounded-md"
              style={{
                borderWidth: 1.5,
                borderColor: accepted ? colors.fg.DEFAULT : colors.line.strong,
                backgroundColor: accepted ? colors.fg.DEFAULT : "transparent",
              }}
            >
              {accepted && <Check size={14} color={colors.canvas} strokeWidth={3.4} />}
            </Pressable>
            <AppText className="flex-1 text-[13px] leading-[19px] text-fg-muted">
              Li e concordo com os{" "}
              <AppText
                weight="semibold"
                className="text-[13px]"
                onPress={() => setTermsOpen(true)}
                accessibilityRole="link"
              >
                Termos e a Política de Privacidade
              </AppText>
            </AppText>
          </View>

          <View className="min-h-6 flex-1" />

          {errorMsg !== "" && (
            <AppText
              accessibilityLiveRegion="polite"
              weight="semibold"
              className="mb-3 text-center text-[13px] text-danger"
            >
              {errorMsg}
            </AppText>
          )}

          <Button
            title="Continuar"
            arrow
            onPress={handleSubmit}
            disabled={!canSubmit}
            loading={loading}
          />

          <View className="flex-row items-center justify-center gap-1.5 pb-4 pt-3.5">
            <AppText className="text-[14px] text-fg-muted">Já tem conta?</AppText>
            <Pressable
              onPress={() => router.replace("/login")}
              accessibilityRole="link"
              hitSlop={10}
            >
              <AppText weight="bold" className="text-[14px]">
                Entrar
              </AppText>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <TermsSheet visible={termsOpen} onClose={() => setTermsOpen(false)} />
    </SafeAreaView>
  );
}

function UsernameBadge({ status }: { status: UsernameStatus }) {
  if (status === "checking") {
    return (
      <View className="mr-2">
        <ActivityIndicator size="small" color={colors.fg.muted} />
      </View>
    );
  }
  if (status !== "available") return null;
  return (
    <View className="mr-2 h-6 w-6 items-center justify-center rounded-full bg-fg">
      <Check size={15} color={colors.canvas} strokeWidth={3} />
    </View>
  );
}
