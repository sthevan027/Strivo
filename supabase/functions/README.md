# Edge Functions — apoios por Pix

Modelo: **divisão na hora do pagamento (split)**. O provedor de pagamento manda a parte do criador direto para a subconta dele e a taxa (5%) para o Strivo. O Strivo não guarda saldo de terceiros; o banco só registra os apoios (`supabase/003_supports.sql`).

| Função | Quem chama | O que faz |
|---|---|---|
| `create-support-charge` | App (usuário logado) | Cria o apoio com as regras do banco e a cobrança Pix no provedor; devolve o Pix copia e cola |
| `payment-webhook` | Provedor | Marca o apoio como pago ou devolvido (idempotente) |

## Fluxo

1. O criador pede para receber apoios (`request_payout_account`) → conta `pending`.
2. O servidor cria a subconta no provedor e, aprovada a identidade de um maior de idade, chama `set_payout_account(..., 'active', ...)`.
3. O espectador apoia → `create-support-charge` → Pix com divisão.
4. O provedor avisa o pagamento → `payment-webhook` → `mark_support_paid` → o apoio aparece no chat da live (Realtime) e nos ganhos do criador.
5. `expire_pending_supports()` expira Pix não pagos (agendar com pg_cron a cada 5 minutos).

## Publicar

```sh
supabase secrets set PAYMENT_PROVIDER=sandbox PAYMENT_WEBHOOK_TOKEN=<segredo-longo>
supabase functions deploy create-support-charge
supabase functions deploy payment-webhook --no-verify-jwt
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` já existem nas funções.

## Provedor de teste (sandbox)

Gera um Pix falso. Para simular o pagamento:

```sh
curl -X POST https://<projeto>.supabase.co/functions/v1/payment-webhook \
  -H "x-webhook-token: <segredo>" -H "Content-Type: application/json" \
  -d '{"event":"paid","chargeId":"sbx_..."}'
```

## Ligar um provedor real

Implementar `PaymentProvider` em `_shared/payments.ts` (criar cobrança Pix com split e validar o aviso do provedor), registrar em `providers` e trocar `PAYMENT_PROVIDER`. Nada no app ou no banco muda.

## Pendências fora do código

- Escolher o provedor (depende do CNPJ).
- Advogado: criadores de 16–17 anos podem receber? Até lá, só maiores (`holder_is_adult`).
- Termos de uso: devolução por MED, imposto do criador, valor mínimo (R$ 5).
