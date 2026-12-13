-- ============================================================
-- STRIVO — 003: apoios (Pix) dos espectadores para os criadores
-- Rode DEPOIS do setup.sql e do 002_social.sql. Idempotente.
--
-- Modelo: divisão na hora do pagamento (split). O dinheiro vai direto
-- do espectador para a subconta do criador no provedor de pagamento;
-- o Strivo nunca guarda saldo de terceiros. Este banco só registra os
-- apoios e seus estados.
--
-- Quem muda o quê:
--   app (usuário logado)  → pede conta de recebimento e cria apoio pendente
--   servidor (service_role, via Edge Function) → ativa contas, anexa a
--     cobrança Pix do provedor e marca apoios como pagos ou devolvidos
-- ============================================================


-- ------------------------------------------------------------
-- 12. CONFIGURAÇÃO DOS APOIOS (uma linha só)
-- ------------------------------------------------------------

create table if not exists public.support_settings (
  id                    bool        primary key default true check (id),
  platform_fee_bps      int         not null default 500   check (platform_fee_bps between 0 and 5000), -- 500 = 5%
  min_amount_cents      int         not null default 500   check (min_amount_cents >= 100),             -- R$ 5,00
  max_amount_cents      int         not null default 100000,                                            -- R$ 1.000,00
  daily_max_cents       int         not null default 200000,                                            -- R$ 2.000,00 por apoiador
  max_pending_per_hour  int         not null default 10,
  pending_ttl_minutes   int         not null default 30,
  updated_at            timestamptz not null default now(),
  check (max_amount_cents >= min_amount_cents)
);
insert into public.support_settings (id) values (true) on conflict (id) do nothing;

alter table public.support_settings enable row level security;
drop policy if exists "read support settings" on public.support_settings;
create policy "read support settings" on public.support_settings for select using (true);
revoke insert, update, delete on public.support_settings from anon, authenticated;


-- ------------------------------------------------------------
-- 13. CONTAS DE RECEBIMENTO DOS CRIADORES
-- ------------------------------------------------------------
-- Dados pessoais e bancários ficam no provedor (subconta), não aqui.

create table if not exists public.creator_payout_accounts (
  user_id             uuid        primary key references public.user_profile(id) on delete cascade,
  status              text        not null default 'pending' check (status in ('pending', 'active', 'disabled')),
  provider            text,
  provider_account_id text,
  -- Confirmado pelo servidor após a verificação de identidade do provedor.
  -- Enquanto o advogado não define o caso de 16–17 anos, só maiores recebem.
  holder_is_adult     bool        not null default false,
  disabled_reason     text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (status <> 'active' or (holder_is_adult and provider is not null and provider_account_id is not null))
);
create unique index if not exists creator_payout_provider_idx
  on public.creator_payout_accounts(provider, provider_account_id) where provider_account_id is not null;

alter table public.creator_payout_accounts enable row level security;
drop policy if exists "read own payout account" on public.creator_payout_accounts;
create policy "read own payout account" on public.creator_payout_accounts for select using (auth.uid() = user_id);
revoke insert, update, delete on public.creator_payout_accounts from anon, authenticated;


-- ------------------------------------------------------------
-- 14. APOIOS
-- ------------------------------------------------------------

create table if not exists public.supports (
  id                   uuid        primary key default gen_random_uuid(),
  -- Se a conta for apagada, o registro financeiro fica, sem identificar a pessoa.
  supporter_id         uuid        references public.user_profile(id) on delete set null,
  creator_id           uuid        references public.user_profile(id) on delete set null,
  live_id              uuid        references public.lives(id) on delete set null,
  amount_cents         int         not null check (amount_cents > 0),
  platform_fee_cents   int         not null check (platform_fee_cents >= 0),
  creator_amount_cents int         not null check (creator_amount_cents >= 0),
  message              text        check (message is null or char_length(message) <= 200),
  status               text        not null default 'pending'
                                   check (status in ('pending', 'paid', 'expired', 'failed', 'refunded')),
  provider             text,
  provider_charge_id   text,
  pix_copy_paste       text,
  pix_qr_image         text,
  expires_at           timestamptz not null,
  paid_at              timestamptz,
  refunded_at          timestamptz,
  created_at           timestamptz not null default now(),
  check (supporter_id <> creator_id),
  check (platform_fee_cents + creator_amount_cents = amount_cents)
);
create unique index if not exists supports_provider_charge_idx
  on public.supports(provider, provider_charge_id) where provider_charge_id is not null;
create index if not exists supports_creator_idx   on public.supports(creator_id, created_at desc);
create index if not exists supports_supporter_idx on public.supports(supporter_id, created_at desc);
create index if not exists supports_live_idx      on public.supports(live_id, paid_at desc) where status = 'paid';

alter table public.supports enable row level security;

drop policy if exists "read own sent supports"     on public.supports;
drop policy if exists "read own received supports" on public.supports;
drop policy if exists "read paid live supports"    on public.supports;

