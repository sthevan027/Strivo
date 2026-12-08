import { avatarTone, initials } from "@/src/utils/format";
import { colors } from "@/src/theme/tokens";
import { Image } from "expo-image";
import { View } from "react-native";
import { AppText } from "./text";

interface AvatarProps {
  /** Usado para a cor de fundo estável quando não há foto. */
  id: string;
  /** Nome ou @ — vira as iniciais quando não há foto. */
  label: string;
  uri?: string | null;
  size?: number;
  /** Anel externo (ex.: rosa para AO VIVO). */
  ring?: string;
}

/**
 * Foto redonda do usuário com fallback de iniciais. Com `ring`, desenha o
 * anel colorido + uma borda da cor do fundo entre o anel e a foto.
 */
export function Avatar({ id, label, uri, size = 32, ring }: AvatarProps) {
  const inner = ring ? size - 8 : size;

  const face = uri ? (
    <Image
      source={{ uri }}
      style={{ width: inner, height: inner, borderRadius: inner / 2 }}
      contentFit="cover"
      accessibilityIgnoresInvertColors
    />
  ) : (
    <View
      className="items-center justify-center"
      style={{
        width: inner,
        height: inner,
        borderRadius: inner / 2,
        backgroundColor: avatarTone(id),
      }}
    >
      <AppText weight="bold" style={{ fontSize: inner * 0.36, color: "#FFFFFF" }}>
        {initials(label)}
      </AppText>
    </View>
  );

  if (!ring) return face;

  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: ring }}
    >
      <View
        className="items-center justify-center"
        style={{
          width: size - 4,
          height: size - 4,
          borderRadius: (size - 4) / 2,
          backgroundColor: colors.canvas,
        }}
      >
        {face}
      </View>
    </View>
  );
}
