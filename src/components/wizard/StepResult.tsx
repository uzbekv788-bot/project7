"use client";

import { useEffect, useState } from "react";
import { PostPreview, type ImageStatus } from "@/components/preview/PostPreview";
import { PLATFORM_META } from "@/lib/platforms";
import type { GenerateOutput, Platform } from "@/lib/types";
import { useApp } from "@/providers/AppProvider";
import type { DictKey } from "@/lib/i18n";
import { isInClaudeViewer } from "@/lib/generateClient";

interface Props {
  platform: Platform;
  status: "loading" | "done" | "error";
  output: GenerateOutput | null;
  error: string | null;
  animate: boolean;
  onEdit: (text: string) => void;
  onRegenerate: () => void;
  onRestart: () => void;
  image?: string;
  imageStatus: ImageStatus;
  imageError: string | null;
  imageNote?: string | null;
  onRegenerateImage: () => void;
}

function useTypewriter(text: string, enabled: boolean) {
  const [shown, setShown] = useState(enabled ? "" : text);
  useEffect(() => {
    if (!enabled) {
      setShown(text);
      return;
    }
    setShown("");
    let i = 0;
    const step = Math.max(2, Math.ceil(text.length / 90));
    const id = window.setInterval(() => {
      i += step;
      setShown(text.slice(0, i));
      if (i >= text.length) window.clearInterval(id);
    }, 16);
    return () => window.clearInterval(id);
  }, [text, enabled]);
  return shown;
}

export function StepResult({
  platform,
  status,
  output,
  error,
  animate,
  onEdit,
  onRegenerate,
  onRestart,
  image,
  imageStatus,
  imageError,
  imageNote,
  onRegenerateImage,
}: Props) {
  const { t } = useApp();
  const [inChat, setInChat] = useState(false);
  useEffect(() => setInChat(isInClaudeViewer()), []);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const typed = useTypewriter(output?.text ?? "", animate && !editing);

  if (status === "loading") {
    return (
      <div aria-busy="true" aria-live="polite" data-testid="result-loading" className="space-y-3">
        <p className="font-semibold">{t("result.loading")}</p>
        <div className="glass-strong space-y-3 p-4">
          <div className="shimmer h-10 w-1/3" />
          <div className="shimmer h-4 w-full" />
          <div className="shimmer h-4 w-11/12" />
          <div className="shimmer h-4 w-4/5" />
          <div className="shimmer h-4 w-2/3" />
        </div>
      </div>
    );
  }

  if (status === "error" || !output) {
    const key = (error ? `error.${error}` : "error.generic") as DictKey;
    const message = t(key) ?? t("error.generic");
    return (
      <div className="space-y-4" data-testid="result-error">
        <div role="alert" className="glass-strong border-danger p-4 font-semibold text-danger">
          ⚠️ {message || t("error.generic")}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={onRegenerate}>
            ↻ {t("btn.regenerate")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onRestart}>
            {t("btn.restart")}
          </button>
        </div>
      </div>
    );
  }

  const fullText = [output.text, output.hashtags.join(" ")].filter(Boolean).join("\n\n");
  const limit = PLATFORM_META[platform].limit;
  const over = fullText.length > limit;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
    } catch {
      /* clipboard unavailable */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-extrabold">{t("result.title")}</h2>
        <span
          data-testid="char-count"
          className={`text-sm font-semibold ${over ? "text-danger" : "text-muted"}`}
          title={over ? t("result.overLimit") : undefined}
        >
          {fullText.length}/{limit} {t("result.chars")}
        </span>
      </div>

      {editing ? (
        <textarea
          data-testid="edit-area"
          className="field min-h-56"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={t("btn.edit")}
        />
      ) : (
        <PostPreview
          platform={platform}
          text={typed}
          hashtags={typed.length >= output.text.length ? output.hashtags : []}
          image={image}
          imageStatus={imageStatus}
        />
      )}

      {imageNote && !imageError && (
        <p data-testid="image-note" className="text-muted text-sm">
          ℹ️ {t(imageNote as DictKey)}
        </p>
      )}
      {imageError && (
        <p role="status" data-testid="image-error" className="text-danger text-sm font-semibold">
          🖼 {t(`error.${imageError}` as DictKey) || t("error.image_failed")}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={copy} data-testid="copy-btn">
          {copied ? `✓ ${t("btn.copied")}` : `⧉ ${t("btn.copy")}`}
        </button>
        {editing ? (
          <button
            type="button"
            className="btn btn-ghost"
            data-testid="save-btn"
            onClick={() => {
              onEdit(draft);
              setEditing(false);
            }}
          >
            ✓ {t("btn.save")}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost"
            data-testid="edit-btn"
            onClick={() => {
              setDraft(output.text);
              setEditing(true);
            }}
          >
            ✎ {t("btn.edit")}
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onRegenerate} data-testid="regenerate-btn">
          ↻ {t("btn.regenerate")}
        </button>
        {imageStatus !== "off" && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onRegenerateImage}
            disabled={imageStatus === "loading"}
            data-testid="regenerate-image-btn"
          >
            🖼 {t("image.regenerate")}
          </button>
        )}
        {imageStatus === "done" && image && !inChat && (
          <a
            className="btn btn-ghost"
            href={image}
            download={`smm-spark-${platform}.${image.startsWith("data:image/svg") ? "svg" : image.startsWith("data:image/jpeg") ? "jpg" : "png"}`}
            data-testid="download-image-btn"
          >
            ⬇ {t("image.download")}
          </a>
        )}
        <button type="button" className="btn btn-ghost" onClick={onRestart} data-testid="restart-btn">
          + {t("btn.restart")}
        </button>
      </div>
    </div>
  );
}
