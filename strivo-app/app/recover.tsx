import { Button } from "@/src/components/ui/button";
import { StepHeader } from "@/src/components/ui/step-header";
import { AppText } from "@/src/components/ui/text";
import { TextField } from "@/src/components/ui/text-field";
import { useToast } from "@/src/components/ui/toast";
import { useAuth } from "@/src/contexts/AuthContext";
import { colors } from "@/src/theme/tokens";
import { router } from "expo-router";
import { Check, ChevronLeft, Lock } from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Step = "email" | "code" | "password";

const CODE_LENGTH = 6;
const MIN_PASSWORD = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function maskEmail(email: string): string {
  const at = email.indexOf("@");
  return at > 1 ? `${email[0]}•••${email.slice(at)}` : email;
}

/**
 * Recuperação em 3 passos: e-mail → código de 6 dígitos → senha nova.
 * Requer que o template "Reset Password" do Supabase envie {{ .Token }}.
 */
export default function RecoverScreen() {
  const { sendPasswordReset, verifyRecoveryCode, updatePassword, logout } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const trimmedEmail = email.trim();
  const emailOk = EMAIL_PATTERN.test(trimmedEmail);
  const passwordOk = password.length >= MIN_PASSWORD && password === confirm;

  async function handleBack() {
    if (step === "code") {
      setStep("email");
      setCode("");
      setErrorMsg("");
      return;
    }
    // No passo da senha já existe uma sessão de recuperação: encerra ao desistir.
    if (step === "password") await logout().catch(() => {});
    if (router.canGoBack()) router.back();
    else router.replace("/login");
  }

  async function sendCode(isResend = false) {
    if (!emailOk || busy) return;
    setBusy(true);
    setErrorMsg("");
    try {
      await sendPasswordReset(trimmedEmail);
      setStep("code");
      setCode("");
      toast(isResend ? "Código reenviado" : "Código enviado");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível enviar o código.");
    } finally {
      setBusy(false);
    }
  }

  async function pressDigit(d: string) {
    if (busy || code.length >= CODE_LENGTH) return;
    const next = code + d;
    setCode(next);
    setErrorMsg("");
    if (next.length < CODE_LENGTH) return;

    setBusy(true);
    try {
      await verifyRecoveryCode(trimmedEmail, next);
      setStep("password");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Código inválido.");
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!passwordOk || busy) return;
    setBusy(true);
    setErrorMsg("");
    try {
      await updatePassword(password);
      await logout();
      toast("Senha redefinida. Entre com a nova senha.");
      router.replace("/login");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível redefinir a senha.");
    } finally {
      setBusy(false);
    }
  }

  const error =
    errorMsg !== "" ? (
      <AppText
        accessibilityLiveRegion="polite"
        weight="semibold"
        className="mt-3 text-[13px] text-danger"
      >
        {errorMsg}
      </AppText>
    ) : null;

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <StepHeader onBack={handleBack} />

        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 8 }}
          keyboardShouldPersistTaps="handled"
        >
          {step === "email" && (
            <>
              <IconBadge>
                <Lock size={30} color={colors.fg.DEFAULT} strokeWidth={1.8} />
              </IconBadge>
              <Title>Recuperar senha</Title>
              <AppText className="mt-2 text-[14px] leading-[21px] text-fg-muted">
                Digite o e-mail da sua conta. Enviaremos um código de 6 dígitos
                para você criar uma senha nova.
              </AppText>
              <View className="mt-6">
                <TextField
                  label="E-mail da conta"
                  placeholder="voce@email.com"
                  highlighted
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="send"
                  onSubmitEditing={() => sendCode()}
                />
              </View>
              {error}
              <View className="min-h-6 flex-1" />
              <View className="pb-4">
                <Button
                  title="Enviar código"
                  pill
                  height={52}
                  onPress={() => sendCode()}
                  disabled={!emailOk}
                  loading={busy}
                />
              </View>
            </>
          )}

          {step === "code" && (
            <>
              <Title>Digite o código</Title>
              <AppText className="mt-2 text-[14px] leading-[21px] text-fg-muted">
                Enviamos um código para{" "}
                <AppText weight="bold" className="text-[14px]">
                  {maskEmail(trimmedEmail)}
                </AppText>
              </AppText>

              <View
                className="mt-7 flex-row justify-between gap-2"
                accessible
                accessibilityLabel={`Código: ${code.length} de ${CODE_LENGTH} dígitos digitados`}
              >
                {Array.from({ length: CODE_LENGTH }, (_, i) => (
                  <View
                    key={i}
                    className="h-[58px] flex-1 items-center justify-center rounded-xl bg-surface"
                    style={{
                      borderWidth: 1.5,
                      borderColor: i === code.length ? colors.fg.DEFAULT : colors.surface.muted,
                    }}
                  >
                    <AppText weight="bold" className="text-[24px]">
                      {code[i] ?? ""}
                    </AppText>
                  </View>
                ))}
              </View>

              {busy ? (
                <View className="mt-5 items-start">
                  <ActivityIndicator color={colors.fg.muted} />
                </View>
              ) : (
                <Pressable
                  onPress={() => sendCode(true)}
                  accessibilityRole="button"
                  className="mt-5 self-start"
                  hitSlop={8}
                >
                  <AppText weight="semibold" className="text-[14px] text-link">
                    Reenviar código
                  </AppText>
                </Pressable>
              )}
              {error}

              <View className="min-h-6 flex-1" />
              <Keypad
                onDigit={pressDigit}
                onDelete={() => setCode((c) => c.slice(0, -1))}
                disabled={busy}
              />
            </>
          )}

          {step === "password" && (
            <>
              <IconBadge tinted>
                <Check size={32} color={colors.fg.DEFAULT} strokeWidth={2.6} />
              </IconBadge>
              <Title>Código confirmado</Title>
              <AppText className="mt-2 text-[14px] leading-[21px] text-fg-muted">
                Crie uma senha nova para sua conta.
              </AppText>
              <View className="mt-6 gap-3">
                <TextField
                  label="Nova senha"
                  placeholder={`Mínimo ${MIN_PASSWORD} caracteres`}
                  password
                  value={password}
                  onChangeText={setPassword}
                  autoComplete="new-password"
                  textContentType="newPassword"
                />
                <TextField
                  label="Confirmar senha"
                  placeholder="Repita a senha"
                  password
                  value={confirm}
                  onChangeText={setConfirm}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={resetPassword}
                />
              </View>
              <AppText
                accessibilityLiveRegion="polite"
                className="mx-1 mt-2.5 text-[12px]"
                style={{ color: passwordOk ? colors.success : colors.fg.muted }}
              >
                {confirm.length === 0
                  ? `Use ${MIN_PASSWORD} ou mais caracteres.`
                  : password !== confirm
                    ? "As senhas não coincidem."
                    : password.length < MIN_PASSWORD
                      ? "Senha muito curta."
                      : "As senhas coincidem."}
              </AppText>
              {error}
              <View className="min-h-6 flex-1" />
              <View className="pb-4">
                <Button
                  title="Redefinir senha"
                  pill
                  height={52}
                  onPress={resetPassword}
                  disabled={!passwordOk}
                  loading={busy}
                />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Title({ children }: { children: string }) {
  return (
    <AppText display accessibilityRole="header" className="text-[26px] tracking-[-0.4px]">
      {children}
    </AppText>
  );
}

function IconBadge({ children, tinted }: { children: React.ReactNode; tinted?: boolean }) {
  return (
    <View
      className={`mb-5 h-16 w-16 items-center justify-center rounded-full ${tinted ? "" : "bg-surface-high"}`}
      style={tinted ? { backgroundColor: "rgba(255,255,255,0.10)" } : undefined}
    >
      {children}
    </View>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"] as const;

function Keypad({
  onDigit,
  onDelete,
  disabled,
}: {
  onDigit: (d: string) => void;
  onDelete: () => void;
  disabled?: boolean;
}) {
  return (
    <View className="flex-row flex-wrap justify-between gap-y-2.5 pb-4">
      {KEYS.map((k, i) => {
        if (k === "") return <View key={i} className="w-[31.5%]" />;
        const isDelete = k === "del";
        return (
          <Pressable
            key={i}
            onPress={() => (isDelete ? onDelete() : onDigit(k))}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={isDelete ? "Apagar" : k}
            className={`h-14 w-[31.5%] items-center justify-center rounded-[14px] active:opacity-70 ${isDelete ? "" : "bg-surface-high"}`}
          >
            {isDelete ? (
              <ChevronLeft size={26} color={colors.fg.DEFAULT} strokeWidth={2} />
            ) : (
              <AppText weight="semibold" className="text-[22px]">
                {k}
              </AppText>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
