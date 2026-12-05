"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ChatSource = "base" | "ai" | "fallback" | null;

export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  source: ChatSource;
  replyTo: number | null;
  editedAt: string | null;
  createdAt: string;
};

type Pair = { user: ChatMessage; assistant: ChatMessage };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Сервер не ответил, попробуйте ещё раз");
  return data;
}

let tempId = -1;

export function useChat(opts: { initData?: string } = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastFailed = useRef<string | null>(null);
  const headers: HeadersInit = opts.initData ? { "X-Telegram-Init-Data": opts.initData } : {};
  const headersRef = useRef(headers);
  headersRef.current = headers;

  const load = useCallback(async () => {
    try {
      const data = await request<{ messages: ChatMessage[] }>("/api/chat", {
        headers: headersRef.current,
      });
      setMessages(data.messages);
    } catch {
      // empty history is fine
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const send = useCallback(async (text: string) => {
    const content = text.trim();
    if (!content) return;
    setError(null);
    const optimistic: ChatMessage = {
      id: tempId--,
      role: "user",
      content,
      source: null,
      replyTo: null,
      editedAt: null,
      createdAt: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    setPending(true);
    try {
      const data = await request<Pair>("/api/chat", {
        method: "POST",
        body: JSON.stringify({ message: content }),
        headers: headersRef.current,
      });
      setMessages((m) => [...m.filter((x) => x.id !== optimistic.id), data.user, data.assistant]);
      lastFailed.current = null;
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
      lastFailed.current = content;
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setPending(false);
    }
  }, []);

  const edit = useCallback(
    async (id: number, text: string) => {
      const content = text.trim();
      if (!content) return;
      setError(null);
      setPending(true);
      setMessages((m) =>
        m
          .filter((x) => x.replyTo !== id)
          .map((x) => (x.id === id ? { ...x, content, editedAt: new Date().toISOString() } : x)),
      );
      try {
        const data = await request<Pair>(`/api/chat/messages/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ content }),
          headers: headersRef.current,
        });
        setMessages((m) => {
          const without = m.filter((x) => x.id !== id && x.replyTo !== id);
          const idx = m.findIndex((x) => x.id === id);
          const next = [...without];
          next.splice(Math.max(0, idx), 0, data.user, data.assistant);
          return next;
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка");
        void load();
      } finally {
        setPending(false);
      }
    },
    [load],
  );

  const remove = useCallback(
    async (id: number) => {
      setError(null);
      const snapshot = messages;
      setMessages((m) => m.filter((x) => x.id !== id && x.replyTo !== id));
      try {
        await request<{ deletedIds: number[] }>(`/api/chat/messages/${id}`, {
          method: "DELETE",
          headers: headersRef.current,
        });
      } catch (e) {
        setMessages(snapshot);
        setError(e instanceof Error ? e.message : "Ошибка");
      }
    },
    [messages],
  );

  const reset = useCallback(async () => {
    setError(null);
    setMessages([]);
    try {
      await request("/api/chat", { method: "DELETE", headers: headersRef.current });
    } catch {
      // ignore
    }
  }, []);

  const retry = useCallback(() => {
    if (lastFailed.current) void send(lastFailed.current);
  }, [send]);

  return { messages, loaded, pending, error, send, edit, remove, reset, retry };
}
