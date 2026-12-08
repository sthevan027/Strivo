import { colors } from "@/src/theme/tokens";
import { X } from "lucide-react-native";
import type { ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText } from "./text";

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Fração máxima da altura da tela (o design usa 0.82–0.88). */
  maxHeight?: `${number}%`;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  maxHeight = "85%",
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end">
        <Pressable
          className="absolute inset-0"
          style={{ backgroundColor: "rgba(0,0,0,0.66)" }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
        />
        <View
          className="overflow-hidden rounded-t-[26px] border-t border-line-sheet bg-surface-raised pt-2"
          style={{ maxHeight, paddingBottom: Math.max(insets.bottom, 16) + 14 }}
          accessibilityViewIsModal
        >
          {title !== undefined && (
            <View className="flex-row items-center pb-2.5 pl-[22px] pr-3.5 pt-3">
              <AppText
                display
                accessibilityRole="header"
                className="flex-1 text-[18px] tracking-[-0.2px]"
              >
                {title}
              </AppText>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                hitSlop={8}
                className="h-[34px] w-[34px] items-center justify-center rounded-full bg-surface-elevated"
              >
                <X size={18} color={colors.fg.DEFAULT} strokeWidth={2.2} />
              </Pressable>
            </View>
          )}
          {children}
        </View>
      </View>
    </Modal>
  );
}
