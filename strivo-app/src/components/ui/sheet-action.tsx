import { colors } from "@/src/theme/tokens";
import type { LucideIcon } from "lucide-react-native";
import { Pressable } from "react-native";
import { AppText } from "./text";

interface SheetActionProps {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  danger?: boolean;
}

/** Linha de ação dentro de um BottomSheet (ícone + texto). */
export function SheetAction({ icon: Icon, label, onPress, danger }: SheetActionProps) {
  const color = danger ? colors.danger : colors.fg.DEFAULT;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="min-h-[52px] flex-row items-center gap-4 px-[22px] active:bg-surface-elevated"
    >
      <Icon size={22} color={color} strokeWidth={1.8} />
      <AppText weight="semibold" className="text-[15px]" style={{ color }}>
        {label}
      </AppText>
    </Pressable>
  );
}
