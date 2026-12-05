import { Clock, MapPin, Phone, Send } from "lucide-react";
import { BookingForm } from "./BookingForm";
import { MaskReveal } from "@/components/fx/MaskReveal";
import { phoneHref } from "@/lib/format";
import type { Service, SiteSettings } from "@/lib/content/types";

export function Contacts({
  contacts,
  services,
}: {
  contacts: SiteSettings["contacts"];
  services: Service[];
}) {
  const rows = [
    { icon: MapPin, title: contacts.address, sub: contacts.landmark, href: contacts.mapUrl },
    { icon: Clock, title: contacts.hours, sub: "Запись на ближайший день до 19:00" },
    {
      icon: Phone,
      title: contacts.phone,
      sub: contacts.phoneSecondary,
      href: phoneHref(contacts.phone),
    },
    {
      icon: Send,
      title: `@${contacts.telegram}`,
      sub: "Заявки и вопросы в Telegram",
      href: `https://t.me/${contacts.telegram}`,
    },
  ];
  return (
    <section id="contacts" className="scroll-mt-20">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-12 px-[clamp(20px,4vw,48px)] py-20 md:py-28 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
        <div>
          <MaskReveal text="Контакты" className="display text-[clamp(34px,4.4vw,56px)] text-ink" />
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {rows.map(({ icon: Icon, title, sub, href }) => (
              <li key={title} className="flex gap-3 py-4">
                <Icon size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-accent-ink" />
                <div>
                  {href ? (
                    <a
                      href={href}
                      target={href.startsWith("http") ? "_blank" : undefined}
                      rel="noreferrer"
                      className="tabular text-[15px] text-ink underline-offset-4 hover:underline"
                    >
                      {title}
                    </a>
                  ) : (
                    <p className="text-[15px] text-ink">{title}</p>
                  )}
                  <p className="tabular mt-0.5 text-[14px] text-ink-3">{sub}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div
          id="booking"
          className="scroll-mt-24 rounded-[4px] border border-line bg-card p-6 md:p-10"
        >
          <h2 className="font-display text-[28px] font-bold uppercase leading-[1.05] tracking-[0.04em] text-ink">
            Записаться на сервис
          </h2>
          <p className="mt-2 text-[15px] text-ink-2">
            Оставьте телефон — мастер перезвонит и подберёт время.
          </p>
          <div className="mt-6">
            <BookingForm services={services.map((s) => ({ id: s.id, title: s.title }))} />
          </div>
        </div>
      </div>
    </section>
  );
}
