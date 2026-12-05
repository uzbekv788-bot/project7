export function Logo({ brand }: { brand: string }) {
  return (
    <span className="flex items-center gap-2.5">
      {/* lift: two posts and an arm */}
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden className="text-accent">
        <rect x="2" y="3" width="3" height="17" rx="1" fill="currentColor" />
        <rect x="17" y="3" width="3" height="17" rx="1" fill="currentColor" />
        <rect x="5" y="9" width="12" height="2.5" rx="1" fill="currentColor" opacity="0.55" />
        <rect x="1" y="19" width="20" height="2" rx="1" fill="currentColor" />
      </svg>
      <span className="text-[17px] font-medium tracking-[-0.01em] text-ink">{brand}</span>
    </span>
  );
}
