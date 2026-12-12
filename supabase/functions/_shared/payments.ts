// Ligação com o provedor de pagamento (Pix com divisão / split).
//
// Cada provedor (Asaas, Pagar.me, Mercado Pago...) implementa a mesma
// interface. Enquanto o provedor não é escolhido, roda o "sandbox", que
// gera um Pix de mentira e aceita avisos de pagamento assinados com o
// token de webhook — suficiente para testar o fluxo inteiro no app.
//
// Variáveis de ambiente (Supabase → Edge Functions → Secrets):
//   PAYMENT_PROVIDER        sandbox (padrão) | asaas | ...
//   PAYMENT_WEBHOOK_TOKEN   segredo que o provedor envia em cada aviso
//   PAYMENT_API_KEY         chave da API do provedor (não usada no sandbox)

export type ChargeRequest = {
  supportId: string;
  amountCents: number;
  /** Parte do criador, que o provedor manda direto para a subconta dele. */
  creatorAmountCents: number;
  creatorAccountId: string;
  description: string;
  expiresAt: Date;
};

export type Charge = {
  chargeId: string;
  pixCopyPaste: string;
  /** Imagem do QR Code (data URL ou endereço), se o provedor fornecer. */
  pixQrImage: string | null;
  expiresAt: Date | null;
};

export type WebhookEvent =
  | { type: "paid"; chargeId: string; paidAt: Date | null }
  | { type: "refunded"; chargeId: string }
  | { type: "ignored" };

export interface PaymentProvider {
  name: string;
  createCharge(req: ChargeRequest): Promise<Charge>;
  /** Valida a origem do aviso e traduz para um evento nosso. Lança erro se não for autêntico. */
  parseWebhook(req: Request): Promise<WebhookEvent>;
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function checkWebhookToken(received: string | null) {
  const expected = Deno.env.get("PAYMENT_WEBHOOK_TOKEN");
  if (!expected) throw new Error("PAYMENT_WEBHOOK_TOKEN não configurado");
  if (!received || !timingSafeEqual(received, expected)) throw new Error("webhook não autenticado");
}

// ------------------------------------------------------------------
// Sandbox: sem dinheiro de verdade.
// Para simular o pagamento:
//   curl -X POST <url>/functions/v1/payment-webhook \
//     -H "x-webhook-token: $PAYMENT_WEBHOOK_TOKEN" \
//     -d '{"event":"paid","chargeId":"sbx_..."}'
// ------------------------------------------------------------------
const sandbox: PaymentProvider = {
  name: "sandbox",
  async createCharge(req) {
    const chargeId = `sbx_${crypto.randomUUID()}`;
    const value = (req.amountCents / 100).toFixed(2);
    return {
      chargeId,
      pixCopyPaste: `SANDBOX-PIX|${chargeId}|R$${value}|criador:${req.creatorAccountId}:${req.creatorAmountCents}`,
      pixQrImage: null,
      expiresAt: req.expiresAt,
    };
  },
  async parseWebhook(req) {
    checkWebhookToken(req.headers.get("x-webhook-token"));
    const body = await req.json();
    if (typeof body?.chargeId !== "string") return { type: "ignored" };
    if (body.event === "paid") return { type: "paid", chargeId: body.chargeId, paidAt: null };
    if (body.event === "refunded") return { type: "refunded", chargeId: body.chargeId };
    return { type: "ignored" };
  },
};

const providers: Record<string, PaymentProvider> = { sandbox };

export function getProvider(): PaymentProvider {
  const name = Deno.env.get("PAYMENT_PROVIDER") ?? "sandbox";
  const provider = providers[name];
  if (!provider) throw new Error(`provedor de pagamento desconhecido: ${name}`);
  return provider;
}
