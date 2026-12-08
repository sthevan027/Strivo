import { supabase } from "../lib/supabase";

/** Regras de username: 3–30 caracteres, letras minúsculas, números, "." e "_". */
export const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;

/** Normaliza o que o usuário digita: sem espaços, minúsculo, só caracteres aceitos. */
export function normalizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s/g, "")
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 30);
}

/**
 * Consulta a view pública (legível por anon) — `user_profile` tem RLS
 * restrito ao dono. Lança erro se a consulta falhar, para a tela poder
 * diferenciar "em uso" de "não deu para verificar".
 */
export async function isUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_profile_public")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (error) throw error;
  return !data;
}

export const INTEREST_OPTIONS = [
  "Jogos",
  "Música",
  "Esportes",
  "Culinária",
  "Só conversando",
  "Tecnologia",
  "Arte e criatividade",
  "Ciência",
  "Podcasts",
  "Educação",
  "IRL",
  "Entretenimento",
  "Humor",
  "Cinema e séries",
] as const;

/**
 * Guarda os interesses no user_metadata do Supabase Auth (não há coluna
 * no schema ainda). Quando o feed passar a usá-los, migrar para tabela.
 */
export async function saveInterests(interests: string[]): Promise<void> {
  const { error } = await supabase.auth.updateUser({ data: { interests } });
  if (error) throw error;
}
