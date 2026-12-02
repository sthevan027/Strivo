// Categorias e subcategorias de lives do protótipo
// (design/prototype/Lives.dc.html). As cores formam a arte de cada categoria.

export type LiveCategory = {
  id: string;
  name: string;
  colors: [string, string];
  subcategories: string[];
};

export const LIVE_CATEGORIES: LiveCategory[] = [
  { id: "jogos", name: "Jogos", colors: ["#2a8a4a", "#0b1f12"], subcategories: ["GTA 6", "Fortnite", "Valorant", "Minecraft", "EA FC 26", "Free Fire"] },
  { id: "conversando", name: "Só Conversando", colors: ["#2a7fa8", "#0a1c26"], subcategories: ["Bate-papo", "Perguntas e respostas", "Reagindo", "Debates"] },
  { id: "irl", name: "IRL", colors: ["#d0702a", "#2a1208"], subcategories: ["Passeios", "Viagens", "Rotina", "Eventos"] },
  { id: "musica", name: "Música", colors: ["#a82a8a", "#260a20"], subcategories: ["Instrumental", "Canto", "DJ e sets", "Produção musical"] },
  { id: "esportes", name: "Esportes", colors: ["#c0324a", "#240a10"], subcategories: ["Futebol", "Treino e fitness", "Lutas", "Basquete e vôlei"] },
  { id: "entretenimento", name: "Entretenimento", colors: ["#7a3aa8", "#150c26"], subcategories: ["Desafios", "Séries e filmes", "Comédia", "Sorteios"] },
  { id: "podcasts", name: "Podcasts", colors: ["#3a5a9a", "#0f1424"], subcategories: ["Entrevistas", "Negócios", "Humor", "Crimes reais"] },
  { id: "educacao", name: "Educação", colors: ["#2a8a8a", "#0d1f22"], subcategories: ["Idiomas", "Estudo ao vivo", "Concursos", "Carreira"] },
  { id: "tecnologia", name: "Tecnologia", colors: ["#2a4aa8", "#0a1020"], subcategories: ["Programação", "Setup e hardware", "Inteligência artificial", "Gadgets"] },
  { id: "arte", name: "Arte e Criatividade", colors: ["#a8782a", "#241808"], subcategories: ["Desenho", "Pintura", "Artesanato", "Design e foto"] },
  { id: "culinaria", name: "Culinária", colors: ["#d99a2b", "#2a1c08"], subcategories: ["Receitas", "Confeitaria", "Churrasco", "Bebidas"] },
  { id: "ciencia", name: "Ciência", colors: ["#6a9a2a", "#142008"], subcategories: ["Astronomia", "Biologia", "Física e química", "Divulgação científica"] },
];
