"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import {
  api,
  Button,
  Card,
  ErrorNote,
  Field,
  inputCls,
  Loading,
  PageHeader,
  useResource,
  useToast,
} from "@/components/admin/ui";
import { Plate } from "@/components/site/Plate";
import { formatNumber, formatPhoneUz } from "@/lib/format";
import type { SiteSettings } from "@/lib/content/types";

export default function ContentPage() {
  const { data, error, loading } = useResource<{ settings: SiteSettings }>("/api/admin/settings");
  const [s, setS] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (data) setS(data.settings);
  }, [data]);

  function update(fn: (draft: SiteSettings) => void) {
    setS((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
    setDirty(true);
  }

  async function save() {
    if (!s) return;
    setSaving(true);
    try {
      const res = await api<{ settings: SiteSettings }>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify(s),
      });
      setS(res.settings);
      setDirty(false);
      toast("Контент сохранён, сайт обновлён");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Контент сайта"
        description="Тексты, контакты и подсказки ассистента. Изменения видны на сайте сразу после сохранения"
        actions={
          <Button variant="primary" onClick={() => void save()} loading={saving} disabled={!dirty}>
            {dirty ? "Сохранить изменения" : "Сохранено"}
          </Button>
        }
      />
      {error && <ErrorNote text={error} />}
      {loading && !s && <Loading />}
      {s && (
        <div className="grid gap-6 xl:grid-cols-2" data-testid="content-form">
          <Section title="Главный экран">
            <Field label="Заголовок">
              <textarea
                className={`${inputCls} h-20 resize-none py-2`}
                value={s.hero.title}
                onChange={(e) => update((d) => void (d.hero.title = e.target.value))}
              />
            </Field>
            <Field label="Подзаголовок">
              <textarea
                className={`${inputCls} h-24 resize-none py-2`}
                value={s.hero.subtitle}
                onChange={(e) => update((d) => void (d.hero.subtitle = e.target.value))}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Главная кнопка">
                <input
                  className={inputCls}
                  value={s.hero.primaryCta}
                  onChange={(e) => update((d) => void (d.hero.primaryCta = e.target.value))}
                />
              </Field>
              <Field label="Вторая кнопка">
                <input
                  className={inputCls}
                  value={s.hero.secondaryCta}
                  onChange={(e) => update((d) => void (d.hero.secondaryCta = e.target.value))}
                />
              </Field>
            </div>
          </Section>

          <Section title="Контакты">
            <Field label="Адрес">
              <input
                className={inputCls}
                value={s.contacts.address}
                onChange={(e) => update((d) => void (d.contacts.address = e.target.value))}
              />
            </Field>
            <Field label="Ориентир">
              <input
                className={inputCls}
                value={s.contacts.landmark}
                onChange={(e) => update((d) => void (d.contacts.landmark = e.target.value))}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Телефон">
                <input
                  className={`${inputCls} tabular`}
                  value={s.contacts.phone}
                  onChange={(e) =>
                    update((d) => void (d.contacts.phone = formatPhoneUz(e.target.value)))
                  }
                />
              </Field>
              <Field label="Второй телефон">
                <input
                  className={`${inputCls} tabular`}
                  value={s.contacts.phoneSecondary}
                  onChange={(e) =>
                    update((d) => void (d.contacts.phoneSecondary = formatPhoneUz(e.target.value)))
                  }
                />
              </Field>
              <Field label="Telegram без @">
                <input
                  className={inputCls}
                  value={s.contacts.telegram}
                  onChange={(e) =>
                    update((d) => void (d.contacts.telegram = e.target.value.replace("@", "")))
                  }
                />
              </Field>
              <Field label="Часы работы">
                <input
                  className={inputCls}
                  value={s.contacts.hours}
                  onChange={(e) => update((d) => void (d.contacts.hours = e.target.value))}
                />
              </Field>
            </div>
            <Field label="Ссылка на карту">
              <input
                className={inputCls}
                value={s.contacts.mapUrl}
                onChange={(e) => update((d) => void (d.contacts.mapUrl = e.target.value))}
              />
            </Field>
          </Section>

          <Section title="Заказ-наряд на главном экране">
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
              <Field label="Номер">
                <input
                  className={`${inputCls} font-mono`}
                  value={s.workOrder.number}
                  onChange={(e) => update((d) => void (d.workOrder.number = e.target.value))}
                />
              </Field>
              <Field label="Госномер">
                <div className="flex items-center gap-3">
                  <input
                    className={`${inputCls} font-mono uppercase`}
                    value={s.workOrder.plate}
                    onChange={(e) =>
                      update(
                        (d) =>
                          void (d.workOrder.plate = e.target.value
                            .toUpperCase()
                            .replace(/[^0-9A-Z]/g, "")),
                      )
                    }
                  />
                  <Plate value={s.workOrder.plate} size="sm" />
                </div>
              </Field>
              <Field label="Автомобиль">
                <input
                  className={inputCls}
                  value={s.workOrder.car}
                  onChange={(e) => update((d) => void (d.workOrder.car = e.target.value))}
                />
              </Field>
              <Field label="Пробег">
                <input
                  className={inputCls}
                  value={s.workOrder.mileage}
                  onChange={(e) => update((d) => void (d.workOrder.mileage = e.target.value))}
                />
              </Field>
            </div>
            <div>
              <p className="mb-1.5 text-[13px] text-g-ink-2">Работы</p>
              <ul className="flex flex-col gap-2">
                {s.workOrder.lines.map((l, i) => (
                  <li key={i} className="flex gap-2">
                    <input
                      aria-label="Работа"
                      className={inputCls}
                      value={l.title}
                      onChange={(e) =>
                        update((d) => void (d.workOrder.lines[i].title = e.target.value))
                      }
                    />
                    <input
                      aria-label="Цена, сум"
                      className={`${inputCls} tabular w-[140px] text-right`}
                      value={formatNumber(l.price)}
                      onChange={(e) =>
                        update(
                          (d) =>
                            void (d.workOrder.lines[i].price = Number(
                              e.target.value.replace(/\D/g, "") || 0,
                            )),
                        )
                      }
                    />
                    <Button
                      variant="ghost"
                      aria-label="Убрать работу"
                      onClick={() => update((d) => void d.workOrder.lines.splice(i, 1))}
                    >
                      <X size={14} strokeWidth={1.5} />
                    </Button>
                  </li>
                ))}
              </ul>
              {s.workOrder.lines.length < 6 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2"
                  onClick={() =>
                    update(
                      (d) => void d.workOrder.lines.push({ title: "Новая работа", price: 100000 }),
                    )
                  }
                >
                  <Plus size={14} strokeWidth={1.5} /> Добавить работу
                </Button>
              )}
            </div>
          </Section>

          <Section title="О сервисе">
            <Field label="Текст рядом с процессом работы">
              <textarea
                className={`${inputCls} h-28 resize-none py-2`}
                value={s.about.text}
                onChange={(e) => update((d) => void (d.about.text = e.target.value))}
              />
            </Field>
            <div className="grid gap-2">
              <p className="text-[13px] text-g-ink-2">Факты</p>
              {s.about.facts.map((f, i) => (
                <div key={i} className="grid grid-cols-[120px_1fr] gap-2">
                  <input
                    aria-label="Значение"
                    className={inputCls}
                    value={f.value}
                    onChange={(e) => update((d) => void (d.about.facts[i].value = e.target.value))}
                  />
                  <input
                    aria-label="Подпись"
                    className={inputCls}
                    value={f.label}
                    onChange={(e) => update((d) => void (d.about.facts[i].label = e.target.value))}
                  />
                </div>
              ))}
            </div>
          </Section>

          <Section title="Ассистент" className="xl:col-span-2">
            <Field label="Приветствие в чате">
              <textarea
                className={`${inputCls} h-20 resize-none py-2`}
                value={s.assistant.greeting}
                onChange={(e) => update((d) => void (d.assistant.greeting = e.target.value))}
              />
            </Field>
            <Field label="Быстрые вопросы" hint="По одному в строке, до 6">
              <textarea
                className={`${inputCls} h-28 resize-none py-2`}
                value={s.assistant.suggestions.join("\n")}
                onChange={(e) =>
                  update(
                    (d) => void (d.assistant.suggestions = e.target.value.split("\n").slice(0, 6)),
                  )
                }
              />
            </Field>
          </Section>
        </div>
      )}
    </>
  );
}

function Section({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <h2 className="border-b border-line px-5 py-3 text-[15px] font-medium text-g-ink">{title}</h2>
      <div className="flex flex-col gap-4 p-5">{children}</div>
    </Card>
  );
}
