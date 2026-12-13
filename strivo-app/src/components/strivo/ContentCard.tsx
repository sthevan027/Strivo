import { colors, fonts, radii } from "@/src/theme/strivo";
import { Eye, Play } from "lucide-react-native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar } from "./Avatar";

type Props = {
  title: string | null;
  author: { id: string; name: string; avatar: string | null };
  /** Altura da miniatura: o protótipo alterna 236 e 180 na grade. */
  height: number;
  imageUrl?: string | null;
  isVideo?: boolean;
  /** Live em andamento: mostra o selo "AO VIVO" e quantas pessoas assistem. */
  live?: { viewers: string };
  onPress?: () => void;
  onAuthorPress?: () => void;
};

/** Cartão da grade do Início (protótipo: Main). */
export function ContentCard({
  title,
  author,
  height,
  imageUrl,
  isVideo,
  live,
  onPress,
  onAuthorPress,
}: Props) {
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title ?? `Publicação de ${author.name}`}
      >
        <View style={[styles.thumb, { height }]}>
          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : !isVideo && title ? (
            <Text style={styles.textOnly} numberOfLines={7}>
              {title}
            </Text>
          ) : null}

          {isVideo && !imageUrl ? (
            <View style={styles.playWrap}>
              <Play size={26} color={colors.text} fill={colors.text} />
            </View>
          ) : null}

          {live ? (
            <>
              <View style={styles.liveBadge}>
                <Text style={styles.liveText}>AO VIVO</Text>
              </View>
              <View style={styles.viewers}>
                <Eye size={12} color={colors.text} strokeWidth={2} />
                <Text style={styles.viewersText}>{live.viewers}</Text>
              </View>
            </>
          ) : null}
        </View>

        {title && (imageUrl || isVideo) ? (
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
        ) : null}
      </Pressable>

      <Pressable
        onPress={onAuthorPress}
        style={styles.author}
        accessibilityRole="link"
        accessibilityLabel={`Perfil de ${author.name}`}
      >
        <Avatar uri={author.avatar} name={author.name} seed={author.id} size={18} />
        <Text style={styles.authorName} numberOfLines={1}>
          {author.name}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 16 },
  thumb: {
    borderRadius: radii.lg,
    overflow: "hidden",
    backgroundColor: colors.card,
    justifyContent: "center",
  },
  textOnly: {
    color: colors.text,
    fontFamily: fonts.bodySemibold,
    fontSize: 15,
    lineHeight: 21,
    padding: 14,
  },
  playWrap: {
    alignSelf: "center",
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  liveBadge: {
    position: "absolute",
    left: 8,
    top: 8,
    backgroundColor: "#E11D48",
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 5,
  },
  liveText: { color: "#FFFFFF", fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 0.4 },
  viewers: {
    position: "absolute",
    left: 8,
    bottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  viewersText: { color: colors.text, fontSize: 11, fontFamily: fonts.bodySemibold },
  title: {
    color: colors.text,
    fontFamily: fonts.bodySemibold,
    fontSize: 13,
    lineHeight: 17.5,
    marginTop: 8,
  },
  author: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, alignSelf: "flex-start" },
  authorName: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 11, flexShrink: 1 },
});
