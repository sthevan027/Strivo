-- ============================================================
-- STRIVO — 002: curtidas, comentários, stories, conversas e lives
-- Rode DEPOIS do setup.sql, no SQL Editor do Supabase.
-- O script é idempotente: pode ser executado de novo sem erro.
-- ============================================================


-- ------------------------------------------------------------
-- 7. CURTIDAS
-- ------------------------------------------------------------

create table if not exists public.post_likes (
  post_id    bigint      not null references public.posts(id) on delete cascade,
  user_id    uuid        not null references public.user_profile(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_likes_user_idx on public.post_likes(user_id);

alter table public.post_likes enable row level security;

drop policy if exists "read likes"   on public.post_likes;
drop policy if exists "like post"    on public.post_likes;
drop policy if exists "unlike post"  on public.post_likes;

create policy "read likes"
  on public.post_likes for select using (true);

create policy "like post"
  on public.post_likes for insert with check (auth.uid() = user_id);

create policy "unlike post"
  on public.post_likes for delete using (auth.uid() = user_id);


-- ------------------------------------------------------------
-- 8. COMENTÁRIOS
-- ------------------------------------------------------------

create table if not exists public.post_comments (
  id         bigint      generated always as identity primary key,
  post_id    bigint      not null references public.posts(id) on delete cascade,
  author_id  uuid        not null references public.user_profile(id) on delete cascade,
  parent_id  bigint      references public.post_comments(id) on delete cascade,
  body       text        not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  edited_at  timestamptz
);
create index if not exists post_comments_post_idx on public.post_comments(post_id, created_at);

alter table public.post_comments enable row level security;

drop policy if exists "read comments"       on public.post_comments;
drop policy if exists "insert own comment"  on public.post_comments;
drop policy if exists "update own comment"  on public.post_comments;
drop policy if exists "delete comment"      on public.post_comments;

create policy "read comments"
  on public.post_comments for select using (true);

create policy "insert own comment"
  on public.post_comments for insert with check (auth.uid() = author_id);

create policy "update own comment"
  on public.post_comments for update
  using (auth.uid() = author_id) with check (auth.uid() = author_id);

-- Quem comentou ou o dono do post pode apagar.
create policy "delete comment"
  on public.post_comments for delete using (
    auth.uid() = author_id
    or exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  );

-- Na edição só o texto muda (não dá para mover o comentário de post).
revoke update on public.post_comments from anon, authenticated;
grant update (body, edited_at) on public.post_comments to authenticated;


-- Comentários de um post com o autor (nome e avatar vêm de user_profile,
-- que o RLS restringe ao dono — por isso security definer).
create or replace function public.get_comments(p_post_id bigint)
returns table (
  id         bigint,
  parent_id  bigint,
  body       text,
  created_at timestamptz,
  edited_at  timestamptz,
  author     json
)
language sql stable
security definer set search_path = public
as $$
  select
    c.id, c.parent_id, c.body, c.created_at, c.edited_at,
    json_build_object('id', up.id, 'name', coalesce(up.username, up.name), 'avatar', up.avatar)
  from public.post_comments c
  join public.user_profile up on up.id = c.author_id
  where c.post_id = p_post_id
  order by c.created_at asc
  limit 500;
$$;


-- Curtidas e comentários de vários posts de uma vez, e se eu curti.
create or replace function public.get_post_stats(p_post_ids bigint[])
returns table (
  post_id       bigint,
  like_count    bigint,
  comment_count bigint,
  liked_by_me   bool
)
language sql stable
security definer set search_path = public
as $$
  select
    p.id,
    (select count(*) from public.post_likes l where l.post_id = p.id),
    (select count(*) from public.post_comments c where c.post_id = p.id),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid())
  from public.posts p
  where p.id = any(p_post_ids);
$$;


-- ------------------------------------------------------------
-- 9. STORIES (somem depois de 24 horas)
-- ------------------------------------------------------------

create table if not exists public.stories (
  id         bigint      generated always as identity primary key,
  author_id  uuid        not null references public.user_profile(id) on delete cascade,
  media_id   bigint      not null references public.media(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists stories_author_idx on public.stories(author_id, expires_at desc);

create table if not exists public.story_views (
  story_id  bigint      not null references public.stories(id) on delete cascade,
  viewer_id uuid        not null references public.user_profile(id) on delete cascade,
  seen_at   timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

alter table public.stories     enable row level security;
alter table public.story_views enable row level security;

drop policy if exists "read active stories"  on public.stories;
drop policy if exists "insert own story"     on public.stories;
drop policy if exists "delete own story"     on public.stories;
drop policy if exists "mark story seen"      on public.story_views;
drop policy if exists "read story views"     on public.story_views;

create policy "read active stories"
  on public.stories for select using (expires_at > now() or author_id = auth.uid());

-- Só dá para publicar storie com mídia própria.
create policy "insert own story"
  on public.stories for insert with check (
    auth.uid() = author_id
    and exists (select 1 from public.media m where m.id = media_id and m.owner_id = auth.uid())
  );

create policy "delete own story"
  on public.stories for delete using (auth.uid() = author_id);

create policy "mark story seen"
  on public.story_views for insert with check (auth.uid() = viewer_id);

-- Quem viu enxerga a própria visualização; o autor enxerga quem viu.
create policy "read story views"
  on public.story_views for select using (
    auth.uid() = viewer_id
    or exists (select 1 from public.stories s where s.id = story_id and s.author_id = auth.uid())
  );


-- Barra de stories do Início: eu e quem eu sigo, com storie ativo.
-- Quem tem storie não visto vem primeiro.
create or replace function public.get_story_bar()
returns table (
  author_id  uuid,
  name       text,
  avatar     text,
  latest_at  timestamptz,
  has_unseen bool,
  is_me      bool
)
language sql stable
security definer set search_path = public
as $$
  select
    up.id,
    coalesce(up.username, up.name),
    up.avatar,
    max(s.created_at),
    bool_or(not exists (
      select 1 from public.story_views v where v.story_id = s.id and v.viewer_id = auth.uid()
    )),
    up.id = auth.uid()
  from public.stories s
  join public.user_profile up on up.id = s.author_id
  where s.expires_at > now()
    and (
      s.author_id = auth.uid()
      or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = s.author_id)
    )
  group by up.id
  order by (up.id = auth.uid()) desc, 5 desc, 4 desc
  limit 50;
$$;


-- ------------------------------------------------------------
-- 10. CONVERSAS E MENSAGENS
-- ------------------------------------------------------------

create table if not exists public.conversations (
  id              uuid        primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid        not null references public.conversations(id) on delete cascade,
  user_id         uuid        not null references public.user_profile(id) on delete cascade,
  joined_at       timestamptz not null default now(),
  last_read_at    timestamptz not null default now(),
  muted           bool        not null default false,
  -- "Excluir conversa" esconde só para mim; uma mensagem nova reaparece.
  hidden_at       timestamptz,
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members(user_id);

create table if not exists public.messages (
  id              uuid        primary key default gen_random_uuid(),
  conversation_id uuid        not null references public.conversations(id) on delete cascade,
  sender_id       uuid        not null references public.user_profile(id) on delete cascade,
  body            text        not null check (char_length(btrim(body)) between 1 and 4000),
  reply_to        uuid        references public.messages(id) on delete set null,
  created_at      timestamptz not null default now(),
  edited_at       timestamptz
);
create index if not exists messages_conversation_idx on public.messages(conversation_id, created_at);

create table if not exists public.message_reactions (
  message_id uuid        not null references public.messages(id) on delete cascade,
  user_id    uuid        not null references public.user_profile(id) on delete cascade,
  emoji      text        not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- Usada pelas políticas: security definer para não cair em recursão de RLS.
create or replace function public.is_conversation_member(p_conversation_id uuid)
returns bool
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid()
  );
$$;

alter table public.conversations        enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages             enable row level security;
alter table public.message_reactions    enable row level security;

drop policy if exists "read my conversations"   on public.conversations;
drop policy if exists "read members"             on public.conversation_members;
drop policy if exists "update my membership"     on public.conversation_members;
drop policy if exists "read messages"            on public.messages;
drop policy if exists "send message"             on public.messages;
drop policy if exists "edit own message"         on public.messages;
drop policy if exists "delete own message"       on public.messages;
drop policy if exists "read reactions"           on public.message_reactions;
drop policy if exists "react"                    on public.message_reactions;
drop policy if exists "change own reaction"      on public.message_reactions;
drop policy if exists "remove own reaction"      on public.message_reactions;

-- Conversas e membros são criados só pela RPC get_or_create_dm.
create policy "read my conversations"
  on public.conversations for select using (public.is_conversation_member(id));

create policy "read members"
  on public.conversation_members for select using (public.is_conversation_member(conversation_id));

create policy "update my membership"
  on public.conversation_members for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke insert, update, delete on public.conversations, public.conversation_members from anon, authenticated;
grant update (last_read_at, muted, hidden_at) on public.conversation_members to authenticated;

create policy "read messages"
  on public.messages for select using (public.is_conversation_member(conversation_id));

create policy "send message"
  on public.messages for insert with check (
    auth.uid() = sender_id and public.is_conversation_member(conversation_id)
  );

create policy "edit own message"
  on public.messages for update
  using (auth.uid() = sender_id) with check (auth.uid() = sender_id);

create policy "delete own message"
  on public.messages for delete using (auth.uid() = sender_id);

revoke update on public.messages from anon, authenticated;
grant update (body, edited_at) on public.messages to authenticated;

create policy "read reactions"
  on public.message_reactions for select using (
    exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id))
  );

create policy "react"
  on public.message_reactions for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id))
  );

