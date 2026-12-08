import type { SiteSettings } from "@/lib/content/types";
import { media } from "@/lib/media";
import { MaskReveal } from "@/components/fx/MaskReveal";

/** Picture + text band, alternating sides like a printed brochure spread */
export function Band({
  id,
  image,
  alt,
  flip,
  children,
}: {
  id: string;
  image: string;
  alt: string;
  flip?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-10 px-[clamp(20px,4vw,48px)] py-20 md:py-24 lg:grid-cols-2 lg:gap-20">
        <div
          className={`relative overflow-hidden rounded-[4px] border border-line ${flip ? "lg:order-2" : ""}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={media(image)}
            alt={alt}
            loading="lazy"
            width={1200}
            height={675}
            className="aspect-[16/10] w-full object-cover"
          />
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}

export function Workshop({ about }: { about: SiteSettings["about"] }) {
  return (
    <Band id="about" image="still-lift.jpg" alt="Бокс с подъёмником, машина поднята для осмотра">
      <MaskReveal text={about.title} className="display text-[clamp(34px,4.4vw,56px)] text-ink" />
      <p className="mt-5 max-w-[32rem] text-[17px] leading-[27px] text-ink-2">{about.text}</p>
      <dl className="mt-10 grid max-w-[32rem] grid-cols-3 gap-4 border-t border-line pt-6">
        {about.facts.map((f) => (
          <div key={f.label}>
            <dt className="sr-only">{f.label}</dt>
            <dd className="tabular font-display text-[36px] font-bold leading-none text-ink">
              {f.value}
            </dd>
            <dd className="mt-2 text-[13px] leading-[18px] text-ink-3">{f.label}</dd>
          </div>
        ))}
      </dl>
    </Band>
  );
}
