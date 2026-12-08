import { fonts } from "@/src/theme/tokens";
import { Text, type TextProps } from "react-native";

type Weight = "regular" | "medium" | "semibold" | "bold";

export interface AppTextProps extends TextProps {
  /** Peso da Inter (texto corrido). Ignorado quando `display` está ativo. */
  weight?: Weight;
  /** Usa a Sora (títulos). `true` = ExtraBold 800, `"bold"` = Bold 700. */
  display?: boolean | "bold";
  className?: string;
}

/**
 * Texto padrão do app. Em RN cada peso de fonte customizada é uma família
 * própria, então o peso é resolvido aqui em vez de usar `fontWeight`.
 */
export function AppText({
  weight = "regular",
  display,
  className,
  style,
  ...rest
}: AppTextProps) {
  const fontFamily = display
    ? display === "bold"
      ? fonts.displayBold
      : fonts.display
    : fonts[weight];

  return (
    <Text
      className={`text-fg ${className ?? ""}`}
      style={[{ fontFamily }, style]}
      {...rest}
    />
  );
}
