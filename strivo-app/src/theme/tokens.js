/**
 * Design tokens do Strivo (fonte: design-ref/ — "Strivo — Design do App").
 *
 * Arquivo CommonJS de propósito: é lido pelo tailwind.config.js (Node) e
 * importado pelo código TS/TSX. Altere as cores só aqui.
 */

const colors = {
  canvas: "#0C1014", // fundo das telas
  surface: {
    DEFAULT: "#151B21", // inputs, chips
    raised: "#171D23", // bottom sheets
    high: "#1B2128", // diálogos, teclado numérico
    elevated: "#262D35", // botões redondos dentro de sheets
    muted: "#2A3038", // botão desabilitado, trilhas de progresso
  },
  line: {
    DEFAULT: "#1F252B",
    sheet: "#2A3139",
    strong: "#3A424B",
  },
  fg: {
    DEFAULT: "#F5F5F5", // texto principal / botão primário
    soft: "#C3C9CE",
    muted: "#A8AFB6", // texto secundário, ícones
    subtle: "#6F777F",
  },
  brand: "#06F915", // verde da marca (logo)
  live: "#FF2D55", // AO VIVO, ações destrutivas
  danger: "#FF4D6D",
  success: "#34C759",
  warning: "#FACC15",
  link: "#3E8BFF",
};

/** Famílias carregadas em app/_layout.tsx via @expo-google-fonts. */
const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  displayBold: "Sora_700Bold",
  display: "Sora_800ExtraBold",
};

module.exports = { colors, fonts };
