import { Button } from "@/src/components/ui/button";
import { AppText } from "@/src/components/ui/text";
import { colors } from "@/src/theme/tokens";
import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/** Exibida após o cadastro quando o Supabase exige confirmação de e-mail. */
export default function VerifyEmail() {
  return (
    <SafeAreaView className="flex-1 bg-canvas px-6" edges={["top", "bottom"]}>
      <View className="flex-1 justify-center">
        <View className="mb-5 h-16 w-16 items-center justify-center rounded-full bg-surface-high">
          <Mail size={30} color={colors.fg.DEFAULT} strokeWidth={1.8} />
        </View>
        <AppText display accessibilityRole="header" className="text-[26px] tracking-[-0.4px]">
          Confirme seu e-mail
        </AppText>
        <AppText className="mt-2 text-[14px] leading-[21px] text-fg-muted">
          Enviamos um link de confirmação para o seu e-mail. Abra o link e
          depois entre com seu e-mail e senha.
        </AppText>
      </View>
      <View className="pb-4">
        <Button title="Ir para Entrar" onPress={() => router.replace("/login")} />
      </View>
    </SafeAreaView>
  );
}
