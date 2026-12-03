// Conversas e mensagens (supabase/002_social.sql, seção 10), com Realtime.
//
// O módulo guarda um cache compartilhado (lista de conversas e mensagens de
// cada conversa aberta). As telas leem pelos hooks; as funções de escrita
// gravam no banco e atualizam o cache. Mensagens novas chegam pelo Realtime.

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "../lib/supabase";

export type Peer = { id: string; name: string; avatar: string | null };

export type Message = {
  id: string;
  mine: boolean;
  text: string;
  at: number;
  edited?: boolean;
  replyToId?: string | null;
  replyTo?: { who: string; text: string };
  reaction?: string;
};

export type Conversation = {
  id: string;
  peer: Peer;
  unread: boolean;
  muted: boolean;
  lastBody: string | null;
  lastMine: boolean;
  hasMessages: boolean;
  updatedAt: number;
  /** Só preenchido para conversas abertas (useConversation). */
  messages: Message[];
};

type State = { list: Conversation[]; loaded: boolean; messages: Record<string, Message[]> };

let state: State = { list: [], loaded: false, messages: {} };
const listeners = new Set<() => void>();
let channel: RealtimeChannel | null = null;
let channelUsers = 0;
let reloadTimer: ReturnType<typeof setTimeout> | null = null;

function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;

async function myId() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

// ---- Leitura ---------------------------------------------------------------

export async function loadConversations() {
  const { data, error } = await supabase.rpc("get_conversations");
  if (error) {
    console.log("Erro get_conversations:", error.message);
    setState({ loaded: true });
    return;
  }
  const me = await myId();
  const list: Conversation[] = (data ?? []).map((r: any) => ({
    id: r.id,
    peer: r.peer,
    unread: !!r.unread,
    muted: !!r.muted,
    lastBody: r.last_body,
    lastMine: r.last_sender_id === me,
    hasMessages: !!r.has_messages,
    updatedAt: new Date(r.last_message_at).getTime(),
    messages: state.messages[r.id] ?? [],
  }));
  setState({ list, loaded: true });
}

async function loadMessages(conversationId: string) {
  const [{ data: rows, error }, me] = await Promise.all([
    supabase
      .from("messages")
      .select("id, sender_id, body, reply_to, created_at, edited_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(500),
    myId(),
  ]);
  if (error) {
    console.log("Erro mensagens:", error.message);
    return;
  }
  const ids = (rows ?? []).map((m) => m.id);
  const { data: reactions } = ids.length
    ? await supabase.from("message_reactions").select("message_id, user_id, emoji").in("message_id", ids)
    : { data: [] as { message_id: string; user_id: string; emoji: string }[] };

  const peerName = state.list.find((c) => c.id === conversationId)?.peer.name ?? "";
  const byId = new Map((rows ?? []).map((m) => [m.id, m]));
  const messages: Message[] = (rows ?? []).map((m) => {
    const replied = m.reply_to ? byId.get(m.reply_to) : undefined;
    const mineReaction = reactions?.find((r) => r.message_id === m.id && r.user_id === me);
    const anyReaction = reactions?.find((r) => r.message_id === m.id);
    return {
      id: m.id,
      mine: m.sender_id === me,
      text: m.body,
      at: new Date(m.created_at).getTime(),
      edited: !!m.edited_at,
      replyToId: m.reply_to,
      replyTo: replied
        ? { who: replied.sender_id === me ? "você" : peerName, text: replied.body }
        : undefined,
      reaction: (mineReaction ?? anyReaction)?.emoji,
    };
  });
  setState({ messages: { ...state.messages, [conversationId]: messages } });
}

// Uma assinatura Realtime compartilhada entre as telas abertas.
function ensureChannel() {
  channelUsers += 1;
  if (channel) return;
  channel = supabase
    .channel("strivo-messages")
    .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (payload) => {
      const row = (payload.new ?? payload.old) as { conversation_id?: string } | undefined;
      scheduleRefresh(row?.conversation_id);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, () => {
      Object.keys(state.messages).forEach((id) => loadMessages(id));
    })
    .subscribe();
}

function releaseChannel() {
  channelUsers -= 1;
  if (channelUsers <= 0 && channel) {
    supabase.removeChannel(channel);
    channel = null;
    channelUsers = 0;
  }
}

function scheduleRefresh(conversationId?: string) {
  if (conversationId && state.messages[conversationId]) loadMessages(conversationId);
  if (reloadTimer) clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => loadConversations(), 300);
}

