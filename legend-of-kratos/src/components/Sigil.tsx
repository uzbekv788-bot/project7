import type { SigilKey } from "@/data/types";

/**
 * Original emblem glyphs drawn for this site. They are symbolic attributes
 * (owl, trident, raven…) — never likenesses of game characters.
 * All glyphs share a 64×64 grid and a stroke-only style.
 */
const glyphs: Record<SigilKey, React.ReactNode> = {
  omega: <path d="M17 49h11v-5c-6-3-10-9-10-16 0-9 6-16 14-16s14 7 14 16c0 7-4 13-10 16v5h11" />,
  spartan: (
    <>
      <path d="M18 50V30c0-10 6-17 14-17s14 7 14 17v20" />
      <path d="M26 50V36h-6M38 50V36h6M32 22v20" />
      <path d="M14 18c6-8 30-8 36 0" />
    </>
  ),
  lightning: <path d="M36 8 20 36h11l-4 20 17-30H33z" />,
  trident: (
    <>
      <path d="M32 56V14M20 14v10c0 4 5 7 12 7s12-3 12-7V14" />
      <path d="m32 8-3 6h6zM20 9l-2 5h4zM44 9l-2 5h4z" />
    </>
  ),
  owl: (
    <>
      <path d="M18 22c0-6 6-10 14-10s14 4 14 10v14c0 10-6 18-14 18s-14-8-14-18z" />
      <circle cx="26" cy="27" r="5" />
      <circle cx="38" cy="27" r="5" />
      <path d="m30 34 2 4 2-4M18 14l6 6M46 14l-6 6" />
    </>
  ),
  spear: (
    <>
      <path d="M32 58V22" />
      <path d="M32 6c5 6 6 11 0 18-6-7-5-12 0-18z" />
      <path d="M26 46h12" />
    </>
  ),
  skull: (
    <>
      <path d="M16 30c0-11 7-19 16-19s16 8 16 19c0 6-3 10-6 12v8H22v-8c-3-2-6-6-6-12z" />
      <circle cx="25" cy="31" r="4" />
      <circle cx="39" cy="31" r="4" />
      <path d="M28 50v-5M32 50v-5M36 50v-5" />
    </>
  ),
  dove: (
    <>
      <path d="M10 34c8 0 14-4 18-10 4 8 12 12 24 10-6 8-16 12-26 10-6-1-11-4-16-10z" />
      <path d="M28 24c-2-6 0-12 6-14 0 6-2 10-6 14zM44 36l8 6" />
    </>
  ),
  peacock: (
    <>
      <path d="M32 54V34" />
      <path d="M32 34C20 30 12 20 12 10M32 34c12-4 20-14 20-24M32 34V8M32 34C24 26 22 16 24 8M32 34c8-8 10-18 8-26" />
      <circle cx="12" cy="10" r="3" />
      <circle cx="52" cy="10" r="3" />
      <circle cx="32" cy="8" r="3" />
    </>
  ),
  lion: (
    <>
      <circle cx="32" cy="32" r="12" />
      <path d="M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4 4M45 45l4 4M49 15l-4 4M19 45l-4 4" />
      <path d="M27 30h.01M37 30h.01M28 38c2 2 6 2 8 0" />
    </>
  ),
  wings: (
    <>
      <path d="M30 40C20 40 10 32 6 18c8 4 14 4 20 2-2 4 0 8 4 10" />
      <path d="M34 40c10 0 20-8 24-22-8 4-14 4-20 2 2 4 0 8-4 10" />
      <path d="M32 40v14" />
    </>
  ),
  sun: (
    <>
      <circle cx="32" cy="32" r="10" />
      <path d="M32 6v8M32 50v8M6 32h8M50 32h8M13 13l6 6M45 45l6 6M51 13l-6 6M19 45l-6 6" />
    </>
  ),
  anvil: (
    <>
      <path d="M10 22h34c0 6 4 10 10 10H40v6l6 10H18l6-10v-6h-6c-4 0-8-4-8-10z" />
      <path d="M14 54h36" />
    </>
  ),
  pomegranate: (
    <>
      <path d="M32 18c-11 0-18 8-18 18s8 18 18 18 18-8 18-18-7-18-18-18z" />
      <path d="m26 18 2-8 4 6 4-6 2 8" />
      <path d="M26 34h.01M32 40h.01M38 34h.01M30 46h.01M36 30h.01" />
    </>
  ),
  box: (
    <>
      <path d="M12 26h40v26H12zM10 18h44v8H10z" />
      <path d="M28 34h8v8h-8zM32 26v8M20 18l4-6h16l4 6" />
    </>
  ),
  earth: (
    <>
      <circle cx="32" cy="32" r="22" />
      <path d="M10 36c8-6 14-6 22 0s14 6 22 0M14 46c6-4 12-4 18 0s12 4 18 0" />
      <path d="M32 18v12M26 22c4 0 6 2 6 6M38 22c-4 0-6 2-6 6" />
    </>
  ),
  sickle: (
    <>
      <path d="M44 10C26 10 14 22 14 38c6-12 16-18 30-18" />
      <path d="M44 10c4 4 4 8 0 10" />
      <path d="M18 34 44 58" />
    </>
  ),
  globe: (
    <>
      <circle cx="32" cy="32" r="20" />
      <ellipse cx="32" cy="32" rx="9" ry="20" />
      <path d="M12 32h40M16 22h32M16 42h32" />
    </>
  ),
  scythe: (
    <>
      <path d="M20 58 38 8" />
      <path d="M36 12C46 10 54 14 58 22 50 18 42 18 34 20" />
    </>
  ),
  flame: (
    <>
      <path d="M32 6c4 10 14 14 14 28a14 14 0 0 1-28 0c0-8 4-12 8-16 0 6 2 8 4 9 0-8-2-13 2-21z" />
      <path d="M32 54c-4 0-6-3-6-7 0-5 4-7 6-11 2 4 6 6 6 11 0 4-2 7-6 7z" />
    </>
  ),
  chain: (
    <>
      <rect x="10" y="22" width="20" height="12" rx="6" transform="rotate(-30 20 28)" />
      <rect x="22" y="26" width="20" height="12" rx="6" transform="rotate(-30 32 32)" />
      <rect x="34" y="30" width="20" height="12" rx="6" transform="rotate(-30 44 36)" />
    </>
  ),
  child: (
    <>
      <circle cx="32" cy="18" r="7" />
      <path d="M32 25c-8 0-12 14-14 29h28c-2-15-6-29-14-29z" />
      <path d="M20 36c4 2 8 2 12 0s8-2 12 0" />
    </>
  ),
  rose: (
    <>
      <path d="M32 30c-3 0-5-2-5-5s2-5 5-5 7 3 7 7-4 9-9 9-10-5-10-11 6-13 14-13 14 6 14 14" />
      <path d="M32 40v18M32 50c-6 0-10-4-12-8M32 48c5 0 8-3 10-7" />
    </>
  ),
  bow: (
    <>
      <path d="M18 8c16 8 16 40 0 48" />
      <path d="M18 8v48" />
      <path d="M12 32h42M48 28l6 4-6 4" />
    </>
  ),
  raven: (
    <>
      <path d="M8 40c10-2 16-8 20-16 2-6 8-10 14-10 4 0 6 2 8 4l6 2-6 2c0 10-8 18-20 20l-6 8-2-6c-6 0-10-2-14-4z" />
      <path d="M44 20h.01" />
    </>
  ),
  hammer: (
    <>
      <path d="M12 12h40v18H12z" />
      <path d="M28 30h8v26h-8z" />
      <path d="M12 21h40" />
    </>
  ),
  mistletoe: (
    <>
      <path d="M32 54V24M32 24c-8-2-14-8-16-16 8 0 14 6 16 16zM32 24c8-2 14-8 16-16-8 0-14 6-16 16zM32 38c-6 0-12-4-14-10 6 0 12 4 14 10zM32 38c6 0 12-4 14-10-6 0-12 4-14 10z" />
      <circle cx="32" cy="18" r="2" />
      <circle cx="26" cy="32" r="2" />
      <circle cx="38" cy="32" r="2" />
    </>
  ),
  rune: (
    <>
      <path d="M32 8v48M18 22 32 8l14 14" />
      <path d="M10 56h44" />
    </>
  ),
  eye: (
    <>
      <path d="M6 32c8-10 16-16 26-16s18 6 26 16c-8 10-16 16-26 16S14 42 6 32z" />
      <circle cx="32" cy="32" r="7" />
      <path d="M32 32h.01" />
    </>
  ),
  "hammer-small": (
    <>
      <path d="M14 18 30 6l8 10-16 12z" />
      <path d="m30 18 22 30-6 4-22-30" />
      <path d="M10 56h30" />
    </>
  ),
  wolf: (
    <>
      <path d="M14 10l8 14h20l8-14 4 22-22 24-22-24z" />
      <path d="M26 32h.01M38 32h.01M28 42l4 4 4-4" />
    </>
  ),
  serpent: (
    <>
      <path d="M50 32a18 18 0 1 1-6-13.4" />
      <path d="M44 14c4 0 8 3 8 7s-4 6-8 4" />
      <path d="M47 18h.01" />
    </>
  ),
  horn: (
    <>
      <path d="M10 46c12 0 30-6 40-30l6 2c-6 26-24 36-44 36z" />
      <path d="M50 16c2-4 6-6 8-4M18 42v8M28 38v8M38 32v8" />
    </>
  ),
  "fire-giant": (
    <>
      <path d="M32 58V14" />
      <path d="M24 46h16" />
      <path d="M32 6c4 4 6 8 4 12M32 14c-6-4-8-8-4-12M36 26c4-2 6-6 4-10M28 32c-4-2-6-6-4-10" />
    </>
  ),
  feather: (
    <>
      <path d="M48 8C30 12 18 26 16 48l4 4c22-2 32-20 28-44z" />
      <path d="M44 14 14 52M24 34h10M28 26h10M20 42h8" />
    </>
  ),
  falcon: (
    <>
      <path d="M32 20c-4 0-6 3-6 6l-20 2c6 6 14 8 22 6l4 22 4-22c8 2 16 0 22-6l-20-2c0-3-2-6-6-6z" />
      <path d="m32 20 3-4" />
    </>
  ),
  sword: (
    <>
      <path d="M32 6l4 6v30h-8V12z" />
      <path d="M20 42h24M32 42v10" />
      <circle cx="32" cy="55" r="3" />
    </>
  ),
  mask: (
    <>
      <path d="M14 14c12-4 24-4 36 0 0 22-6 36-18 40-12-4-18-18-18-40z" />
      <path d="M22 26c2-2 6-2 8 0M34 26c2-2 6-2 8 0M26 40c4 2 8 2 12 0" />
    </>
  ),
  hydra: (
    <>
      <path d="M32 56V36M32 36c-8 0-12-8-14-22M32 36c8 0 12-8 14-22M32 36V12" />
      <circle cx="18" cy="12" r="3" />
      <circle cx="46" cy="12" r="3" />
      <circle cx="32" cy="10" r="3" />
      <path d="M22 56h20" />
    </>
  ),
  gorgon: (
    <>
      <circle cx="32" cy="34" r="12" />
      <path d="M22 26c-6-2-10-8-10-14M42 26c6-2 10-8 10-14M26 23c-2-6 0-12 4-14M38 23c2-6 0-12-4-14M20 34c-6 0-10 4-10 10M44 34c6 0 10 4 10 10" />
      <path d="M28 33h.01M36 33h.01M28 40h8" />
    </>
  ),
  colossus: (
    <>
      <path d="M32 14v10M24 24h16l-2 16h-12zM26 40l-4 16M38 40l4 16M24 26l-10 6M40 26l10-10" />
      <circle cx="32" cy="10" r="4" />
      <path d="M26 6l-2-4M32 5V1M38 6l2-4" />
    </>
  ),
  tree: (
    <>
      <path d="M32 58V20" />
      <path d="M32 30c-10 0-18-6-20-16M32 30c10 0 18-6 20-16M32 22c-6 0-10-4-12-10M32 22c6 0 10-4 12-10" />
      <path d="M32 50c-6 0-14 4-18 8M32 50c6 0 14 4 18 8" />
    </>
  ),
  boar: (
    <>
      <path d="M12 30c0-8 8-14 20-14s20 6 20 14-8 16-20 16-20-8-20-16z" />
      <path d="M22 40c-2 4-6 6-10 6M42 40c2 4 6 6 10 6M16 18l4 6M48 18l-4 6" />
      <path d="M26 30h.01M38 30h.01M28 38h8" />
    </>
  ),
  valkyrie: (
    <>
      <path d="M22 50V34c0-8 4-14 10-14s10 6 10 14v16z" />
      <path d="M22 34C16 30 10 22 8 12c6 4 10 6 14 6M42 34c6-4 12-12 14-22-6 4-10 6-14 6" />
      <path d="M32 20v30" />
    </>
  ),
  dragon: (
    <>
      <path d="M10 50c10-2 16-10 18-20 2-10 10-18 22-18l4 6-8 2c-4 0-6 4-6 8 6-2 12 0 14 6-8-2-14 2-16 8-2 6-10 10-28 8z" />
      <path d="M46 16h.01" />
    </>
  ),
  troll: (
    <>
      <path d="M20 24c0-8 6-14 12-14s12 6 12 14v8c0 10-6 18-12 18s-12-8-12-18z" />
      <path d="M20 22c-4-4-8-4-10-2M44 22c4-4 8-4 10-2M26 28h.01M38 28h.01M26 40l2-4 4 4 4-4 2 4" />
    </>
  ),
  thread: (
    <>
      <path d="M24 8h16M24 56h16M28 8v48M36 8v48" />
      <path d="M28 20c-8 4 8 8 0 12s8 8 0 12" />
      <path d="M36 32c8 2 14 8 16 18" />
    </>
  ),
  beast: (
    <>
      <path d="M14 10c6 14 8 28 4 44M26 8c6 16 6 32 2 48M38 8c6 16 6 32 2 48M50 10c4 14 4 28 0 44" />
    </>
  ),
};

