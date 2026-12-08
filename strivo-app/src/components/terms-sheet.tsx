import { ScrollView, View } from "react-native";
import { BottomSheet } from "./ui/bottom-sheet";
import { Button } from "./ui/button";
import { AppText } from "./ui/text";

const SECTIONS = [
  {
    title: "1. Sua conta",
    body: "Você é responsável por manter sua senha em segurança e por tudo o que acontece na sua conta do Strivo.",
  },
  {
    title: "2. Conteúdo e lives",
    body: "Você mantém os direitos sobre o que publica. Conteúdo violento, de ódio ou que viole direitos de terceiros pode ser removido.",
  },
  {
    title: "3. Privacidade",
    body: "Usamos seus dados para mostrar conteúdo relevante e proteger a comunidade. Você pode baixar ou apagar seus dados nas configurações.",
  },
  {
    title: "4. Presentes e pagamentos",
    body: "Presentes enviados em lives não são reembolsáveis. Criadores recebem parte do valor, conforme as regras de monetização.",
  },
];

export function TermsSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Termos e Política de Privacidade"
      maxHeight="88%"
    >
      <ScrollView style={{ maxHeight: 330 }}>
        {SECTIONS.map((s) => (
          <View key={s.title} className="px-6 pb-3.5">
            <AppText weight="bold" className="mb-1 text-[14px]">
              {s.title}
            </AppText>
            <AppText className="text-[13px] leading-[19.5px] text-fg-soft">
              {s.body}
            </AppText>
          </View>
        ))}
      </ScrollView>
      <View className="px-5 pt-1.5">
        <Button title="Entendi" onPress={onClose} height={50} />
      </View>
    </BottomSheet>
  );
}
