"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const SPEECH_LANG = "ru-RU";

type Status = "idle" | "listening" | "unsupported" | "denied" | "error";

/* Minimal typings for the Web Speech API (not in lib.dom for all TS versions). */
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

interface Dictation {
  start(o?: { language?: string }): Promise<void>;
  stop(): Promise<void>;
  onPartial(h: (e: { text: string }) => void): () => void;
  onFinal(h: (e: { text: string }) => void): () => void;
  onState(h: (e: { state: string; reason?: string }) => void): () => void;
}

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Voice input in Russian. Uses the Web Speech API in the browser; inside a Claude chat
 * artifact (where the browser microphone is blocked) it falls back to the `dictation` capability.
 * `onText` receives each finished phrase.
 */
export function useSpeechInput(onText: (text: string) => void) {
  const [status, setStatus] = useState<Status>("idle");
  const [interim, setInterim] = useState("");
  const [supported, setSupported] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const dictationRef = useRef<Dictation | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => {
    const claude = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude;
    if (claude?.use) {
      let unsubs: Array<() => void> = [];
      let cancelled = false;
      claude
        .use("dictation")
        .then((d) => {
          if (cancelled || !d) return;
          const dict = d as Dictation;
          dictationRef.current = dict;
          setSupported(true);
          unsubs = [
            dict.onPartial(({ text }) => setInterim(text)),
            dict.onFinal(({ text }) => {
              setInterim("");
              if (text.trim()) onTextRef.current(text.trim());
            }),
            dict.onState(({ state, reason }) => {
              if (state === "listening" || state === "starting") setStatus("listening");
              else if (state === "idle") {
                setInterim("");
                setStatus(reason === "not_granted" ? "denied" : "idle");
              }
            }),
          ];
        })
        .catch(() => undefined);
      return () => {
        cancelled = true;
        unsubs.forEach((u) => u());
      };
    }
    setSupported(Boolean(getRecognitionCtor()));
    return () => recRef.current?.abort();
  }, []);

  const start = useCallback(() => {
    const dict = dictationRef.current;
    if (dict) {
      // Must be called straight from the click, nothing awaited before it.
      dict.start({ language: SPEECH_LANG }).catch((e: { code?: string }) => {
        setStatus(e?.code === "not_granted" ? "denied" : "idle");
      });
      setStatus("listening");
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setStatus("unsupported");
      return;
    }
    const rec = new Ctor();
    rec.lang = SPEECH_LANG;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0].transcript;
        if (r.isFinal) {
          if (t.trim()) onTextRef.current(t.trim());
        } else partial += t;
      }
      setInterim(partial);
    };
    rec.onerror = (e) => {
      setStatus(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : "error");
    };
    rec.onend = () => {
      setInterim("");
      setStatus((s) => (s === "listening" ? "idle" : s));
      recRef.current = null;
    };
    recRef.current = rec;
    try {
      rec.start();
      setStatus("listening");
    } catch {
      setStatus("error");
    }
  }, []);

  const stop = useCallback(() => {
    if (dictationRef.current) {
      void dictationRef.current.stop().catch(() => undefined);
      return;
    }
    recRef.current?.stop();
  }, []);

  const toggle = useCallback(() => (status === "listening" ? stop() : start()), [status, start, stop]);

  return { supported, status, interim, toggle, listening: status === "listening" };
}

/** Appends a dictated phrase to existing text with sensible spacing. */
export function appendPhrase(current: string, phrase: string, max: number): string {
  const sep = current && !/\s$/.test(current) ? " " : "";
  return (current + sep + phrase).slice(0, max);
}
