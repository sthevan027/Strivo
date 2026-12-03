// Lives em andamento.
//
// Ainda não existe tabela de lives nem serviço de streaming no backend
// (Fase 5 do plano). Por isso a busca devolve uma lista vazia, e as telas
// mostram o estado "nenhuma live agora". Quando o backend existir, só esta
// função precisa mudar.

export type LiveStream = {
  id: string;
  title: string;
  streamer: { id: string; name: string; avatar: string | null };
  categoryId: string;
  subcategory: string;
  tags: string[];
  viewers: number;
  thumbnailUrl: string | null;
};

export async function fetchLiveStreams(): Promise<LiveStream[]> {
  return [];
}

/** 12400 → "12,4 mil", como no protótipo. */
export function formatViewers(n: number) {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return `${(k >= 100 ? Math.round(k) : Math.round(k * 10) / 10).toString().replace(".", ",")} mil`;
}
