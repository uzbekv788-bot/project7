import { Logo } from "./Logo";

export function Footer({ brand, address }: { brand: string; address: string }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-10 pb-28 text-[13px] text-ink-3 md:flex-row md:items-center md:justify-between md:px-8">
        <Logo brand={brand} />
        <p>{address}</p>
        <p>
          © {new Date().getFullYear()} {brand}. Цены указаны в сумах без учёта запчастей
        </p>
      </div>
    </footer>
  );
}
