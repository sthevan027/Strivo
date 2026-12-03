import { LIVE_CATEGORIES } from "@/src/constants/liveCategories";
import { formatViewers, LiveStream } from "@/src/services/lives";
import { colors, fonts } from "@/src/theme/strivo";
import { LinearGradient } from "expo-linear-gradient";
import { Eye } from "lucide-react-native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar } from "./Avatar";

type Props = {
  live: LiveStream;
  /** Largura fixa (carrossel) ou omitida para ocupar a coluna (grade). */
  width?: number;
  onPress?: () => void;
};

/** Cartão de live (protótipo: Lives): miniatura 16:9, selo AO VIVO, espectadores e criador. */
export function LiveCard({ live, width, onPress }: Props) {
  const category = LIVE_CATEGORIES.find((c) => c.id === live.categoryId);
  const tags = live.tags
    .slice(0, 2)
    .map((t) => `#${t.replace(/\s/g, "").toLowerCase()}`)
    .join(" ");

  return (
    <Pressable
      onPress={onPress}
      style={[styles.card, width ? { width } : styles.fill]}
      accessibilityRole="button"
      accessibilityLabel={`Live de ${live.streamer.name}: ${live.title}`}
    >
      <View style={styles.thumb}>
        {live.thumbnailUrl ? (
          <Image source={{ uri: live.thumbnailUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <LinearGradient
            colors={category?.colors ?? [colors.card, colors.bg]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={styles.liveBadge}>
          <Text style={styles.liveText}>AO VIVO</Text>
        </View>
        <View style={styles.viewers}>
          <Eye size={12} color={colors.text} strokeWidth={2} />
          <Text style={styles.viewersText}>{formatViewers(live.viewers)}</Text>
        </View>
      </View>

      <View style={styles.meta}>
        <Avatar uri={live.streamer.avatar} name={live.streamer.name} seed={live.streamer.id} size={34} />
        <View style={styles.metaText}>
          <Text style={styles.title} numberOfLines={2}>
            {live.title}
          </Text>
          <Text style={styles.streamer} numberOfLines={1}>
            {live.streamer.name}
          </Text>
          {category ? (
            <Text style={styles.category} numberOfLines={1}>
              {category.name} › {live.subcategory}
            </Text>
          ) : null}
          {tags ? (
            <Text style={styles.tags} numberOfLines={1}>
              {tags}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexShrink: 0 },
  fill: { flex: 1, minWidth: 0 },
  thumb: { aspectRatio: 16 / 9, borderRadius: 12, overflow: "hidden", backgroundColor: colors.card },
  liveBadge: {
    position: "absolute",
    left: 8,
    top: 8,
    backgroundColor: "#E11D48",
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 5,
  },
  liveText: { color: "#FFFFFF", fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.4 },
  viewers: {
    position: "absolute",
    left: 8,
    bottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 5,
  },
  viewersText: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 11 },
  meta: { flexDirection: "row", gap: 9, marginTop: 8 },
  metaText: { flex: 1, minWidth: 0 },
  title: { color: colors.text, fontFamily: fonts.bodySemibold, fontSize: 13, lineHeight: 17.5 },
  streamer: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  category: { color: colors.textMuted, fontFamily: fonts.bodySemibold, fontSize: 11, lineHeight: 15 },
  tags: { color: colors.link, fontFamily: fonts.bodySemibold, fontSize: 11, lineHeight: 15 },
});
