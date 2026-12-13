// POST /functions/v1/payment-webhook
// Endereço que o provedor chama quando um Pix é pago ou devolvido.
// Publicar com verificação de JWT desligada (o provedor não tem sessão):
//   supabase functions deploy payment-webhook --no-verify-jwt
// A autenticidade vem do token/assinatura do provedor (parseWebhook).
import { createClient } from "npm:@supabase/supabase-js@2";
import { getProvider } from "../_shared/payments.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });

  const provider = getProvider();
  let event;
  try {
    event = await provider.parseWebhook(req);
  } catch (e) {
    console.warn("webhook recusado:", (e as Error).message);
    return new Response("unauthorized", { status: 401 });
  }
  if (event.type === "ignored") return new Response("ignored", { status: 200 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } =
    event.type === "paid"
      ? await db.rpc("mark_support_paid", {
          p_provider: provider.name,
          p_charge_id: event.chargeId,
          p_paid_at: event.paidAt?.toISOString() ?? null,
        })
      : await db.rpc("mark_support_refunded", { p_provider: provider.name, p_charge_id: event.chargeId });

  if (error) {
    // Cobrança desconhecida: responde 200 para o provedor não repetir para sempre.
    if (error.message.includes("charge not found")) return new Response("unknown charge", { status: 200 });
    console.error("falha ao registrar aviso:", error.message);
    return new Response("error", { status: 500 }); // o provedor tenta de novo
  }
  return new Response(JSON.stringify({ status: data }), { headers: { "Content-Type": "application/json" } });
});
