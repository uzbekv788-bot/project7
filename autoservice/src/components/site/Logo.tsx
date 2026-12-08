export function Logo({ brand, size = "md" }: { brand: string; size?: "md" | "lg" }) {
  const [first, ...rest] = brand.split(" ");
  return (
    <span className="flex items-center gap-2.5">
      {/* lift: two posts and an arm */}
      <svg
        width={size === "lg" ? 30 : 22}
        height={size === "lg" ? 30 : 22}
        viewBox="0 0 22 22"
        aria-hidden
        className="text-accent-ink"
      >
        <rect x="2" y="3" width="3" height="17" fill="currentColor" />
        <rect x="17" y="3" width="3" height="17" fill="currentColor" />
        <rect x="5" y="9" width="12" height="2.5" fill="currentColor" opacity="0.55" />
        <rect x="1" y="19" width="20" height="2" fill="currentColor" />
      </svg>
      <span
        className={`whitespace-nowrap font-display font-bold uppercase leading-none tracking-[0.08em] text-ink ${
          size === "lg" ? "text-[21px] md:text-[26px]" : "text-[19px]"
        }`}
      >
        {first}
        {rest.length > 0 && <span className="text-ink-2"> {rest.join(" ")}</span>}
      </span>
    </span>
  );
}