export function Sigil({
  name,
  size = 64,
  className,
  title,
}: {
  name: SigilKey;
  size?: number;
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {glyphs[name]}
    </svg>
  );
}

/** A sigil framed in a bronze medallion. */
export function Medallion({
  name,
  size = 96,
  tone = "gold",
  className = "",
  title,
}: {
  name: SigilKey;
  size?: number;
  tone?: "gold" | "frost" | "ember";
  className?: string;
  title?: string;
}) {
  const color = tone === "frost" ? "text-frost" : tone === "ember" ? "text-ember" : "text-gold-bright";
  return (
    <span
      className={`relative inline-grid place-items-center rounded-full ${color} ${className}`}
      style={{
        width: size,
        height: size,
        background:
          "radial-gradient(circle at 35% 30%, rgba(255,240,200,.10), transparent 55%), radial-gradient(circle, #1f1b17 0%, #0d0b0a 72%)",
        boxShadow: "inset 0 0 0 1px rgba(201,164,92,.45), inset 0 0 0 5px rgba(10,9,8,.9), inset 0 0 0 6px rgba(154,106,58,.35), 0 10px 30px rgba(0,0,0,.45)",
      }}
    >
      <Sigil name={name} size={Math.round(size * 0.56)} title={title} />
    </span>
  );
}
