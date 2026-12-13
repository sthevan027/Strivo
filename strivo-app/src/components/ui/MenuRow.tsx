import { colors, fonts, radii } from "@/src/theme/strivo";
import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  /** Ação destrutiva: texto vermelho. */
  danger?: boolean;
};

/** Linha de menu das folhas inferiores: ícone em caixa arredondada + texto. */
export function MenuRow({ icon, label, onPress, danger }: Props) {
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button">
      <View style={styles.icon}>{icon}</View>
      <Text style={[styles.text, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { height: 58, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16 },
  icon: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, color: colors.text, fontFamily: fonts.bodyMedium, fontSize: 15 },
});
