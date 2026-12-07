import { Sigil } from "@/components/Sigil";
import type { SigilKey } from "@/data/types";

/**
 * The card shown for a character with no official image yet: the site's own
 * emblem for that character (an attribute such as the owl or the trident, never
 * a likeness) on an era-toned plate, so no card is left empty.
 */
export function CharacterEmblem({
  sigil,
  era,
  name,
  size = "md",
  className = "",
}: {
  sigil: SigilKey;
  era: "greek" | "norse";
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const norse = era === "norse";
  const ink = norse ? "text-frost" : "text-gold";
  const glow = norse ? "rgba(156,195,213,.16)" : "rgba(201,162,74,.14)";
  const ring = norse ? "rgba(156,195,213,.28)" : "rgba(201,162,74,.32)";
  const glyph = size === "sm" ? "w-[58%]" : size === "lg" ? "w-[46%]" : "w-[50%]";
  return (
    <span
      role="img"
      aria-label={name}
      data-emblem
      className={`relative block h-full w-full overflow-hidden ${norse ? "bg-[#0b1115]" : "bg-[#110d0a]"} ${className}`}
      style={{
        backgroundImage: `radial-gradient(70% 55% at 50% 42%, ${glow}, transparent 70%), radial-gradient(120% 90% at 50% 120%, rgba(0,0,0,.7), transparent 60%)`,
      }}
    >
      {/* Concentric rings */}
      <svg aria-hidden viewBox="0 0 200 250" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <circle cx="100" cy="112" r="74" fill="none" stroke={ring} strokeWidth="0.8" />
        <circle cx="100" cy="112" r="66" fill="none" stroke={ring} strokeWidth="0.4" strokeDasharray="2 4" />
        <circle cx="100" cy="112" r="92" fill="none" stroke={ring} strokeOpacity=".45" strokeWidth="0.4" />
        {norse ? (
          // Knotwork bands, top and bottom
          <g fill="none" stroke={ring} strokeWidth="0.7">
            <path d="M10 14h180M10 236h180" strokeOpacity=".6" />
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d={`M${16 + i * 15} 20l7 7-7 7M${16 + i * 15} 230l7-7-7-7`} strokeOpacity=".5" />
            ))}
          </g>
        ) : (
          // Greek key (meander), top and bottom
          <g fill="none" stroke={ring} strokeWidth="0.7" strokeOpacity=".6">
            {Array.from({ length: 12 }, (_, i) => {
              const x = 10 + i * 15;
              return <path key={i} d={`M${x} 26v-12h12v8h-6v-4M${x} 224v12h12v-8h-6v4`} />;
            })}
          </g>
        )}
      </svg>
      <span className={`absolute left-1/2 top-[45%] block -translate-x-1/2 -translate-y-1/2 ${glyph} ${ink} opacity-80`}>
        <Sigil name={sigil} size={256} className="h-auto w-full drop-shadow-[0_0_18px_rgba(0,0,0,.6)]" />
      </span>
    </span>
  );
}