create policy "change own reaction"
  on public.message_reactions for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "remove own reaction"
  on public.message_reactions for delete using (auth.uid() = user_id);

revoke update on public.message_reactions from anon, authenticated;
grant update (emoji) on public.message_reactions to authenticated;


-- Mensagem nova: atualiza a conversa e a reabre para quem tinha escondido.
create or replace function public.on_message_inserted()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_members set hidden_at = null
    where conversation_id = new.conversation_id and hidden_at is not null;
  -- Quem envia já leu a própria mensagem.
  update public.conversation_members set last_read_at = new.created_at
    where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end;
$$;

drop trigger if exists messages_after_insert on public.messages;
create trigger messages_after_insert
  after insert on public.messages
  for each row execute procedure public.on_message_inserted();


-- Abre a conversa 1:1 com alguém (cria se ainda não existir).
create or replace function public.get_or_create_dm(p_other uuid)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_me   uuid := auth.uid();
  v_conv uuid;
begin
  if v_me is null then
    raise exception 'not authenticated';
  end if;
  if p_other is null or p_other = v_me then
    raise exception 'invalid recipient';
  end if;
  if not exists (select 1 from public.user_profile where id = p_other) then
    raise exception 'recipient not found';
  end if;

  select cm.conversation_id into v_conv
  from public.conversation_members cm
  join public.conversation_members other
    on other.conversation_id = cm.conversation_id and other.user_id = p_other
  where cm.user_id = v_me
    and (select count(*) from public.conversation_members x where x.conversation_id = cm.conversation_id) = 2
  limit 1;

  if v_conv is null then
    insert into public.conversations default values returning id into v_conv;
    insert into public.conversation_members (conversation_id, user_id) values (v_conv, v_me), (v_conv, p_other);
  else
    update public.conversation_members set hidden_at = null
      where conversation_id = v_conv and user_id = v_me;
  end if;

  return v_conv;
