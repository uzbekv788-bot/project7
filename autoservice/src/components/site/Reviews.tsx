import { Star } from "lucide-react";
import type { Review } from "@/lib/content/types";

export function Reviews({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;
  const [lead, ...rest] = reviews;
  return (
    <section id="reviews" className="scroll-mt-16 border-t border-line bg-card">
      <div className="mx-auto max-w-[1200px] px-5 py-20 md:px-8 md:py-28">
        <h2 className="text-[32px] font-medium leading-[1.15] tracking-[-0.02em] md:text-[40px]">
          Что пишут клиенты
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
          <figure className="self-start border-l-2 border-accent pl-6">
            <blockquote className="text-[22px] leading-[32px] text-ink md:text-[26px] md:leading-[36px]">
              {lead.text}
            </blockquote>
            <figcaption className="mt-6 text-[14px] text-ink-2">
              <span className="text-ink">{lead.author}</span>, {lead.car}
            </figcaption>
          </figure>
          <ul className="divide-y divide-line border-y border-line">
            {rest.map((r) => (
              <li key={r.id} className="py-5">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-[14px] text-ink">
                    {r.author}
                    <span className="text-ink-3">, {r.car}</span>
                  </p>
                  <span className="flex gap-0.5" aria-label={`Оценка ${r.rating} из 5`}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        size={13}
                        strokeWidth={1.5}
                        className={i < r.rating ? "fill-ink-2 text-ink-2" : "text-line-strong"}
                      />
                    ))}
                  </span>
                </div>
                <p className="mt-2 text-[15px] leading-[22px] text-ink-2">{r.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
