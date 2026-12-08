import { colors } from "@/src/theme/tokens";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

interface StepHeaderProps {
  onBack: () => void;
  /** Conteúdo à direita ("Passo 1 de 2", "Pular"...). */
  right?: ReactNode;
  /** Barra de progresso segmentada: passo atual (1-based) e total. */
  step?: { current: number; total: number };
}

export function StepHeader({ onBack, right, step }: StepHeaderProps) {
  return (
    <View>
      <View className="h-14 flex-row items-center pl-1 pr-1.5">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          className="h-11 w-11 items-center justify-center"
        >
          <ChevronLeft size={26} color={colors.fg.DEFAULT} strokeWidth={2} />
        </Pressable>
        <View className="flex-1" />
        {right}
      </View>

      {step && (
        <View
          className="flex-row gap-1.5 px-6"
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: step.total, now: step.current }}
        >
          {Array.from({ length: step.total }, (_, i) => (
            <View
              key={i}
              className={`h-1 flex-1 rounded-sm ${i < step.current ? "bg-fg" : "bg-surface-muted"}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}
