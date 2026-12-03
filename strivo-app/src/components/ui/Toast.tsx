import { colors, fonts, radii } from "@/src/theme/strivo";
import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

type Props = {
  message: string | null;
  /** Distância da base da tela; o protótipo usa 100px para ficar acima da barra. */
  bottom?: number;
};

/** Aviso curto (toast): caixa branca com texto escuro, sem interação. */
export function Toast({ message, bottom = 100 }: Props) {
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: message ? 1 : 0,
      duration: 160,
      useNativeDriver: true,
    }).start();
  }, [message, opacity]);

  if (!message) return null;

  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom }]}>
      <Animated.View
        style={[styles.toast, { opacity }]}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        <Text style={styles.text}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 90,
    paddingHorizontal: 24,
  },
  toast: {
    backgroundColor: colors.primary,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: radii.md,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  text: {
    fontFamily: fonts.bodySemibold,
    color: colors.onPrimary,
    fontSize: 13,
  },
});