end;
$$;


-- Lista de conversas da aba Conversas.
create or replace function public.get_conversations()
returns table (
  id              uuid,
  peer            json,
  last_body       text,
  last_sender_id  uuid,
  last_message_at timestamptz,
  has_messages    bool,
  unread          bool,
  muted           bool
)
language sql stable
security definer set search_path = public
as $$
  select
    c.id,
    json_build_object('id', up.id, 'name', coalesce(up.username, up.name), 'avatar', up.avatar),
    lm.body,
    lm.sender_id,
    c.last_message_at,
    lm.id is not null,
    lm.id is not null and lm.sender_id <> auth.uid() and lm.created_at > me.last_read_at,
    me.muted
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  join public.conversation_members other
    on other.conversation_id = c.id and other.user_id <> me.user_id
  join public.user_profile up on up.id = other.user_id
  left join lateral (
    select m.id, m.body, m.sender_id, m.created_at
    from public.messages m
    where m.conversation_id = c.id
    order by m.created_at desc
    limit 1
  ) lm on true
  where me.user_id = auth.uid()
    and (me.hidden_at is null or me.hidden_at < c.last_message_at)
  order by c.last_message_at desc
  limit 200;
$$;


-- Mensagens em tempo real (Realtime do Supabase).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reactions'
    ) then
      alter publication supabase_realtime add table public.message_reactions;
    end if;
  end if;
end $$;


-- ------------------------------------------------------------
-- 11. LIVES (metadados; o vídeo ao vivo depende do serviço de streaming)
-- ------------------------------------------------------------

create table if not exists public.lives (
  id             uuid        primary key default gen_random_uuid(),
  streamer_id    uuid        not null references public.user_profile(id) on delete cascade,
  title          text        not null check (char_length(btrim(title)) between 1 and 120),
  category_id    text        not null,
  subcategory    text,
  tags           text[]      not null default '{}',
  orientation    text        not null default 'vertical' check (orientation in ('vertical', 'horizontal')),
  audience       text        not null default 'everyone' check (audience in ('everyone', 'followers')),
  status         text        not null default 'live' check (status in ('live', 'ended')),
  viewer_count   int         not null default 0 check (viewer_count >= 0),
  thumbnail_path text,
  started_at     timestamptz not null default now(),
  ended_at       timestamptz
);
create index if not exists lives_status_viewers_idx on public.lives(status, viewer_count desc);
-- No máximo uma live em andamento por pessoa.
create unique index if not exists lives_one_active_per_streamer on public.lives(streamer_id) where status = 'live';

