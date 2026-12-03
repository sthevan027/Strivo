import { colors, displayFont, fonts } from "@/src/theme/strivo";
import { router } from "expo-router";
import { ChevronLeft, FileX, LucideIcon, Radio, WifiOff } from "lucide-react-native";
import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "./Button";

type Action = { label: string; onPress: () => void };

type Props = {
  icon: LucideIcon;
  title: string;
  message: string;
  primary?: Action;
  secondary?: Action;
  /** Mostra a seta de voltar no topo (padrão: true). */
  showBack?: boolean;
  onBack?: () => void;
  children?: ReactNode;
};

/**
 * Tela de erro ou estado vazio: ícone em círculo, título em Sora,
 * explicação, botão branco arredondado e link azul.
 */
export function StateScreen({
  icon: Icon,
  title,
  message,
  primary,
  secondary,
  showBack = true,
  onBack,
  children,
}: Props) {
  const goBack = () => {
    if (onBack) return onBack();
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <View style={styles.header}>
        {showBack ? (
          <Pressable
            onPress={goBack}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <ChevronLeft size={28} color={colors.text} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.main}>
        <View style={styles.iconWrap}>
          <Icon size={38} color={colors.textDim} strokeWidth={1.6} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.message}>{message}</Text>
        {primary ? (
          <Button
            label={primary.label}
            onPress={primary.onPress}
            shape="pill"
            style={styles.primary}
          />
        ) : null}
        {secondary ? (
          <Button label={secondary.label} onPress={secondary.onPress} variant="link" />
        ) : null}
        {children}
      </View>
    </SafeAreaView>
  );
}

/** Sem conexão (protótipo: SemConexao). */
export function OfflineState({ onRetry }: { onRetry: () => void }) {
  return (
    <StateScreen
      icon={WifiOff}
      title="Sem conexão"
      message="Verifique sua internet e tente de novo. Seus rascunhos continuam salvos."
      primary={{ label: "Tentar de novo", onPress: onRetry }}
    />
  );
}

/** Conteúdo indisponível (protótipo: ConteudoIndisponivel). */
export function UnavailableState() {
  return (
    <StateScreen
      icon={FileX}
      title="Conteúdo indisponível"
      message="Esta publicação foi removida ou o link está incorreto."
      primary={{ label: "Voltar ao início", onPress: () => router.replace("/(tabs)/home") }}
      secondary={{
        label: "Pesquisar no Strivo",
        onPress: () => router.replace("/(tabs)/search"),
      }}
    />
  );
}

/** Live encerrada (protótipo: LiveEncerrada). */
export function LiveEndedState({ streamer }: { streamer?: string }) {
  return (
    <StateScreen
      icon={Radio}
      title="Essa live terminou"
      message={`${streamer ?? "O criador"} encerrou a transmissão. Siga para ser avisado na próxima.`}
      primary={{
        label: "Ver outras lives",
        onPress: () => router.replace("/(tabs)/lives"),
      }}
      secondary={{ label: "Voltar ao início", onPress: () => router.replace("/(tabs)/home") }}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  main: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 36,
    paddingBottom: 80,
  },
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  title: {
    ...displayFont,
    color: colors.text,
    fontSize: 20,
    textAlign: "center",
  },
  message: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  primary: {
    marginTop: 10,
  },
});
