import { colors, fonts } from "@/src/theme/strivo";
import { Image, StyleSheet, Text, View } from "react-native";

// Cores de fundo das iniciais, as mesmas do protótipo.
const AVATAR_COLORS = ["#7A3A2A", "#34437A", "#6E3454", "#6E5226", "#276060", "#523470"];

function hash(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initialsOf(name?: string | null) {
  const parts = (name ?? "").replace(/[@._-]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

type Props = {
  uri?: string | null;
  name?: string | null;
  /** Usado para escolher a cor das iniciais de forma estável. */
  seed?: string;
  size: number;
};

/** Foto de perfil, ou iniciais sobre cor quando não há foto (como no protótipo). */
export function Avatar({ uri, name, seed, size }: Props) {
  const box = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <Image source={{ uri }} style={[box, styles.image]} accessibilityIgnoresInvertColors />;
  }

  const bg = AVATAR_COLORS[hash(seed ?? name ?? "") % AVATAR_COLORS.length];
  return (
    <View style={[box, styles.initials, { backgroundColor: bg }]}>
      <Text style={[styles.text, { fontSize: Math.max(7, Math.round(size * 0.39)) }]}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: colors.card },
  initials: { alignItems: "center", justifyContent: "center" },
  text: { color: "#FFFFFF", fontFamily: fonts.bodyBold },
});
