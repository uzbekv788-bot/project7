import type { Palette } from "@/core/styles/types";

/** Built-in abstract vector covers. Drawn in a 1000×1000 box and cropped like `object-fit: cover`. */
export function BuiltinCover({
  name,
  palette,
  fit = "cover",
}: {
  name: string;
  palette: Palette;
  fit?: "cover" | "contain";
}) {
  const p = palette;
  const par = fit === "cover" ? "xMidYMid slice" : "xMidYMid meet";
  const common = {
    viewBox: "0 0 1000 1000",
    preserveAspectRatio: par,
    width: "100%",
    height: "100%",
    "aria-hidden": true,
  } as const;
  switch (name) {
    case "blocks":
      return (
        <svg {...common}>
          <rect width="1000" height="1000" fill={p.surface} />
          <rect x="0" y="0" width="560" height="560" fill={p.text} />
          <rect x="560" y="560" width="440" height="440" fill={p.accent} />
          <circle cx="780" cy="280" r="160" fill="none" stroke={p.text} strokeWidth="28" />
          <rect x="120" y="680" width="320" height="28" fill={p.text} />
          <rect x="120" y="760" width="200" height="28" fill={p.text} />
        </svg>
      );
    case "orbit":
      return (
        <svg {...common}>
          <rect width="1000" height="1000" fill={p.surface} />
          {[120, 220, 320, 420, 520, 620].map((r, i) => (
            <circle
              key={r}
              cx="640"
              cy="420"
              r={r}
              fill="none"
              stroke={p.muted}
              strokeOpacity={0.5 - i * 0.06}
              strokeWidth="2"
            />
          ))}
          <circle cx="640" cy="420" r="64" fill={p.accent} />
          <circle cx="210" cy="640" r="14" fill={p.text} />
          <circle cx="860" cy="760" r="8" fill={p.accent} />
        </svg>
      );
    case "arch":
      return (
        <svg {...common}>
          <rect width="1000" height="1000" fill={p.surface} />
          <path d="M120 1000 V520 a260 260 0 0 1 520 0 V1000 Z" fill={p.accent} />
          <path d="M440 1000 V640 a220 220 0 0 1 440 0 V1000 Z" fill={p.accent2} />
          <circle cx="760" cy="260" r="90" fill={p.bg} />
          <path d="M0 860 H1000" stroke={p.bg} strokeWidth="6" />
        </svg>
      );
    case "bars":
      return (
        <svg {...common}>
          <rect width="1000" height="1000" fill={p.surface} />
          {[200, 400, 600, 800].map((y) => (
            <line key={y} x1="0" y1={y} x2="1000" y2={y} stroke={p.line} strokeWidth="2" />
          ))}
          {[260, 380, 330, 520, 610, 760].map((h, i) => (
            <rect
              key={i}
              x={110 + i * 140}
              y={900 - h}
              width="84"
              height={h}
              fill={i === 5 ? p.accent : p.muted}
              fillOpacity={i === 5 ? 1 : 0.35}
            />
          ))}
          <polyline
            points="152,560 292,470 432,520 572,330 712,250 852,120"
            fill="none"
            stroke={p.accent2}
            strokeWidth="8"
          />
        </svg>
      );
    default:
      // grid (editorial)
      return (
        <svg {...common}>
          <rect width="1000" height="1000" fill={p.surface} />
          {Array.from({ length: 11 }, (_, i) => (
            <g key={i}>
              <line x1={i * 100} y1="0" x2={i * 100} y2="1000" stroke={p.line} strokeWidth="2" />
              <line x1="0" y1={i * 100} x2="1000" y2={i * 100} stroke={p.line} strokeWidth="2" />
            </g>
          ))}
          <circle cx="600" cy="400" r="300" fill="none" stroke={p.text} strokeWidth="4" />
          <rect x="200" y="600" width="300" height="300" fill={p.accent} />
          <rect x="600" y="100" width="100" height="300" fill={p.accent2} />
        </svg>
      );
  }
}
