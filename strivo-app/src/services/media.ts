import { supabase } from "../lib/supabase";

/** Bucket privado das publicações (ver supabase/setup.sql, seção Storage). */
const BUCKET = "posts";
const TTL_SECONDS = 60 * 60;
/** Renova antes de expirar para não entregar URL vencida a uma tela aberta. */
const CACHE_MS = (TTL_SECONDS - 5 * 60) * 1000;

const cache = new Map<string, { url: string; until: number }>();

/**
 * Gera (em lote) URLs assinadas para caminhos do bucket `posts`, com cache
 * em memória. Caminhos que falharem simplesmente ficam fora do resultado.
 */
export async function getSignedUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now();
  const result: Record<string, string> = {};
  const missing: string[] = [];

  for (const path of new Set(paths)) {
    const hit = cache.get(path);
    if (hit && hit.until > now) result[path] = hit.url;
    else missing.push(path);
  }

  if (missing.length > 0) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(missing, TTL_SECONDS);
    if (error) {
      console.warn("Falha ao assinar URLs de mídia:", error.message);
    }
    for (const item of data ?? []) {
      if (item.signedUrl && item.path) {
        cache.set(item.path, { url: item.signedUrl, until: now + CACHE_MS });
        result[item.path] = item.signedUrl;
      }
    }
  }

  return result;
}
