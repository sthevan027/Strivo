import { colors, displayFont, radii } from "@/src/theme/strivo";
import { X } from "lucide-react-native";
import { ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Altura máxima em fração da tela (padrão 0.92, como no protótipo). */
  maxHeight?: `${number}%`;
  scrollable?: boolean;
};

/**
 * Folha inferior do Strivo: largura total, colada na base, cantos superiores
 * de 26px, título em Sora e botão redondo de fechar.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  maxHeight = "92%",
  scrollable = true,
}: Props) {
  const insets = useSafeAreaInsets();
  const Body = scrollable ? ScrollView : View;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable
          style={styles.scrim}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
        />
        <View
          style={[
            styles.sheet,
            { maxHeight, paddingBottom: Math.max(insets.bottom, 16) + 14 },
          ]}
        >
          {title ? (
            <View style={styles.header}>
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              <Pressable
                onPress={onClose}
                style={styles.close}
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                hitSlop={8}
              >
                <X size={18} color={colors.text} strokeWidth={2.2} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.handle} />
          )}
          <Body
            {...(scrollable
              ? { showsVerticalScrollIndicator: false, bounces: false }
              : {})}
          >
            {children}
          </Body>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrim,
  },
  sheet: {
    width: "100%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingTop: 8,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: -12 },
    elevation: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 10,
    paddingLeft: 22,
    paddingRight: 14,
  },
  title: {
    ...displayFont,
    flex: 1,
    color: colors.text,
    fontSize: 18,
  },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.controlAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.control,
    marginVertical: 8,
  },
});
