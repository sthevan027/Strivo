// POST /functions/v1/create-support-charge
// Corpo: { creatorId, amountCents, message?, liveId? }
// Cria o apoio (com as regras do banco) e a cobrança Pix com divisão no
// provedor. Devolve o Pix copia e cola para o app mostrar.
import { createClient } from "npm:@supabase/supabase-js@2";
import { getProvider } from "../_shared/payments.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Mensagens do banco → código estável para o app traduzir.
const KNOWN_ERRORS = [
  "not authenticated",
  "cannot support yourself",
  "amount below minimum",
  "amount above maximum",
  "message too long",
  "creator cannot receive supports",
  "live not found",
  "daily limit reached",
  "too many pending supports",
];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  // Cliente com a sessão do usuário: create_support aplica as regras como ele.
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  // Cliente do servidor: só para o que o app não pode fazer.
  const asServer = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  let body: { creatorId?: string; amountCents?: number; message?: string | null; liveId?: string | null };
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  if (!body.creatorId || !Number.isInteger(body.amountCents)) return json({ error: "invalid_body" }, 400);

  const { data: supportId, error } = await asUser.rpc("create_support", {
    p_creator: body.creatorId,
    p_amount_cents: body.amountCents,
    p_message: body.message ?? null,
    p_live_id: body.liveId ?? null,
  });
  if (error) {
    const code = KNOWN_ERRORS.find((m) => error.message.includes(m));
    return json({ error: code ? code.replaceAll(" ", "_") : "create_failed" }, code ? 400 : 500);
  }

  const { data: support, error: readError } = await asServer
    .from("supports")
    .select("id, amount_cents, creator_amount_cents, expires_at, creator_id")
    .eq("id", supportId)
    .single();
  const { data: account } = await asServer
    .from("creator_payout_accounts")
    .select("provider_account_id")
    .eq("user_id", support?.creator_id ?? "")
    .single();
  if (readError || !support || !account?.provider_account_id) return json({ error: "create_failed" }, 500);

  const provider = getProvider();
  try {
    const charge = await provider.createCharge({
      supportId: support.id,
      amountCents: support.amount_cents,
      creatorAmountCents: support.creator_amount_cents,
      creatorAccountId: account.provider_account_id,
      description: "Apoio no Strivo",
      expiresAt: new Date(support.expires_at),
    });
    const { error: attachError } = await asServer.rpc("attach_support_charge", {
      p_support_id: support.id,
      p_provider: provider.name,
      p_charge_id: charge.chargeId,
      p_copy_paste: charge.pixCopyPaste,
      p_qr_image: charge.pixQrImage,
      p_expires_at: charge.expiresAt?.toISOString() ?? null,
    });
    if (attachError) throw attachError;

    return json({
      supportId: support.id,
      pixCopyPaste: charge.pixCopyPaste,
      pixQrImage: charge.pixQrImage,
      expiresAt: (charge.expiresAt ?? new Date(support.expires_at)).toISOString(),
    });
  } catch (e) {
    console.error("falha ao criar cobrança:", e);
    // Sem cobrança, o apoio pendente não serve para nada.
    await asServer.from("supports").update({ status: "failed" }).eq("id", support.id).eq("status", "pending");
    return json({ error: "provider_failed" }, 502);
  }
});
