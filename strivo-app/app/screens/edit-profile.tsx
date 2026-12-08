import { Avatar } from "@/src/components/ui/avatar";
import { BottomSheet } from "@/src/components/ui/bottom-sheet";
import { Button } from "@/src/components/ui/button";
import { AppText } from "@/src/components/ui/text";
import { useToast } from "@/src/components/ui/toast";
import { useAuth } from "@/src/contexts/AuthContext";
import {
  BIO_MAX,
  isUsernameAvailable,
  normalizeUsername,
  updateOwnProfile,
  USERNAME_PATTERN,
} from "@/src/services/profile";
import { colors, fonts } from "@/src/theme/tokens";
import { useRouter } from "expo-router";
import { useMemo, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

interface Form {
  name: string;
  username: string;
  bio: string;
}

export default function EditProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();

  const initial = useMemo<Form>(
    () => ({ name: user?.name ?? "", username: user?.username ?? "", bio: user?.bio ?? "" }),
    [user],
  );
  const [form, setForm] = useState<Form>(initial);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  const dirty =
    form.name !== initial.name || form.username !== initial.username || form.bio !== initial.bio;

  const close = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  const onCancel = () => (dirty ? setConfirmDiscard(true) : close());

  const save = async () => {
    if (!user || saving) return;
    const name = form.name.trim();
    if (!name) {
      toast("Informe seu nome");
      return;
    }
    if (!USERNAME_PATTERN.test(form.username)) {
      setUsernameError("Use de 3 a 30 caracteres: letras, números, . ou _");
      return;
    }

    setSaving(true);
    try {
      if (form.username !== initial.username && !(await isUsernameAvailable(form.username))) {
        setUsernameError("Esse nome de usuário já está em uso");
        return;
      }
      await updateOwnProfile(user.id, { ...form, name });
      await refreshUser();
      toast("Perfil atualizado");
      close();
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "23505") setUsernameError("Esse nome de usuário já está em uso");
      else toast("Não foi possível salvar. Tente de novo.");
      console.warn("Erro ao salvar perfil:", err);
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <View className="h-14 flex-row items-center justify-between border-b border-line px-2">
        <Pressable onPress={onCancel} accessibilityRole="button" className="h-11 justify-center px-2.5">
          <AppText className="text-[15px]">Cancelar</AppText>
        </Pressable>
        <AppText weight="bold" accessibilityRole="header" className="text-[16px]">
          Editar perfil
        </AppText>
        <View className="w-16" />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: dirty ? 110 : 32 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center pb-2 pt-6">
            <Avatar id={user.id} label={form.username || form.name} uri={user.avatar} size={96} />
          </View>

          <SectionTitle>Informações públicas</SectionTitle>
          <View className="overflow-hidden rounded-2xl border border-line bg-surface">
            <Field label="Nome">
              <Input
                value={form.name}
                onChangeText={(name) => setForm((f) => ({ ...f, name }))}
                placeholder="Seu nome"
                maxLength={60}
                autoCapitalize="words"
                accessibilityLabel="Nome"
              />
            </Field>
            <Divider />
            <Field label="Nome de usuário" error={usernameError}>
              <Input
                value={form.username}
                onChangeText={(raw) => {
                  setUsernameError(null);
                  setForm((f) => ({ ...f, username: normalizeUsername(raw) }));
                }}
                placeholder="seu.usuario"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Nome de usuário"
              />
            </Field>
            <Divider />
            <View className="px-4 py-3.5">
              <View className="flex-row justify-between">
                <AppText className="text-[14px] text-fg-muted">Bio</AppText>
                <AppText className="text-[13px] text-fg-muted">
                  {form.bio.length}/{BIO_MAX}
                </AppText>
              </View>
              <Input
                value={form.bio}
                onChangeText={(bio) => setForm((f) => ({ ...f, bio: bio.slice(0, BIO_MAX) }))}
                placeholder="Conte um pouco sobre você"
                multiline
                maxLength={BIO_MAX}
                accessibilityLabel="Bio"
                style={{ minHeight: 84, textAlignVertical: "top", marginTop: 8 }}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {dirty && (
        <View
          className="absolute bottom-0 left-0 right-0 flex-row items-center gap-2.5 border-t border-line bg-surface-raised px-4 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <View className="h-[9px] w-[9px] rounded-full bg-warning" />
          <View className="flex-1">
            <AppText weight="bold" className="text-[14px]">
              Alterações não salvas
            </AppText>
            <AppText className="text-[12px] text-fg-muted">Salve para aplicar</AppText>
          </View>
          <Button
            title="Descartar"
            variant="secondary"
            height={40}
            pill
            className="px-3.5"
            onPress={() => setForm(initial)}
          />
          <Button title="Salvar" height={40} pill className="px-5" loading={saving} onPress={save} />
        </View>
      )}

      <BottomSheet visible={confirmDiscard} onClose={() => setConfirmDiscard(false)}>
        <View className="gap-3 px-[22px] pt-4">
          <AppText display="bold" className="text-[18px]">
            Descartar alterações?
          </AppText>
          <AppText className="text-[14px] text-fg-muted">O que você mudou não será salvo.</AppText>
          <View className="mt-2 flex-row gap-3">
            <Button
              title="Continuar editando"
              variant="secondary"
              height={48}
              className="flex-1"
              onPress={() => setConfirmDiscard(false)}
            />
            <Button
              title="Descartar"
              variant="danger"
              height={48}
              className="flex-1"
              onPress={() => {
                setConfirmDiscard(false);
                close();
              }}
            />
          </View>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <AppText
      weight="bold"
      accessibilityRole="header"
      className="mb-2.5 ml-0.5 mt-6 text-[12px] uppercase tracking-[0.6px] text-fg-muted"
    >
      {children}
    </AppText>
  );
}

function Field({ label, error, children }: { label: string; error?: string | null; children: ReactNode }) {
  return (
    <View className="px-4 py-3.5">
      <View className="flex-row items-center">
        <AppText className="w-[136px] text-[14px] text-fg-muted">{label}</AppText>
        <View className="flex-1">{children}</View>
      </View>
      {!!error && (
        <AppText className="mt-1.5 text-[12px]" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}
    </View>
  );
}

function Divider() {
  return <View className="ml-4 h-px bg-line" />;
}

function Input(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      placeholderTextColor={colors.fg.subtle}
      selectionColor={colors.fg.DEFAULT}
      {...props}
      className="p-0 text-[15px] text-fg"
      style={[{ fontFamily: fonts.medium }, props.style]}
    />
  );
}
