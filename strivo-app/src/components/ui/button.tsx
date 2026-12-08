import { colors } from "@/src/theme/tokens";
import { ChevronRight } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";
import { AppText } from "./text";

type Variant = "primary" | "secondary" | "danger";

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  /** Mostra a seta ">" à direita do texto (ex.: "Entrar", "Continuar"). */
  arrow?: boolean;
  /** Cantos totalmente arredondados (pílula). */
  pill?: boolean;
  /** Altura em px — o design usa 50–54. */
  height?: number;
  className?: string;
  accessibilityLabel?: string;
}

const VARIANTS: Record<Variant, { bg: string; fg: string }> = {
  primary: { bg: colors.fg.DEFAULT, fg: colors.canvas },
  secondary: { bg: colors.surface.muted, fg: colors.fg.DEFAULT },
  danger: { bg: colors.live, fg: "#FFFFFF" },
};

const DISABLED = { bg: colors.surface.muted, fg: colors.fg.muted };

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  loading,
  arrow,
  pill,
  height = 54,
  className,
  accessibilityLabel,
}: ButtonProps) {
  const inactive = disabled || loading;
  const palette = disabled ? DISABLED : VARIANTS[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      className={`flex-row items-center justify-center gap-2 active:opacity-80 ${className ?? ""}`}
      style={{
        height,
        backgroundColor: palette.bg,
        borderRadius: pill ? height / 2 : 14,
      }}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          <AppText weight="bold" className="text-[16px]" style={{ color: palette.fg }}>
            {title}
          </AppText>
          {arrow && (
            <View>
              <ChevronRight size={18} color={palette.fg} strokeWidth={2.6} />
            </View>
          )}
        </>
      )}
    </Pressable>
  );
}
