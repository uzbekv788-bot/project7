"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Gift, Loader2, X } from "lucide-react";
import { formatPhoneUz, isValidUzPhone } from "@/lib/format";
import { loadPromo, type SavedPromo } from "@/lib/game/promo";
import { Plate } from "./Plate";

const EASE = [0.22, 1, 0.36, 1] as const;

type Props = {
  services: { id: number; title: string }[];
  channel?: "web" | "telegram";
  initData?: string;
  compact?: boolean;
};

type Errors = Partial<Record<"name" | "phone" | "form", string>>;

const PLATE_RE = /^\d{2}[A-Z]\d{3}[A-Z]{2}$|^\d{2}\d{3}[A-Z]{3}$/;

export function BookingForm({ services, channel = "web", initData, compact }: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [car, setCar] = useState("");
  const [plate, setPlate] = useState("");
  const [service, setService] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [promo, setPromo] = useState<SavedPromo | null>(null);

  // a discount won in the gift game rides along with the booking
  useEffect(() => {
    setPromo(loadPromo());
    const onPromo = (e: Event) => setPromo((e as CustomEvent<SavedPromo>).detail);
    window.addEventListener("usta:promo", onPromo);
    return () => window.removeEventListener("usta:promo", onPromo);
  }, []);

  const plateClean = plate
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, 8);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (name.trim().length < 2) next.name = "Введите имя";
    if (!isValidUzPhone(phone)) next.phone = "Номер в формате +998 90 123-45-67";
    setErrors(next);
    if (Object.keys(next).length) return;

    setState("sending");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone,
          car: car.trim() || undefined,
          plate: PLATE_RE.test(plateClean) ? plateClean : undefined,
          service: service || undefined,
          message: message.trim() || undefined,
          channel,
          initData,
          promoCode: promo?.code,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Не удалось отправить заявку");
      }
      setState("sent");
      window.Telegram?.WebApp.HapticFeedback?.notificationOccurred("success");
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Не удалось отправить заявку" });
      setState("idle");
    }
  }

  const field =
    "h-11 w-full rounded-[2px] border border-line-strong bg-card px-3.5 text-[15px] text-ink placeholder:text-ink-3 transition-[border-color,box-shadow] duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";
  const label = "mb-1.5 block text-[14px] text-ink-2";

  return (
    <div className="relative">
      <AnimatePresence mode="wait" initial={false}>
        {state === "sent" ? (
          <motion.div
            key="sent"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="flex min-h-[320px] flex-col items-start justify-center gap-4"
            role="status"
            data-testid="booking-success"
          >
            <CheckCircle2 size={32} strokeWidth={1.5} className="text-positive" />
            <p className="text-[22px] font-medium text-ink">Заявка принята</p>
            <p className="max-w-[28rem] text-[15px] leading-[22px] text-ink-2">
              Мастер перезвонит на {formatPhoneUz(phone)} в течение 15 минут в рабочее время.
              {promo && ` Скидка ${promo.discount}% закреплена за заявкой.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setState("idle");
                setMessage("");
              }}
              className="mt-2 text-[14px] text-accent-ink underline underline-offset-4"
            >
              Отправить ещё одну
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onSubmit={submit}
            noValidate
            className={`grid gap-4 ${compact ? "" : "sm:grid-cols-2"}`}
            data-testid="booking-form"
          >
            <div>
              <label htmlFor="bf-name" className={label}>
                Имя
              </label>
              <input
                id="bf-name"
                className={field}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                aria-invalid={!!errors.name}
              />
              {errors.name && <p className="mt-1 text-[13px] text-negative">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor="bf-phone" className={label}>
                Телефон
              </label>
              <input
                id="bf-phone"
                className={`${field} tabular`}
                value={phone}
                onChange={(e) => setPhone(formatPhoneUz(e.target.value))}
                onFocus={() => !phone && setPhone("+998 ")}
                placeholder="+998 90 123-45-67"
                inputMode="tel"
                autoComplete="tel"
                aria-invalid={!!errors.phone}
              />
              {errors.phone && <p className="mt-1 text-[13px] text-negative">{errors.phone}</p>}
            </div>
            <div>
              <label htmlFor="bf-car" className={label}>
                Автомобиль
              </label>
              <input
                id="bf-car"
                className={field}
                value={car}
                onChange={(e) => setCar(e.target.value)}
                placeholder="Chevrolet Gentra, 2020"
              />
            </div>
            <div>
              <label htmlFor="bf-plate" className={label}>
                Госномер, если хотите
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="bf-plate"
                  className={`${field} font-mono uppercase`}
                  value={plate}
                  onChange={(e) => setPlate(e.target.value)}
                  placeholder="01A777AA"
                  maxLength={10}
                />
                <AnimatePresence>
                  {PLATE_RE.test(plateClean) && (
                    <motion.span
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, ease: EASE }}
                      className="hidden shrink-0 sm:block"
                    >
                      <Plate value={plateClean} size="sm" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>
            <div className={compact ? "" : "sm:col-span-2"}>
              <label htmlFor="bf-service" className={label}>
                Услуга
              </label>
              <select
                id="bf-service"
                className={field}
                value={service}
                onChange={(e) => setService(e.target.value)}
              >
                <option value="">Не знаю, нужна диагностика</option>
                {services.map((s) => (
                  <option key={s.id} value={s.title}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className={compact ? "" : "sm:col-span-2"}>
              <label htmlFor="bf-message" className={label}>
                Что случилось
              </label>
              <textarea
                id="bf-message"
                className={`${field} h-24 resize-none py-3`}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Стук спереди справа на кочках"
                maxLength={1000}
              />
            </div>
            {promo && (
              <div
                className={`flex items-center gap-3 rounded-[2px] border border-accent/40 bg-accent-soft px-3.5 py-2.5 ${compact ? "" : "sm:col-span-2"}`}
                data-testid="booking-promo"
              >
                <Gift size={18} strokeWidth={1.5} className="shrink-0 text-accent-ink" />
                <p className="min-w-0 flex-1 text-[14px] text-ink">
                  Скидка {promo.discount}% из игры
                  <span className="ml-2 font-mono text-[13px] text-ink-2">{promo.code}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setPromo(null)}
                  aria-label="Не применять скидку"
                  className="grid size-7 place-items-center rounded-[2px] text-ink-3 hover:text-ink"
                >
                  <X size={16} />
                </button>
              </div>
            )}
            {errors.form && (
              <p
                className={`text-[14px] text-negative ${compact ? "" : "sm:col-span-2"}`}
                role="alert"
              >
                {errors.form}
              </p>
            )}
            <div className={compact ? "" : "sm:col-span-2"}>
              <button
                type="submit"
                disabled={state === "sending"}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[2px] bg-accent px-5 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-accent-ink active:scale-[0.98] disabled:opacity-70 sm:w-auto"
              >
                {state === "sending" && <Loader2 size={16} className="animate-spin" />}
                Отправить заявку
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
