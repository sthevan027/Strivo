import { colors, fonts } from "@/src/theme/tokens";
import { Eye, EyeOff, type LucideIcon } from "lucide-react-native";
import { forwardRef, useState, type ReactNode } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { AppText } from "./text";

interface TextFieldProps extends TextInputProps {
  /** Ícone à esquerda (estilo "filled", usado no login/cadastro). */
  icon?: LucideIcon;
  /**
   * Rótulo acima do valor dentro da caixa (estilo "outlined", usado em
   * Recuperar senha). Quando presente, a caixa ganha borda.
   */
  label?: string;
  /** Campo de senha com botão de mostrar/ocultar. */
  password?: boolean;
  /** Destaca a borda (campo em foco/ativo) no estilo "outlined". */
  highlighted?: boolean;
  /** Conteúdo extra à direita (ex.: selo de disponível). */
  right?: ReactNode;
}

export const TextField = forwardRef<TextInput, TextFieldProps>(
  function TextField(
    { icon: Icon, label, password, highlighted, right, style, ...inputProps },
    ref,
  ) {
    const [visible, setVisible] = useState(false);
    const outlined = !!label;

    const toggle = password ? (
      <Pressable
        onPress={() => setVisible((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={visible ? "Ocultar senha" : "Mostrar senha"}
        hitSlop={6}
        className="h-10 w-10 items-center justify-center"
      >
        {visible ? (
          <EyeOff size={20} color={colors.fg.muted} strokeWidth={2} />
        ) : (
          <Eye size={20} color={colors.fg.muted} strokeWidth={2} />
        )}
      </Pressable>
    ) : null;

    const input = (
      <TextInput
        ref={ref}
        placeholderTextColor={colors.fg.subtle}
        selectionColor={colors.brand}
        secureTextEntry={password && !visible}
        autoCorrect={false}
        accessibilityLabel={label ?? inputProps.placeholder}
        className="text-fg"
        style={[
          { fontFamily: fonts.regular, fontSize: 15, padding: 0 },
          outlined ? { marginTop: 1 } : { flex: 1, minWidth: 0 },
          style,
        ]}
        {...inputProps}
      />
    );

    if (outlined) {
      return (
        <View
          className="h-[58px] flex-row items-center gap-2 rounded-2xl pl-4 pr-2"
          style={{
            borderWidth: 1.5,
            borderColor: highlighted ? colors.fg.DEFAULT : colors.line.strong,
          }}
        >
          <View className="min-w-0 flex-1">
            <AppText className="text-[12px] text-fg-muted">{label}</AppText>
            {input}
          </View>
          {toggle}
          {right}
        </View>
      );
    }

    return (
      <View className="h-14 flex-row items-center gap-3 rounded-[14px] bg-surface pl-4 pr-1.5">
        {Icon && <Icon size={20} color={colors.fg.muted} strokeWidth={1.8} />}
        {input}
        {toggle}
        {right}
      </View>
    );
  },
);
