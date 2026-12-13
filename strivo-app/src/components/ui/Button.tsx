import { colors, fonts, radii } from "@/src/theme/strivo";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from "react-native";

export type ButtonVariant = "primary" | "secondary" | "danger" | "link";

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** "pill" = botão arredondado das telas de estado; "block" = cantos de 14px */
  shape?: "block" | "pill";
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

const palette: Record<ButtonVariant, { bg: string; fg: string }> = {
  primary: { bg: colors.primary, fg: colors.onPrimary },
  secondary: { bg: colors.control, fg: colors.text },
  danger: { bg: colors.danger, fg: "#FFFFFF" },
  link: { bg: "transparent", fg: colors.link },
};

export function Button({
  label,
  onPress,
  variant = "primary",
  shape = "block",
  disabled,
  loading,
  style,
  accessibilityLabel,
}: Props) {
  const inactive = disabled || loading;
  const { bg, fg } = inactive && variant !== "link"
    ? { bg: colors.control, fg: colors.textDisabled }
    : palette[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === "link" ? styles.link : shape === "pill" ? styles.pill : styles.block,
        { backgroundColor: bg, opacity: pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text
          style={[
            styles.label,
            { color: fg },
            variant === "secondary" && { fontFamily: fonts.bodySemibold },
            variant === "link" && styles.linkLabel,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  block: {
    height: 48,
    borderRadius: radii.lg,
    paddingHorizontal: 18,
  },
  pill: {
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 32,
    minWidth: 200,
  },
  link: {
    height: 44,
    paddingHorizontal: 8,
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
  },
  linkLabel: {
    fontSize: 14,
  },
});
