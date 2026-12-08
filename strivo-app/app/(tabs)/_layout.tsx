import { colors } from "@/src/theme/tokens";
import { Tabs } from "expo-router";
import {
  House,
  MessagesSquare,
  PlayCircle,
  Radio,
  Search,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Ícone da aba; Início e Perfil ficam preenchidos quando ativos, como no design. */
function tabIcon(Icon: LucideIcon, fillWhenActive = false) {
  function TabIcon({ color, focused }: { color: string; focused: boolean }) {
    return (
      <Icon
        size={26}
        color={color}
        strokeWidth={1.8}
        fill={fillWhenActive && focused ? color : "transparent"}
      />
    );
  }
  return TabIcon;
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 12);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.fg.DEFAULT,
        tabBarInactiveTintColor: colors.fg.muted,
        tabBarStyle: {
          backgroundColor: colors.canvas,
          borderTopColor: colors.line.DEFAULT,
          borderTopWidth: 1,
          height: 56 + bottom,
          paddingTop: 6,
          paddingBottom: bottom,
        },
        sceneStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Início", tabBarIcon: tabIcon(House, true) }} />
      <Tabs.Screen name="search" options={{ title: "Pesquisar", tabBarIcon: tabIcon(Search) }} />
      <Tabs.Screen name="lives" options={{ title: "Lives", tabBarIcon: tabIcon(Radio) }} />
      <Tabs.Screen name="videos" options={{ title: "Vídeos", tabBarIcon: tabIcon(PlayCircle) }} />
      <Tabs.Screen name="messages" options={{ title: "Conversas", tabBarIcon: tabIcon(MessagesSquare) }} />
      <Tabs.Screen name="profile" options={{ title: "Perfil", tabBarIcon: tabIcon(UserRound, true) }} />
    </Tabs>
  );
}