alter table public.lives enable row level security;

drop policy if exists "read lives"       on public.lives;
drop policy if exists "start own live"   on public.lives;
drop policy if exists "update own live"  on public.lives;

-- Live "só seguidores" aparece só para quem segue (e para o dono).
create policy "read lives"
  on public.lives for select using (
    audience = 'everyone'
    or streamer_id = auth.uid()
    or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = streamer_id)
  );

create policy "start own live"
  on public.lives for insert with check (auth.uid() = streamer_id and status = 'live' and viewer_count = 0);

create policy "update own live"
  on public.lives for update
  using (auth.uid() = streamer_id) with check (auth.uid() = streamer_id);

-- O contador de espectadores é do servidor, não do app.
revoke update on public.lives from anon, authenticated;
grant update (title, category_id, subcategory, tags, orientation, audience, status, thumbnail_path, ended_at)
  on public.lives to authenticated;


-- Moderadores de live (handoff, seção 8): convite com estados.
create table if not exists public.live_moderators (
  streamer_id  uuid        not null references public.user_profile(id) on delete cascade,
  moderator_id uuid        not null references public.user_profile(id) on delete cascade,
  status       text        not null default 'invited'
                           check (status in ('invited', 'accepted', 'declined', 'removed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (streamer_id, moderator_id),
  check (streamer_id <> moderator_id)
);

alter table public.live_moderators enable row level security;

drop policy if exists "read own moderation" on public.live_moderators;

create policy "read own moderation"
  on public.live_moderators for select using (auth.uid() in (streamer_id, moderator_id));

-- Escrita só pelas RPCs abaixo, que controlam as mudanças de estado.
revoke insert, update, delete on public.live_moderators from anon, authenticated;

create or replace function public.invite_moderator(p_moderator uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_moderator = auth.uid() then raise exception 'cannot moderate yourself'; end if;
  insert into public.live_moderators (streamer_id, moderator_id, status)
  values (auth.uid(), p_moderator, 'invited')
  on conflict (streamer_id, moderator_id)
  do update set status = 'invited', updated_at = now()
  where public.live_moderators.status in ('declined', 'removed');
end;
$$;

create or replace function public.respond_moderator_invite(p_streamer uuid, p_accept bool)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.live_moderators
  set status = case when p_accept then 'accepted' else 'declined' end, updated_at = now()
  where streamer_id = p_streamer and moderator_id = auth.uid() and status = 'invited';
  if not found then raise exception 'invite not found'; end if;
end;
$$;

create or replace function public.remove_moderator(p_moderator uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.live_moderators
  set status = 'removed', updated_at = now()
  where streamer_id = auth.uid() and moderator_id = p_moderator and status in ('invited', 'accepted');
  if not found then raise exception 'moderator not found'; end if;
end;
$$;


-- Categorias de live que a pessoa segue (aba Lives → Seguir categoria).
create table if not exists public.category_follows (
  user_id     uuid        not null references public.user_profile(id) on delete cascade,
  category_id text        not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, category_id)
);

alter table public.category_follows enable row level security;

drop policy if exists "read own category follows" on public.category_follows;
drop policy if exists "follow category"           on public.category_follows;
drop policy if exists "unfollow category"         on public.category_follows;

create policy "read own category follows"
  on public.category_follows for select using (auth.uid() = user_id);

create policy "follow category"
  on public.category_follows for insert with check (auth.uid() = user_id);

create policy "unfollow category"
  on public.category_follows for delete using (auth.uid() = user_id);


-- Lives em andamento com o streamer (nome e avatar via security definer,
-- respeitando a mesma regra de audiência da política "read lives").
create or replace function public.get_live_streams()
returns table (
  id             uuid,
  title          text,
  category_id    text,
  subcategory    text,
  tags           text[],
  orientation    text,
  viewer_count   int,
  thumbnail_path text,
  started_at     timestamptz,
  streamer       json
)
language sql stable
security definer set search_path = public
as $$
  select
    l.id, l.title, l.category_id, l.subcategory, l.tags, l.orientation,
    l.viewer_count, l.thumbnail_path, l.started_at,
    json_build_object('id', up.id, 'name', coalesce(up.username, up.name), 'avatar', up.avatar)
  from public.lives l
  join public.user_profile up on up.id = l.streamer_id
  where l.status = 'live'
    and (
      l.audience = 'everyone'
      or l.streamer_id = auth.uid()
      or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = l.streamer_id)
    )
  order by l.viewer_count desc, l.started_at desc
  limit 200;
$$;
