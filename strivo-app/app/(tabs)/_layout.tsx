import AccountSwitcher, { Account } from "@/src/components/account-swittcher";
import { useAuth } from "@/src/contexts/AuthContext";
import { colors, tabBar } from "@/src/theme/strivo";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Home,
  MessagesSquare,
  Radio,
  Search,
  SquarePlay,
  User,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { Image, TouchableOpacity } from "react-native";

// Protótipo: ícone ativo branco com traço 2.2; inativo cinza com traço 1.7.
const stroke = (focused: boolean) => (focused ? 2.2 : 1.7);

export default function TabsLayout() {
  const { user } = useAuth();
  const [showSwitcher, setShowSwitcher] = useState(false);

  const [currentAccount, setCurrentAccount] = useState<Account>({
    id: "1",
    username: "usuario",
    // Sem foto, a aba mostra o ícone de pessoa, como no protótipo.
    avatar: "",
    isActive: true,
  });

  useEffect(() => {
    if (user) {
      setCurrentAccount((prev) => ({
        ...prev,
        avatar: user.avatar ?? prev.avatar,
        username: user.username ?? user.name ?? prev.username,
      }));
    }
  }, [user]);

  const accounts: Account[] = [
    currentAccount,
    {
      id: "2",
      username: "strivobrasil",
      avatar: "https://i.pravatar.cc/150?img=2",
      isActive: false,
    },
    {
      id: "3",
      username: "nexo.aii",
      avatar: "https://i.pravatar.cc/150?img=3",
      isActive: false,
    },
    {
      id: "4",
      username: "fluxo.aii",
      avatar: "https://i.pravatar.cc/150?img=4",
      isActive: false,
    },
  ];

  return (
    <>
      <StatusBar style="light" />

      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.text,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarShowLabel: false,
          sceneStyle: { backgroundColor: colors.bg },
          tabBarStyle: {
            height: tabBar.height,
            backgroundColor: colors.bg,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
            paddingTop: 6,
            elevation: 0,
            shadowOpacity: 0,
          },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: "Início",
            tabBarAccessibilityLabel: "Início",
            tabBarIcon: ({ color, focused }) => (
              <Home
                color={color}
                size={tabBar.iconSize}
                strokeWidth={stroke(focused)}
                fill={focused ? color : "transparent"}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="search"
          options={{
            title: "Pesquisar",
            tabBarAccessibilityLabel: "Pesquisar",
            tabBarIcon: ({ color, focused }) => (
              <Search color={color} size={tabBar.iconSize} strokeWidth={stroke(focused)} />
            ),
          }}
        />

        <Tabs.Screen
          name="lives"
          options={{
            title: "Lives",
            tabBarAccessibilityLabel: "Lives",
            tabBarIcon: ({ color, focused }) => (
              <Radio color={color} size={tabBar.iconSize} strokeWidth={stroke(focused)} />
            ),
          }}
        />

        <Tabs.Screen
          name="videos"
          options={{
            title: "Vídeos",
            tabBarAccessibilityLabel: "Vídeos",
            tabBarIcon: ({ color, focused }) => (
              <SquarePlay color={color} size={tabBar.iconSize} strokeWidth={stroke(focused)} />
            ),
          }}
        />

        <Tabs.Screen
          name="conversations"
          options={{
            title: "Conversas",
            tabBarAccessibilityLabel: "Conversas",
            tabBarIcon: ({ color, focused }) => (
              <MessagesSquare color={color} size={tabBar.iconSize} strokeWidth={stroke(focused)} />
            ),
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{
            title: "Perfil",
            tabBarAccessibilityLabel: "Perfil",
            tabBarIcon: ({ color, focused }) => (
              <TouchableOpacity
                onLongPress={() => setShowSwitcher(true)}
                delayLongPress={400}
                activeOpacity={1}
              >
                {!currentAccount.avatar ? (
                  <User color={color} size={tabBar.iconSize} strokeWidth={stroke(focused)} />
                ) : (
                  <Image
                    source={{ uri: currentAccount.avatar }}
                    style={{
                      width: tabBar.iconSize,
                      height: tabBar.iconSize,
                      borderRadius: tabBar.iconSize / 2,
                      borderWidth: focused ? 2 : 0,
                      borderColor: focused ? colors.text : "transparent",
                    }}
                  />
                )}
              </TouchableOpacity>
            ),
          }}
        />
        {/* As demais telas (storie, notificações, configurações, conversa,
            editar perfil etc.) ficam em app/screens e abrem pelo Stack raiz. */}
      </Tabs>

      <AccountSwitcher
        visible={showSwitcher}
        onClose={() => setShowSwitcher(false)}
        currentAccount={currentAccount}
        accounts={accounts}
        onSwitchAccount={(accountId) => {
          const account = accounts.find((a) => a.id === accountId);
          if (account) setCurrentAccount(account);
        }}
        onAddAccount={() => {
          console.log("Adicionar conta");
        }}
      />
    </>
  );
}
