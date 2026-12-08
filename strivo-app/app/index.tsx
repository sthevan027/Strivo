import { LogoMark } from "@/src/components/ui/logo";
import { useAuth } from "@/src/contexts/AuthContext";
import { Redirect } from "expo-router";
import { View } from "react-native";

/** Abertura: logo centralizado enquanto a sessão é restaurada. */
export default function Index() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View
        className="flex-1 items-center justify-center bg-canvas"
        accessibilityLabel="Carregando o Strivo"
      >
        <LogoMark height={104} />
      </View>
    );
  }

  return <Redirect href={user ? "/home" : "/login"} />;
}