/** Lista de conversas, da mais recente para a mais antiga. */
export function useConversations() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    loadConversations();
    ensureChannel();
    return releaseChannel;
  }, []);
  return snap.list.map((c) => ({ ...c, messages: snap.messages[c.id] ?? [] }));
}

/** Uma conversa com as mensagens. `undefined` enquanto carrega ou se não existir. */
export function useConversation(id: string | undefined) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    if (!id) return;
    const run = async () => {
      if (!state.list.some((c) => c.id === id)) await loadConversations();
      await loadMessages(id);
      markRead([id]);
    };
    run();
    ensureChannel();
    return releaseChannel;
  }, [id]);

  const conv = snap.list.find((c) => c.id === id);
  return {
    conversation: conv ? { ...conv, messages: snap.messages[conv.id] ?? [] } : undefined,
    loading: !snap.loaded || (!!conv && !snap.messages[conv.id]),
  };
}

// ---- Escrita ---------------------------------------------------------------

/** Abre a conversa com alguém, criando uma nova se ainda não existir. */
export async function openConversationWith(peer: Peer): Promise<string> {
  const { data, error } = await supabase.rpc("get_or_create_dm", { p_other: peer.id });
  if (error) throw error;
  const id = data as string;
  if (!state.list.some((c) => c.id === id)) {
    const conv: Conversation = {
      id,
      peer,
      unread: false,
      muted: false,
      lastBody: null,
      lastMine: false,
      hasMessages: false,
      updatedAt: Date.now(),
      messages: [],
    };
    setState({ list: [conv, ...state.list] });
  }
  return id;
}

export async function sendMessage(conversationId: string, text: string, replyToId?: string | null) {
  const me = await myId();
  if (!me) throw new Error("not authenticated");
  const { error } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, sender_id: me, body: text.trim(), reply_to: replyToId ?? null });
  if (error) throw error;
  await loadMessages(conversationId);
  scheduleRefresh();
}

export async function editMessage(conversationId: string, messageId: string, text: string) {
  const { error } = await supabase
    .from("messages")
    .update({ body: text.trim(), edited_at: new Date().toISOString() })
    .eq("id", messageId);
  if (error) throw error;
  await loadMessages(conversationId);
}

export async function deleteMessage(conversationId: string, messageId: string) {
  const { error } = await supabase.from("messages").delete().eq("id", messageId);
  if (error) throw error;
  await loadMessages(conversationId);
  scheduleRefresh();
}

/** Reagir com o mesmo emoji de novo remove a reação. */
export async function reactToMessage(conversationId: string, messageId: string, emoji: string) {
  const me = await myId();
  if (!me) throw new Error("not authenticated");
  const current = state.messages[conversationId]?.find((m) => m.id === messageId);
  const { error } =
    current?.reaction === emoji
      ? await supabase.from("message_reactions").delete().eq("message_id", messageId).eq("user_id", me)
      : await supabase
          .from("message_reactions")
          .upsert({ message_id: messageId, user_id: me, emoji }, { onConflict: "message_id,user_id" });
  if (error) throw error;
  await loadMessages(conversationId);
}

async function updateMembership(ids: string[], patch: Record<string, unknown>) {
  const me = await myId();
  if (!me || ids.length === 0) return;
  const { error } = await supabase
    .from("conversation_members")
    .update(patch)
    .eq("user_id", me)
    .in("conversation_id", ids);
  if (error) throw error;
}

export async function markRead(ids: string[]) {
  setState({ list: state.list.map((c) => (ids.includes(c.id) ? { ...c, unread: false } : c)) });
  await updateMembership(ids, { last_read_at: new Date().toISOString() }).catch((e) =>
    console.log("Erro marcar como lida:", e.message),
  );
}

export async function markAllRead() {
  await markRead(state.list.map((c) => c.id));
}

/** "Excluir conversa": esconde só para mim até chegar uma mensagem nova. */
export async function deleteConversations(ids: string[]) {
  const before = state.list;
  setState({ list: state.list.filter((c) => !ids.includes(c.id)) });
  try {
    await updateMembership(ids, { hidden_at: new Date().toISOString() });
  } catch (e) {
    setState({ list: before });
    throw e;
  }
}

export async function setMuted(conversationId: string, muted: boolean) {
  await updateMembership([conversationId], { muted });
  await loadConversations();
}

// ---- Formatação ------------------------------------------------------------

/** "17:42" hoje, "Ontem" ou "02/12". */
export function formatWhen(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export function lastPreview(c: Conversation) {
  if (!c.hasMessages || !c.lastBody) return "Diga oi 👋";
  return c.lastMine ? `Você: ${c.lastBody}` : c.lastBody;
}
