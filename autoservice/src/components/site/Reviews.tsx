import { Star } from "lucide-react";
import type { Review } from "@/lib/content/types";
import { MaskReveal } from "@/components/fx/MaskReveal";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`Оценка ${rating} из 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={13}
          strokeWidth={1.5}
          className={i < rating ? "fill-accent-ink text-accent-ink" : "text-line-strong"}
        />
      ))}
    </span>
  );
}

export function Reviews({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;
  const [lead, ...rest] = reviews;
  return (
    <section id="reviews" className="scroll-mt-20 border-y border-line bg-card">
      <div className="mx-auto max-w-[1240px] px-[clamp(20px,4vw,48px)] py-20 md:py-28">
        <MaskReveal
          text="Что пишут клиенты"
          className="display text-[clamp(34px,4.4vw,56px)] text-ink"
        />
        <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
          <figure className="self-start">
            <Stars rating={lead.rating} />
            <blockquote className="mt-5 text-[24px] leading-[34px] text-ink md:text-[28px] md:leading-[40px]">
              {lead.text}
            </blockquote>
            <figcaption className="mt-6 text-[14px] text-ink-3">
              <span className="text-ink">{lead.author}</span>, {lead.car}
            </figcaption>
          </figure>
          <ul className="border-t border-line">
            {rest.map((r) => (
              <li key={r.id} className="border-b border-line py-5">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-[14px] text-ink">
                    {r.author}
                    <span className="text-ink-3">, {r.car}</span>
                  </p>
                  <Stars rating={r.rating} />
                </div>
                <p className="mt-2 text-[15px] leading-[23px] text-ink-2">{r.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
