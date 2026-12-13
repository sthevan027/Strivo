import { colors, fonts } from "@/src/theme/strivo";
import { LinearGradient } from "expo-linear-gradient";
import { Plus } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar } from "./Avatar";

export type StoryState = "live" | "new" | "seen";

type Props = {
  label: string;
  onPress: () => void;
} & (
  | { own: true }
  | { own?: false; state: StoryState; uri?: string | null; seed?: string }
);

const SIZE = 64;
const INNER = 56;

/**
 * Bolinha de storie da barra do Início (protótipo: Main).
 * - Seu storie: contorno tracejado com "+".
 * - Ao vivo: anel vermelho com selo "AO VIVO".
 * - Novo: anel em gradiente azul. Visto: anel cinza e nome apagado.
 */
export function StoryBubble(props: Props) {
  const { label, onPress } = props;

  return (
    <Pressable
      onPress={onPress}
      style={styles.item}
      accessibilityRole="button"
      accessibilityLabel={props.own ? "Criar storie" : `Storie de ${label}`}
    >
      {props.own ? (
        <View style={styles.own}>
          <Plus size={30} color={colors.text} strokeWidth={2.2} />
        </View>
      ) : (
        <View>
          <Ring state={props.state}>
            <Avatar uri={props.uri} name={label} seed={props.seed} size={INNER} />
          </Ring>
          {props.state === "live" ? (
            <View style={styles.liveBadgeWrap}>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>AO VIVO</Text>
              </View>
            </View>
          ) : null}
        </View>
      )}
      <Text
        numberOfLines={1}
        style={[styles.label, !props.own && props.state === "seen" && { color: colors.textMuted }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Ring({ state, children }: { state: StoryState; children: React.ReactNode }) {
  const inner = <View style={styles.gap}>{children}</View>;
  if (state === "new") {
    return (
      <LinearGradient
        colors={colors.ringNew}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.ring}
      >
        {inner}
      </LinearGradient>
    );
  }
  return (
    <View style={[styles.ring, { backgroundColor: state === "live" ? colors.live : colors.ringSeen }]}>
      {inner}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { width: 72, alignItems: "center", gap: 7 },
  own: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#8A929B",
    backgroundColor: "#151B21",
    alignItems: "center",
    justifyContent: "center",
  },
  ring: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, padding: 2 },
  gap: {
    flex: 1,
    borderRadius: SIZE / 2,
    backgroundColor: colors.bg,
    padding: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  liveBadgeWrap: {
    position: "absolute",
    bottom: -4,
    alignSelf: "center",
    borderWidth: 2,
    borderColor: colors.bg,
    borderRadius: 6,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#E11D48",
    paddingVertical: 2.5,
    paddingHorizontal: 5,
    borderRadius: 4,
  },
  liveDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: "#FFFFFF" },
  liveText: { color: "#FFFFFF", fontSize: 8, fontFamily: fonts.display, letterSpacing: 0.6 },
  label: { fontSize: 11, fontFamily: fonts.body, color: colors.text, maxWidth: 68 },
});
