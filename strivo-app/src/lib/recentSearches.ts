import { storage } from "./storage";

// Buscas recentes ficam só no aparelho ("Você buscou" na tela Pesquisar).
const KEY = "strivo.recentSearches";
const MAX = 8;

export async function loadRecentSearches(): Promise<string[]> {
  try {
    const raw = await storage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => typeof x === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export async function saveRecentSearches(list: string[]) {
  try {
    await storage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    // Falhar ao salvar o histórico não deve atrapalhar a busca.
  }
}

/** Coloca o termo no topo da lista, sem repetir. */
export function pushRecent(list: string[], term: string) {
  const t = term.trim();
  if (!t) return list;
  return [t, ...list.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX);
}
