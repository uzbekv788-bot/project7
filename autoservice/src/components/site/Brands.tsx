const brands = ["Chevrolet", "Kia", "Hyundai", "BYD", "Toyota", "Lada", "Daewoo"];

/** Makes we service most, set as plain wordmarks */
export function Brands() {
  return (
    <section aria-label="Марки, которые мы обслуживаем" className="border-b border-line">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-[clamp(20px,4vw,48px)] py-10 md:flex-row md:items-center md:justify-between md:gap-10">
        <p className="max-w-[17rem] shrink-0 text-[15px] leading-[22px] text-ink-2">
          Мастера работают с машинами, которые ездят по Ташкенту
        </p>
        <ul className="grid grid-cols-3 gap-x-6 gap-y-4 sm:grid-cols-4 md:flex md:flex-1 md:justify-between">
          {brands.map((b) => (
            <li
              key={b}
              className="border-b border-line-strong pb-2 font-display text-[18px] font-bold uppercase tracking-[0.08em] text-ink-3 transition-colors duration-200 hover:border-accent-ink hover:text-ink"
            >
              {b}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
