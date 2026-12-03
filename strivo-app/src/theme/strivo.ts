// Tema Strivo — origem: canvas "Strivo — Design do App" (handoff de 30/11/2026).
// Fonte de verdade das telas: design/prototype/*.dc.html na raiz do repositório.
//
// Regras de cor do handoff:
// - Somente modo escuro, visual limpo e com pouco neon.
// - Botão principal branco com texto escuro.
// - Vermelho só para ao vivo, curtidas e ações destrutivas.
// - Azul para ações de texto (links).
// - Verde da marca só no ponto do logo e no selo de verificado.

export const colors = {
  // Fundos e superfícies
  bg: "#0C1014",
  surface: "#171D23", // folhas inferiores
  surfaceAlt: "#1B2128", // caixas de confirmação, bolha recebida
  card: "#1C2228",
  input: "#222830",
  control: "#2A3038", // botões secundários, ícones em caixa
  controlAlt: "#262D35", // botão fechar das folhas
  border: "#2A3139",
  divider: "#1F252B",
  scrim: "rgba(0,0,0,0.66)",
  scrimStrong: "rgba(0,0,0,0.72)",

  // Ações
  primary: "#F5F5F5",
  onPrimary: "#0C1014",
  live: "#FF2D55",
  danger: "#FF2D55",
  link: "#3E8BFF",
  success: "#34C759",
  warning: "#FACC15",
  brand: "#53FC18",

  // Texto
  text: "#F5F5F5",
  textStrong: "#FFFFFF",
  prose: "#F5F5F5",
  textMuted: "#A8AFB6",
  textDim: "#8A9199",
  textDisabled: "#6F777F",

  // Conversas
  bubbleIn: "#1B2128",
  bubbleOut: "#F2F4F5",
  bubbleOutText: "#0C1014",

  // Anéis de storie
  ringSeen: "#6B737C",
  ringNew: ["#2F80FF", "#22D3EE", "#3DEBA8"] as const,

  // Legado do tema "Feed 3". Mantidos para as telas que ainda não foram
  // refeitas: o destaque passou a ser o branco do botão principal.
  accent: "#F5F5F5",
  accentSoft: "#A8AFB6",
};

export const radii = {
  xs: 8,
  sm: 10,
  md: 12,
  lg: 14,
  xl: 16,
  xxl: 18,
  dialog: 22,
  sheet: 26,
  pill: 999,
};

export const fonts = {
  display: "Sora_800ExtraBold",
  displayBold: "Sora_700Bold",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemibold: "Inter_600SemiBold",
  bodyBold: "Inter_700Bold",
};

// Títulos em Sora.
export const displayFont = {
  fontFamily: fonts.display,
  letterSpacing: -0.2,
};

export const tabBar = {
  height: 78,
  iconSize: 26,
};
