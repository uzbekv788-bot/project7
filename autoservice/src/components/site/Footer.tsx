import { Logo } from "./Logo";
import { FitWordmark } from "@/components/fx/FitWordmark";
import { phoneHref } from "@/lib/format";
import type { SiteSettings } from "@/lib/content/types";

export function Footer({ brand, contacts }: { brand: string; contacts: SiteSettings["contacts"] }) {
  return (
    <footer className="border-t border-line bg-[#06080c]">
      <div className="mx-auto max-w-[1240px] px-[clamp(20px,4vw,48px)] pb-28 pt-16">
        <div className="flex justify-center border-b border-line pb-12">
          <Logo brand={brand} size="lg" />
        </div>
        <div className="grid grid-cols-1 gap-10 py-12 text-[14px] leading-[22px] text-ink-2 sm:grid-cols-3">
          <div>
            <h2 className="font-display text-[17px] font-bold uppercase tracking-[0.06em] text-ink">
              Адрес
            </h2>
            <p className="mt-3">{contacts.address}</p>
            <p className="text-ink-3">{contacts.landmark}</p>
          </div>
          <div>
            <h2 className="font-display text-[17px] font-bold uppercase tracking-[0.06em] text-ink">
              Часы работы
            </h2>
            <p className="mt-3">{contacts.hours}</p>
            <p className="text-ink-3">В праздничные дни по записи</p>
          </div>
          <div>
            <h2 className="font-display text-[17px] font-bold uppercase tracking-[0.06em] text-ink">
              Связь
            </h2>
            <p className="mt-3">
              <a href={phoneHref(contacts.phone)} className="tabular hover:text-ink">
                {contacts.phone}
              </a>
            </p>
            <p>
              <a
                href={`https://t.me/${contacts.telegram}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-ink"
              >
                Telegram @{contacts.telegram}
              </a>
            </p>
          </div>
        </div>
        <FitWordmark text={brand} />
        <p className="border-t border-line pt-6 text-[13px] text-ink-3">
          © {new Date().getFullYear()} {brand}. Цены указаны в сумах без учёта запчастей
        </p>
      </div>
    </footer>
  );
}
