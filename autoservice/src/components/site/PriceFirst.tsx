import { WorkOrder } from "./WorkOrder";
import type { SiteSettings } from "@/lib/content/types";
import { MaskReveal } from "@/components/fx/MaskReveal";

const points = [
  "Диагностика на подъёмнике при вас",
  "Цена в сумах в заказ-наряде до начала работ",
  "Новая работа — только после звонка и вашего согласия",
];

export function PriceFirst({ order }: { order: SiteSettings["workOrder"] }) {
  return (
    <section id="order" className="scroll-mt-20">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-14 px-[clamp(20px,4vw,48px)] py-20 md:py-28 lg:grid-cols-[1fr_1fr] lg:gap-20">
        <div>
          <MaskReveal
            text="Цена до начала работ"
            className="display text-[clamp(34px,4.4vw,56px)] text-ink"
          />
          <p className="mt-5 max-w-[32rem] text-[17px] leading-[27px] text-ink-2">
            Ключи берём только после того, как вы увидели заказ-наряд. Итог в чеке совпадает с ним
            до сума.
          </p>
          <ul className="mt-8 max-w-[32rem] border-t border-line">
            {points.map((p) => (
              <li key={p} className="flex gap-4 border-b border-line py-4 text-[15px] text-ink">
                <span aria-hidden className="mt-[9px] h-px w-5 shrink-0 bg-accent-ink" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="paper-theme">
          <WorkOrder order={order} />
        </div>
      </div>
    </section>
  );
}
