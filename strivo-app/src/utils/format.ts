/** Formatações de exibição usadas nas telas (pt-BR). */

/** 950 → "950" · 12_400 → "12,4 mil" · 1_250_000 → "1,2 mi". */
export function formatCount(value: number): string {
  if (value < 1000) return String(value);
  const [divisor, suffix] = value < 1_000_000 ? [1000, "mil"] : [1_000_000, "mi"];
  const short = Math.floor((value / divisor) * 10) / 10;
  return `${short.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${suffix}`;
}

/** Tempo relativo curto: "agora", "há 5 min", "há 2 h", "há 3 d", "12 de mar.". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const seconds = Math.max(0, (now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return "agora";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `há ${days} d`;
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

/** Iniciais para o avatar sem foto: "Marina Dev" → "MD", "nath.games" → "NG". */
export function initials(label: string): string {
  const parts = label
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const second = parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] ?? "";
  return (first + second).toUpperCase();
}

/** Tons terrosos do design, escolhidos de forma estável pelo id do usuário. */
const AVATAR_TONES = ["#7A3A2A", "#2E3F7A", "#6B2F55", "#6B5321", "#2F5E57", "#5A3A7A"];

export function avatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}
