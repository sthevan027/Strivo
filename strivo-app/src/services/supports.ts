import { supabase } from "../lib/supabase";

// Apoios por Pix (supabase/003_supports.sql + Edge Functions).
// O dinheiro vai direto para a conta do criador no provedor de pagamento;
// o Strivo fica só com a taxa. Aqui o app cria o apoio, mostra o Pix,
// acompanha o pagamento e lista apoios e ganhos.

export type SupportStatus = "pending" | "paid" | "expired" | "failed" | "refunded";
export type PayoutStatus = "none" | "pending" | "active" | "disabled";

export type SupportSettings = {
  feePercent: number;
  minCents: number;
  maxCents: number;
};

export type PixCharge = {
  supportId: string;
  pixCopyPaste: string;
  pixQrImage: string | null;
  expiresAt: string;
};

export type LiveSupport = {
  id: string;
  amountCents: number;
  message: string | null;
  paidAt: string;
  supporter: { id: string; name: string; avatar: string | null };
};

export type CreatorEarnings = {
  supportsCount: number;
  grossCents: number;
  feeCents: number;
  netCents: number;
  refundedCents: number;
};

export type SupportErrorCode =
  | "not_authenticated"
  | "cannot_support_yourself"
  | "amount_below_minimum"
  | "amount_above_maximum"
  | "message_too_long"
  | "creator_cannot_receive_supports"
  | "live_not_found"
  | "daily_limit_reached"
  | "too_many_pending_supports"
  | "provider_failed"
  | "unknown";

const ERROR_MESSAGES: Record<SupportErrorCode, string> = {
  not_authenticated: "Entre na sua conta para apoiar.",
  cannot_support_yourself: "Você não pode apoiar a si mesmo.",
  amount_below_minimum: "O valor está abaixo do mínimo.",
  amount_above_maximum: "O valor está acima do máximo.",
  message_too_long: "A mensagem pode ter até 200 caracteres.",
  creator_cannot_receive_supports: "Este criador ainda não recebe apoios.",
  live_not_found: "Esta live já terminou.",
  daily_limit_reached: "Você atingiu o limite diário de apoios.",
  too_many_pending_supports: "Muitas tentativas seguidas. Tente de novo em alguns minutos.",
  provider_failed: "Não foi possível gerar o Pix agora. Tente de novo.",
  unknown: "Não foi possível concluir o apoio.",
};

export class SupportError extends Error {
  code: SupportErrorCode;
  constructor(code: SupportErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.code = code;
  }
}

/** 1990 → "R$ 19,90" */
export function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "19,90" ou "19.9" → 1990; null se não for um valor válido. */
export function parseBRL(text: string): number | null {
  const clean = text.replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!clean) return null;
  const value = Math.round(Number(clean) * 100);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function fetchSupportSettings(): Promise<SupportSettings> {
  const { data } = await supabase
    .from("support_settings")
    .select("platform_fee_bps, min_amount_cents, max_amount_cents")
    .single();
  return {
    feePercent: (data?.platform_fee_bps ?? 500) / 100,
    minCents: data?.min_amount_cents ?? 500,
    maxCents: data?.max_amount_cents ?? 100000,
  };
}

/** Se o criador pode receber apoios agora (para mostrar ou esconder o botão). */
export async function canReceiveSupports(creatorId: string): Promise<boolean> {
  const { data } = await supabase.rpc("can_receive_supports", { p_creator: creatorId });
  return data === true;
}

/** Situação da conta de recebimento do usuário logado. */
export async function fetchMyPayoutStatus(): Promise<PayoutStatus> {
  const { data } = await supabase.from("creator_payout_accounts").select("status").maybeSingle();
  return (data?.status as PayoutStatus) ?? "none";
}

/** Pede para receber apoios; a ativação vem depois da verificação do provedor. */
export async function requestPayoutAccount(): Promise<PayoutStatus> {
  const { data, error } = await supabase.rpc("request_payout_account");
  if (error) throw error;
  return data as PayoutStatus;
}

