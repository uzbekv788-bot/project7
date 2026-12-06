/**
 * Static fallback for the 3D hero: used while WebGL loads, when the visitor
 * prefers reduced motion, or when WebGL is unavailable. Pure SVG + CSS.
 */
const embers = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i * 0.73) % 9,
  dur: 9 + ((i * 1.3) % 7),
  drift: ((i % 5) - 2) * 18,
  size: 2 + (i % 3),
}));

export function HeroFallback({ embersOn = true }: { embersOn?: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0b0807]" aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(28% 46% at 50% 42%, rgba(255,196,120,.42), rgba(224,112,42,.12) 45%, transparent 70%), radial-gradient(90% 60% at 50% 100%, rgba(142,27,27,.28), transparent 70%)",
        }}
      />
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="hf-col" x1="0" x2="1">
            <stop offset="0" stopColor="#15110d" />
            <stop offset=".5" stopColor="#2a221a" />
            <stop offset="1" stopColor="#120e0b" />
          </linearGradient>
          <linearGradient id="hf-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1a130e" />
            <stop offset="1" stopColor="#070605" />
          </linearGradient>
        </defs>
        {/* Gate */}
        <rect x="742" y="250" width="26" height="330" fill="#1b1510" />
        <rect x="832" y="250" width="26" height="330" fill="#1b1510" />
        <rect x="726" y="232" width="148" height="26" fill="#1b1510" />
        {/* Steps */}
        {Array.from({ length: 6 }).map((_, i) => (
          <rect key={i} x={560 - i * 40} y={580 + i * 14} width={480 + i * 80} height="14" fill={i % 2 ? "#17120e" : "#1f1812"} />
        ))}
        <rect x="0" y="664" width="1600" height="236" fill="url(#hf-floor)" />
        {/* Columns: near ones larger */}
        {[
          [420, 210, 0.62],
          [1180, 210, 0.62],
          [300, 150, 0.78],
          [1300, 150, 0.78],
          [140, 60, 1],
          [1460, 60, 1],
        ].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <rect x="-60" y="-14" width="120" height="26" fill="#120e0b" />
            <path d="M-46 12 L-40 700 L40 700 L46 12 Z" fill="url(#hf-col)" />
            {[-28, -14, 0, 14, 28].map((fx) => (
              <path key={fx} d={`M${fx} 14 L${fx * 0.88} 700`} stroke="#0c0a08" strokeWidth="3" opacity=".6" />
            ))}
            <rect x="-56" y="700" width="112" height="26" fill="#120e0b" />
          </g>
        ))}
        {/* Broken column */}
        <g transform="translate(1040 330) scale(.5)">
          <path d="M-44 120 L-40 700 L40 700 L44 60 L10 110 L-12 80 Z" fill="url(#hf-col)" />
        </g>
        {/* Braziers */}
        {[560, 1040].map((x) => (
          <g key={x} transform={`translate(${x} 640)`}>
            <path d="M-40 -60 Q0 -20 40 -60 L30 -50 Q0 -30 -30 -50 Z" fill="#6b4a2a" />
            <rect x="-6" y="-50" width="12" height="80" fill="#3a2c1e" />
            <ellipse cx="0" cy="-80" rx="34" ry="46" fill="rgba(255,150,60,.35)" className="flicker" />
            <ellipse cx="0" cy="-74" rx="16" ry="26" fill="rgba(255,220,150,.55)" className="flicker" />
          </g>
        ))}
      </svg>
      <div className="fog absolute inset-x-[-10%] bottom-[18%] h-40 bg-[radial-gradient(50%_50%_at_50%_50%,rgba(185,164,138,.12),transparent_70%)]" />
      {embersOn &&
        embers.map((e, i) => (
          <span
            key={i}
            className="ember"
            style={
              {
                left: `${e.left}%`,
                width: e.size,
                height: e.size,
                animationDelay: `${e.delay}s`,
                animationDuration: `${e.dur}s`,
                "--drift": `${e.drift}px`,
              } as React.CSSProperties
            }
          />
        ))}
    </div>
  );
}
