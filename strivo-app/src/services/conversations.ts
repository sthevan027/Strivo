// Conversas e mensagens.
//
// Ainda não existem tabelas de conversas/mensagens no Supabase (próxima fase).
// Até lá, este módulo guarda as conversas em memória: elas funcionam durante a
// sessão e somem ao fechar o app. As telas usam só as funções daqui, então a
// troca pelo backend real fica concentrada neste arquivo.

import { useSyncExternalStore } from "react";

export type Peer = { id: string; name: string; avatar: string | null };

export type Message = {
  id: string;
  mine: boolean;
  text: string;
  at: number;
  edited?: boolean;
  replyTo?: { who: string; text: string };
  reaction?: string;
};

export type Conversation = {
  id: string;
  peer: Peer;
  unread: boolean;
  messages: Message[];
  updatedAt: number;
};

let conversations: Conversation[] = [];
const listeners = new Set<() => void>();

function emit(next: Conversation[]) {
  conversations = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => conversations;

/** Lista de conversas, da mais recente para a mais antiga. */
export function useConversations() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useConversation(id: string | undefined) {
  const list = useConversations();
  return list.find((c) => c.id === id);
}

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function update(id: string, fn: (c: Conversation) => Conversation) {
  emit(
    conversations
      .map((c) => (c.id === id ? fn(c) : c))
      .sort((a, b) => b.updatedAt - a.updatedAt),
  );
}

/** Abre a conversa com alguém, criando uma nova se ainda não existir. */
export function openConversationWith(peer: Peer): string {
  const existing = conversations.find((c) => c.peer.id === peer.id);
  if (existing) return existing.id;
  const conv: Conversation = { id: uid(), peer, unread: false, messages: [], updatedAt: Date.now() };
  emit([conv, ...conversations]);
  return conv.id;
}

export function sendMessage(id: string, text: string, replyTo?: Message["replyTo"]) {
  const msg: Message = { id: uid(), mine: true, text, at: Date.now(), replyTo };
  update(id, (c) => ({ ...c, messages: [...c.messages, msg], updatedAt: msg.at }));
}

export function editMessage(id: string, messageId: string, text: string) {
  update(id, (c) => ({
    ...c,
    messages: c.messages.map((m) => (m.id === messageId ? { ...m, text, edited: true } : m)),
  }));
}

export function deleteMessage(id: string, messageId: string) {
  update(id, (c) => ({ ...c, messages: c.messages.filter((m) => m.id !== messageId) }));
}

export function reactToMessage(id: string, messageId: string, emoji: string) {
  update(id, (c) => ({
    ...c,
    messages: c.messages.map((m) =>
      m.id === messageId ? { ...m, reaction: m.reaction === emoji ? undefined : emoji } : m,
    ),
  }));
}

export function markRead(ids: string[]) {
  emit(conversations.map((c) => (ids.includes(c.id) ? { ...c, unread: false } : c)));
}

export function markAllRead() {
  emit(conversations.map((c) => ({ ...c, unread: false })));
}

export function deleteConversations(ids: string[]) {
  emit(conversations.filter((c) => !ids.includes(c.id)));
}

/** "17:42" hoje, "Ontem" ou "02/12". */
export function formatWhen(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export function lastPreview(c: Conversation) {
  const last = c.messages[c.messages.length - 1];
  if (!last) return "Diga oi 👋";
  return last.mine ? `Você: ${last.text}` : last.text;
}
