import { useEffect, useState } from "react";
import { supabase } from "./supabase";

// O bucket "posts" é privado (setup.sql, seção 6): URL pública não abre.
// As mídias são exibidas com URLs assinadas, que valem por 1 hora.
// Guardamos em cache por 50 minutos para não pedir de novo a cada render.

const BUCKET = "posts";
const EXPIRES_IN = 60 * 60;
const CACHE_MS = 50 * 60 * 1000;

const cache = new Map<string, { url: string; at: number }>();

/** Gera (ou reaproveita) URLs assinadas para vários caminhos de uma vez. */
export async function signMediaPaths(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now();
  const result: Record<string, string> = {};
  const missing: string[] = [];

  for (const p of new Set(paths.filter(Boolean))) {
    const hit = cache.get(p);
    if (hit && now - hit.at < CACHE_MS) result[p] = hit.url;
    else missing.push(p);
  }

  if (missing.length > 0) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(missing, EXPIRES_IN);
    if (error) {
      console.log("Erro ao assinar mídias:", error.message);
    } else {
      for (const item of data ?? []) {
        if (item.path && item.signedUrl) {
          cache.set(item.path, { url: item.signedUrl, at: now });
          result[item.path] = item.signedUrl;
        }
      }
    }
  }

  return result;
}

/** Mapa caminho → URL assinada para os caminhos dados, atualizado quando eles mudam. */
export function useSignedMedia(paths: string[]) {
  const key = [...new Set(paths)].sort().join("|");
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!key) return;
    let alive = true;
    signMediaPaths(key.split("|")).then((map) => {
      if (alive) setUrls((prev) => ({ ...prev, ...map }));
    });
    return () => {
      alive = false;
    };
  }, [key]);

  return urls;
}