create policy "read own sent supports"
  on public.supports for select using (auth.uid() = supporter_id);

-- O criador vê o que recebeu (pagos e devolvidos), não as tentativas.
create policy "read own received supports"
  on public.supports for select using (auth.uid() = creator_id and status in ('paid', 'refunded'));

-- Apoios pagos numa live são públicos (aparecem no chat).
create policy "read paid live supports"
  on public.supports for select using (status = 'paid' and live_id is not null);

-- Escrita só pelas funções abaixo.
revoke insert, update, delete on public.supports from anon, authenticated;


-- ------------------------------------------------------------
-- 15. FUNÇÕES DO APP (usuário logado)
-- ------------------------------------------------------------

-- Pede para receber apoios. A conta nasce pendente; o servidor ativa
-- depois que a subconta do provedor for aprovada.
create or replace function public.request_payout_account()
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  v_status text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.creator_payout_accounts (user_id) values (auth.uid())
  on conflict (user_id) do nothing;
  select status into v_status from public.creator_payout_accounts where user_id = auth.uid();
  return v_status;
end;
$$;

-- Se um criador pode receber apoios (para o app mostrar ou esconder o botão),
-- sem expor os dados da conta de recebimento.
create or replace function public.can_receive_supports(p_creator uuid)
returns bool
language sql stable
security definer set search_path = public
as $$
  select exists (select 1 from public.creator_payout_accounts where user_id = p_creator and status = 'active');
$$;

