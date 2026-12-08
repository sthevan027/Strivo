import { Button } from "@/src/components/ui/button";
import { StepHeader } from "@/src/components/ui/step-header";
import { AppText } from "@/src/components/ui/text";
import { useToast } from "@/src/components/ui/toast";
import { INTEREST_OPTIONS, saveInterests } from "@/src/services/profile";
import { colors } from "@/src/theme/tokens";
import { router } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const MIN_SELECTED = 3;

export default function InterestsScreen() {
  const toast = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const count = selected.size;
  const ready = count >= MIN_SELECTED;

  function toggle(item: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  }

  async function handleDone() {
    if (!ready || saving) return;
    setSaving(true);
    try {
      await saveInterests([...selected]);
      router.replace("/home");
    } catch {
      toast("Não foi possível salvar. Tente de novo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top", "bottom"]}>
      <StepHeader
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/home"))}
        step={{ current: 2, total: 2 }}
        right={
          <Pressable
            onPress={() => router.replace("/home")}
            accessibilityRole="button"
            hitSlop={10}
            className="pr-3.5"
          >
            <AppText weight="semibold" className="text-[14px] text-fg-muted">
              Pular
            </AppText>
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 26 }}>
        <AppText display accessibilityRole="header" className="text-[28px] tracking-[-0.5px]">
          O que você curte?
        </AppText>
        <AppText className="mt-2 text-[14px] leading-[20px] text-fg-muted">
          Escolha pelo menos {MIN_SELECTED} para personalizar seu início.
        </AppText>

        <View className="mt-[26px] flex-row flex-wrap gap-2.5">
          {INTEREST_OPTIONS.map((item) => {
            const on = selected.has(item);
            return (
              <Pressable
                key={item}
                onPress={() => toggle(item)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                className="h-[46px] flex-row items-center gap-2 rounded-xl px-4"
                style={{
                  borderWidth: 1.5,
                  borderColor: on ? colors.fg.DEFAULT : colors.line.DEFAULT,
                  backgroundColor: on ? "rgba(255,255,255,0.10)" : colors.surface.DEFAULT,
                }}
              >
                {on && <Check size={16} color={colors.fg.DEFAULT} strokeWidth={3} />}
                <AppText weight="semibold" className="text-[15px]">
                  {item}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <View className="min-h-6 flex-1" />

        <AppText
          accessibilityLiveRegion="polite"
          className="mb-3 text-center text-[13px] text-fg-muted"
        >
          {count} {count === 1 ? "selecionado" : "selecionados"}
        </AppText>
        <View className="pb-4">
          <Button
            title={ready ? "Concluir" : `Escolha mais ${MIN_SELECTED - count}`}
            onPress={handleDone}
            disabled={!ready}
            loading={saving}
            height={50}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
