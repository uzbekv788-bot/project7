"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Logo } from "@/components/site/Logo";
import { Button, EASE, inputCls } from "@/components/admin/ui";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setLoading(false);
    if (res.ok) {
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.href = next?.startsWith("/admin") ? next : "/admin";
    } else {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Неверный пароль");
    }
  }

  return (
    <main className="admin-theme grid min-h-svh place-items-center bg-g-0 px-4">
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE }}
        className="w-full max-w-[360px] rounded-[16px] border border-line bg-g-1 p-6 shadow-float"
      >
        <Logo brand="Usta Servis" />
        <h1 className="mt-6 text-[20px] font-medium text-g-ink">Вход в админ-панель</h1>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-[13px] text-g-ink-2">Пароль</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
          />
        </label>
        {error && (
          <p role="alert" className="mt-2 text-[13px] text-negative">
            {error}
          </p>
        )}
        <Button variant="primary" type="submit" loading={loading} className="mt-5 w-full">
          Войти
        </Button>
      </motion.form>
    </main>
  );
}