-- Cria um apoio pendente, com as regras de valor, limite e taxa.
-- A cobrança Pix é anexada depois pelo servidor (attach_support_charge).
create or replace function public.create_support(
  p_creator      uuid,
  p_amount_cents int,
  p_message      text default null,
  p_live_id      uuid default null
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_me     uuid := auth.uid();
  cfg      public.support_settings;
  v_fee    int;
  v_today  bigint;
  v_recent int;
  v_id     uuid;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_creator = v_me then raise exception 'cannot support yourself'; end if;

  select * into cfg from public.support_settings where id;

  if p_amount_cents is null or p_amount_cents < cfg.min_amount_cents then
    raise exception 'amount below minimum';
  end if;
  if p_amount_cents > cfg.max_amount_cents then
    raise exception 'amount above maximum';
  end if;
  if p_message is not null and char_length(p_message) > 200 then
    raise exception 'message too long';
  end if;

  if not exists (select 1 from public.creator_payout_accounts where user_id = p_creator and status = 'active') then
    raise exception 'creator cannot receive supports';
  end if;

  if p_live_id is not null and not exists (
    select 1 from public.lives where id = p_live_id and streamer_id = p_creator and status = 'live'
  ) then
    raise exception 'live not found';
  end if;

  -- Limite diário (pagos + pendentes ainda válidos) e excesso de tentativas.
  select coalesce(sum(amount_cents), 0) into v_today
  from public.supports
  where supporter_id = v_me
    and created_at > now() - interval '24 hours'
    and (status = 'paid' or (status = 'pending' and expires_at > now()));
  if v_today + p_amount_cents > cfg.daily_max_cents then
    raise exception 'daily limit reached';
  end if;

  -- Conta toda tentativa não paga da última hora (inclusive as que expiraram),
  -- para ninguém gerar cobranças sem parar deixando-as vencer.
  select count(*) into v_recent
  from public.supports
  where supporter_id = v_me and status in ('pending', 'expired', 'failed') and created_at > now() - interval '1 hour';
  if v_recent >= cfg.max_pending_per_hour then
    raise exception 'too many pending supports';
  end if;

  -- Arredonda a taxa para baixo: o centavo que sobra fica com o criador.
  v_fee := floor(p_amount_cents::numeric * cfg.platform_fee_bps / 10000);

  insert into public.supports (
    supporter_id, creator_id, live_id, amount_cents, platform_fee_cents, creator_amount_cents,
    message, expires_at
  ) values (
    v_me, p_creator, p_live_id, p_amount_cents, v_fee, p_amount_cents - v_fee,
    nullif(btrim(p_message), ''), now() + make_interval(mins => cfg.pending_ttl_minutes)
  ) returning id into v_id;

  return v_id;
end;
$$;

-- Apoios pagos de uma live, para o chat (com nome e avatar de quem apoiou).
create or replace function public.get_live_supports(p_live_id uuid, p_limit int default 50)
returns table (
  id           uuid,
  amount_cents int,
  message      text,
  paid_at      timestamptz,
  supporter    json
)
language sql stable
security definer set search_path = public
as $$
  select s.id, s.amount_cents, s.message, s.paid_at,
         json_build_object('id', up.id, 'name', coalesce(up.username, up.name), 'avatar', up.avatar)
  from public.supports s
  join public.user_profile up on up.id = s.supporter_id
  where s.live_id = p_live_id and s.status = 'paid'
  order by s.paid_at desc
  limit least(greatest(p_limit, 1), 200);
$$;

-- Resumo de ganhos do criador logado num período (aba Ganhos do Studio).
create or replace function public.get_creator_earnings(p_from timestamptz, p_to timestamptz default now())
returns table (
  supports_count    bigint,
  gross_cents       bigint,
  platform_fee_cents bigint,
  net_cents         bigint,
  refunded_cents    bigint
)
language sql stable
security definer set search_path = public
as $$
  select
    count(*) filter (where status = 'paid'),
    coalesce(sum(amount_cents) filter (where status = 'paid'), 0),
    coalesce(sum(platform_fee_cents) filter (where status = 'paid'), 0),
    coalesce(sum(creator_amount_cents) filter (where status = 'paid'), 0),
    coalesce(sum(creator_amount_cents) filter (where status = 'refunded'), 0)
  from public.supports
  where creator_id = auth.uid()
    and coalesce(paid_at, created_at) >= p_from
    and coalesce(paid_at, created_at) < p_to;
$$;


-- ------------------------------------------------------------
-- 16. FUNÇÕES DO SERVIDOR (só service_role)
-- ------------------------------------------------------------

-- Ativa (ou desativa) a conta de recebimento depois da resposta do provedor.
create or replace function public.set_payout_account(
  p_user        uuid,
  p_status      text,
  p_provider    text,
  p_account_id  text,
  p_is_adult    bool,
  p_reason      text default null
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.creator_payout_accounts (user_id, status, provider, provider_account_id, holder_is_adult, disabled_reason, updated_at)
  values (p_user, p_status, p_provider, p_account_id, p_is_adult, p_reason, now())
  on conflict (user_id) do update set
    status = excluded.status,
    provider = excluded.provider,
    provider_account_id = excluded.provider_account_id,
    holder_is_adult = excluded.holder_is_adult,
    disabled_reason = excluded.disabled_reason,
    updated_at = now();
end;
$$;

-- Guarda a cobrança Pix criada no provedor para um apoio pendente.
create or replace function public.attach_support_charge(
  p_support_id  uuid,
  p_provider    text,
  p_charge_id   text,
  p_copy_paste  text,
  p_qr_image    text,
  p_expires_at  timestamptz default null
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.supports
  set provider = p_provider,
      provider_charge_id = p_charge_id,
      pix_copy_paste = p_copy_paste,
      pix_qr_image = p_qr_image,
      expires_at = coalesce(p_expires_at, expires_at)
  where id = p_support_id and status = 'pending' and provider_charge_id is null;
  if not found then raise exception 'support not pending or already has a charge'; end if;
end;
$$;

-- Aviso de pagamento do provedor. Idempotente: o mesmo aviso duas vezes
-- não muda nada. Devolve o novo status (ou o atual, se já tratado).
create or replace function public.mark_support_paid(p_provider text, p_charge_id text, p_paid_at timestamptz default now())
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  v_status text;
begin
  update public.supports
  set status = 'paid', paid_at = coalesce(p_paid_at, now()), pix_copy_paste = null, pix_qr_image = null
  where provider = p_provider and provider_charge_id = p_charge_id and status in ('pending', 'expired')
  returning status into v_status;
  if v_status is null then
    select status into v_status from public.supports where provider = p_provider and provider_charge_id = p_charge_id;
    if v_status is null then raise exception 'charge not found'; end if;
  end if;
  return v_status;
end;
$$;

-- Devolução (por exemplo, MED do Pix em caso de golpe).
create or replace function public.mark_support_refunded(p_provider text, p_charge_id text)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  v_status text;
begin
  update public.supports
  set status = 'refunded', refunded_at = now()
  where provider = p_provider and provider_charge_id = p_charge_id and status = 'paid'
  returning status into v_status;
  if v_status is null then
    select status into v_status from public.supports where provider = p_provider and provider_charge_id = p_charge_id;
    if v_status is null then raise exception 'charge not found'; end if;
  end if;
  return v_status;
end;
$$;

-- Expira pendentes vencidos (rodar periodicamente, por exemplo com pg_cron).
create or replace function public.expire_pending_supports()
returns int
language sql
security definer set search_path = public
as $$
  with done as (
    update public.supports
    set status = 'expired', pix_copy_paste = null, pix_qr_image = null
    where status = 'pending' and expires_at <= now()
    returning 1
  )
  select count(*)::int from done;
$$;

-- As funções do servidor não podem ser chamadas pelo app.
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.set_payout_account(uuid, text, text, text, bool, text)',
    'public.attach_support_charge(uuid, text, text, text, text, timestamptz)',
    'public.mark_support_paid(text, text, timestamptz)',
    'public.mark_support_refunded(text, text)',
    'public.expire_pending_supports()'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', fn);
    end if;
  end loop;
end $$;


-- Apoios em tempo real (chat da live e aviso ao criador).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'supports'
     ) then
    alter publication supabase_realtime add table public.supports;
  end if;
end $$;