/** Cria o apoio e a cobrança Pix. Lança SupportError com mensagem pronta para o usuário. */
export async function createSupport(input: {
  creatorId: string;
  amountCents: number;
  message?: string;
  liveId?: string | null;
}): Promise<PixCharge> {
  const { data, error } = await supabase.functions.invoke("create-support-charge", {
    body: {
      creatorId: input.creatorId,
      amountCents: input.amountCents,
      message: input.message?.trim() || null,
      liveId: input.liveId ?? null,
    },
  });
  if (error) {
    let code: SupportErrorCode = "unknown";
    try {
      const body = await (error as any).context?.json?.();
      if (body?.error && body.error in ERROR_MESSAGES) code = body.error;
    } catch {}
    throw new SupportError(code);
  }
  return data as PixCharge;
}

/** Avisa quando o apoio muda de estado (pago, expirado...). Devolve a função para parar. */
export function watchSupport(supportId: string, onStatus: (status: SupportStatus) => void) {
  const channel = supabase
    .channel(`support:${supportId}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "supports", filter: `id=eq.${supportId}` },
      (payload) => onStatus((payload.new as any).status),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export async function fetchSupportStatus(supportId: string): Promise<SupportStatus | null> {
  const { data } = await supabase.from("supports").select("status").eq("id", supportId).maybeSingle();
  return (data?.status as SupportStatus) ?? null;
}

function mapLiveSupport(r: any): LiveSupport {
  return { id: r.id, amountCents: r.amount_cents, message: r.message, paidAt: r.paid_at, supporter: r.supporter };
}

export async function fetchLiveSupports(liveId: string, limit = 50): Promise<LiveSupport[]> {
  const { data, error } = await supabase.rpc("get_live_supports", { p_live_id: liveId, p_limit: limit });
  if (error) {
    console.log("Erro get_live_supports:", error.message);
    return [];
  }
  return ((data ?? []) as any[]).map(mapLiveSupport);
}

/**
 * Apoios pagos aparecendo no chat da live em tempo real.
 * O evento do Realtime não traz nome e avatar, então busca a lista de novo.
 */
export function watchLiveSupports(liveId: string, onNew: (supports: LiveSupport[]) => void) {
  const channel = supabase
    .channel(`live-supports:${liveId}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "supports", filter: `live_id=eq.${liveId}` },
      async (payload) => {
        if ((payload.new as any).status === "paid") onNew(await fetchLiveSupports(liveId));
      },
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

/** Ganhos do criador logado no período (padrão: últimos 30 dias). */
export async function fetchMyEarnings(from?: Date, to?: Date): Promise<CreatorEarnings> {
  const since = from ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const { data, error } = await supabase.rpc("get_creator_earnings", {
    p_from: since.toISOString(),
    ...(to ? { p_to: to.toISOString() } : {}),
  });
  if (error) throw error;
  const r = ((data ?? []) as any[])[0] ?? {};
  return {
    supportsCount: Number(r.supports_count ?? 0),
    grossCents: Number(r.gross_cents ?? 0),
    feeCents: Number(r.platform_fee_cents ?? 0),
    netCents: Number(r.net_cents ?? 0),
    refundedCents: Number(r.refunded_cents ?? 0),
  };
}

/** Extrato do criador logado: apoios recebidos, mais recentes primeiro. */
export async function fetchMyReceivedSupports(limit = 50) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await supabase
    .from("supports")
    .select("id, amount_cents, creator_amount_cents, message, status, paid_at, refunded_at, live_id")
    .eq("creator_id", auth.user.id)
    .order("paid_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id as string,
    amountCents: r.amount_cents as number,
    netCents: r.creator_amount_cents as number,
    message: r.message as string | null,
    status: r.status as SupportStatus,
    paidAt: r.paid_at as string | null,
    refundedAt: r.refunded_at as string | null,
    liveId: r.live_id as string | null,
  }));
}
