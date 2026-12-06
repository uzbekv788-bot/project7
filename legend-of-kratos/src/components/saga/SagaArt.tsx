/**
 * Original illustrations for the eight Saga scenes. Pure SVG and gradients,
 * drawn for this site. Kratos is never depicted; each scene works through
 * places, objects and light.
 */

export type ArtId = "olympus" | "blades" | "tragedy" | "fall" | "voyage" | "father" | "realms" | "transformation";

function Columns({ fill = "#1b1611", count = 6, y = 260, h = 520, spread = 1600 }: { fill?: string; count?: number; y?: number; h?: number; spread?: number }) {
  return (
    <g>
      {Array.from({ length: count }).map((_, i) => {
        const x = (spread / (count - 1)) * i;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect x="-48" y="-18" width="96" height="20" fill={fill} />
            <path d={`M-36 0 L-31 ${h} L31 ${h} L36 0 Z`} fill={fill} />
            <rect x="-44" y={h} width="88" height="18" fill={fill} />
          </g>
        );
      })}
    </g>
  );
}

/** Background layer (moves least). */
export function ArtBack({ id }: { id: ArtId }) {
  switch (id) {
    case "olympus":
      return (
        <div className="absolute inset-0" style={{ background: "radial-gradient(60% 55% at 50% 18%, rgba(255,226,170,.55), rgba(201,164,92,.18) 45%, transparent 75%), linear-gradient(180deg,#2a2016 0%,#120e0a 70%)" }} />
      );
    case "blades":
      return <div className="absolute inset-0" style={{ background: "radial-gradient(50% 50% at 50% 55%, rgba(224,112,42,.35), rgba(142,27,27,.18) 50%, transparent 75%), #0b0807" }} />;
    case "tragedy":
      return <div className="absolute inset-0" style={{ background: "radial-gradient(40% 40% at 50% 60%, rgba(255,190,120,.18), transparent 70%), linear-gradient(180deg,#151312 0%,#0a0908 100%)" }} />;
    case "fall":
      return <div className="absolute inset-0" style={{ background: "radial-gradient(70% 60% at 50% 0%, rgba(179,38,30,.55), transparent 70%), linear-gradient(180deg,#2b0f0c 0%,#0d0707 80%)" }} />;
    case "voyage":
      return <div className="absolute inset-0" style={{ background: "linear-gradient(180deg,#3a1a12 0%,#1c1a1d 38%,#16222a 52%,#0b1216 100%)" }} />;
    case "father":
      return <div className="absolute inset-0" style={{ background: "radial-gradient(60% 50% at 70% 20%, rgba(220,236,242,.22), transparent 70%), linear-gradient(180deg,#18232a 0%,#0c1216 100%)" }} />;
    case "realms":
      return <div className="absolute inset-0" style={{ background: "radial-gradient(55% 60% at 50% 50%, rgba(127,178,165,.22), rgba(156,195,213,.08) 50%, transparent 75%), #090d10" }} />;
    case "transformation":
      return <div className="absolute inset-0" style={{ background: "radial-gradient(45% 55% at 50% 45%, rgba(230,198,126,.32), rgba(156,195,213,.12) 50%, transparent 75%), #0b0b0c" }} />;
  }
}

/** Middle layer (main silhouette). */
export function ArtMid({ id }: { id: ArtId }) {
  const svg = (children: React.ReactNode, vb = "0 0 1600 900") => (
    <svg viewBox={vb} preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      {children}
    </svg>
  );
  switch (id) {
    case "olympus":
      return svg(
        <>
          <path d="M0 900 L0 700 Q300 640 520 560 L800 300 L1080 560 Q1300 640 1600 700 L1600 900 Z" fill="#1d1712" />
          <path d="M640 430 L800 300 L960 430 Z" fill="#2c241b" />
          <g transform="translate(560 330) scale(.3)">
            <Columns fill="#3a3024" count={5} y={0} h={420} spread={1600} />
          </g>
          <rect x="540" y="320" width="520" height="22" fill="#3a3024" />
          <path d="M520 322 L800 230 L1080 322 Z" fill="#3a3024" />
        </>,
      );
    case "blades":
      return svg(
        <g fill="none" strokeLinecap="round">
          {/* Two curved blades, crossed */}
          <g transform="translate(800 470) rotate(-28)">
            <path d="M0 -40 C 60 -140 70 -260 20 -360 C 100 -260 110 -120 30 -20 Z" fill="#3b332b" stroke="#e0702a" strokeOpacity=".7" strokeWidth="3" />
            <rect x="-12" y="-40" width="40" height="70" fill="#2a221b" />
          </g>
          <g transform="translate(800 470) rotate(28) scale(-1 1)">
            <path d="M0 -40 C 60 -140 70 -260 20 -360 C 100 -260 110 -120 30 -20 Z" fill="#3b332b" stroke="#e0702a" strokeOpacity=".7" strokeWidth="3" />
            <rect x="-12" y="-40" width="40" height="70" fill="#2a221b" />
          </g>
          {/* Chains */}
          {Array.from({ length: 16 }).map((_, i) => (
            <ellipse key={`l${i}`} cx={790 - i * 42} cy={520 + Math.sin(i / 2) * 40 + i * 12} rx="16" ry="9" stroke="#6b6259" strokeWidth="5" transform={`rotate(${i % 2 ? 70 : 0} ${790 - i * 42} ${520 + Math.sin(i / 2) * 40 + i * 12})`} />
          ))}
          {Array.from({ length: 16 }).map((_, i) => (
            <ellipse key={`r${i}`} cx={810 + i * 42} cy={520 + Math.sin(i / 2) * 40 + i * 12} rx="16" ry="9" stroke="#6b6259" strokeWidth="5" transform={`rotate(${i % 2 ? 70 : 0} ${810 + i * 42} ${520 + Math.sin(i / 2) * 40 + i * 12})`} />
          ))}
        </g>,
      );
    case "tragedy":
      return svg(
        <>
          <rect x="0" y="720" width="1600" height="180" fill="#0d0c0b" />
          <g transform="translate(800 720)">
            <path d="M-300 0 L-300 -260 L300 -260 L300 0 Z" fill="#1a1715" />
            <path d="M-340 -260 L0 -400 L340 -260 Z" fill="#1f1b18" />
            {[-220, -110, 0, 110, 220].map((x) => (
              <rect key={x} x={x - 20} y="-250" width="40" height="250" fill="#26211d" />
            ))}
            <rect x="-60" y="-160" width="120" height="160" fill="#0a0908" />
            {/* single flame */}
            <ellipse cx="0" cy="-60" rx="10" ry="22" fill="rgba(255,200,120,.75)" className="flicker" />
            <rect x="-4" y="-40" width="8" height="40" fill="#cdbfa6" />
          </g>
        </>,
      );
    case "fall":
      return svg(
        <>
          <path d="M0 900 L0 760 Q400 700 800 740 T1600 720 L1600 900 Z" fill="#120a09" />
          {/* toppling columns */}
          <g transform="translate(330 300) rotate(-14)">
            <rect x="-40" y="0" width="80" height="460" fill="#2a1d19" />
            <rect x="-55" y="-16" width="110" height="20" fill="#2a1d19" />
          </g>
          <g transform="translate(1240 260) rotate(18)">
            <rect x="-40" y="0" width="80" height="500" fill="#2a1d19" />
            <rect x="-55" y="-16" width="110" height="20" fill="#2a1d19" />
          </g>
          <g transform="translate(800 420)">
            <path d="M-50 340 L-44 0 L10 -40 L44 20 L50 340 Z" fill="#331f1a" />
          </g>
          {/* lightning */}
          <path d="M980 0 L940 140 L990 150 L920 330 L1010 170 L960 160 L1010 0 Z" fill="rgba(255,235,200,.55)" />
        </>,
      );
    case "voyage":
      return svg(
        <>
          <rect x="0" y="470" width="1600" height="430" fill="#0c1519" />
          {Array.from({ length: 9 }).map((_, i) => (
            <path key={i} d={`M0 ${500 + i * 45} Q400 ${490 + i * 45} 800 ${500 + i * 45} T1600 ${500 + i * 45}`} stroke="rgba(156,195,213,.12)" strokeWidth="2" fill="none" />
          ))}
          {/* boat */}
          <g transform="translate(860 520)">
            <path d="M-90 0 Q0 30 90 0 L70 18 Q0 34 -70 18 Z" fill="#0a0908" />
            <rect x="-3" y="-120" width="5" height="120" fill="#0a0908" />
            <path d="M2 -118 L70 -40 L2 -30 Z" fill="#14110f" />
          </g>
          {/* distant mountains */}
          <path d="M1000 470 L1120 380 L1200 430 L1300 340 L1460 470 Z" fill="#141d22" />
        </>,
      );
    case "father":
      return svg(
        <>
          {/* pine forest */}
          {Array.from({ length: 22 }).map((_, i) => {
            const x = (i * 83) % 1600;
            const h = 260 + ((i * 47) % 200);
            const base = 700 + ((i * 13) % 40);
            return <path key={i} d={`M${x} ${base - h} L${x - 50} ${base} L${x + 50} ${base} Z`} fill={i % 3 ? "#0f181d" : "#121d23"} />;
          })}
          <rect x="0" y="700" width="1600" height="200" fill="#dbe8ee" opacity=".1" />
          <path d="M0 740 Q800 690 1600 740 L1600 900 L0 900 Z" fill="#1b252b" />
          {/* two trails of footprints: large and small */}
          {Array.from({ length: 9 }).map((_, i) => (
            <g key={i}>
              <ellipse cx={620 + i * 70} cy={880 - i * 18} rx={14 - i * 0.9} ry={6 - i * 0.4} fill="rgba(10,14,17,.8)" />
              <ellipse cx={700 + i * 66} cy={890 - i * 18} rx={9 - i * 0.6} ry={4 - i * 0.25} fill="rgba(10,14,17,.8)" />
            </g>
          ))}
        </>,
      );
    case "realms":
      return svg(
        <g fill="none" stroke="rgba(156,195,213,.55)" strokeWidth="2">
          <circle cx="800" cy="450" r="300" strokeOpacity=".25" />
          <circle cx="800" cy="450" r="180" strokeOpacity=".2" />
          {Array.from({ length: 9 }).map((_, i) => {
            const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
            const x = 800 + Math.cos(a) * 300;
            const y = 450 + Math.sin(a) * 300;
            return (
              <g key={i}>
                <line x1="800" y1="450" x2={x} y2={y} strokeOpacity=".25" />
                <circle cx={x} cy={y} r="22" fill="#0e1a1f" stroke="rgba(127,178,165,.8)" />
                <circle cx={x} cy={y} r="5" fill="rgba(220,236,242,.9)" stroke="none" />
              </g>
            );
          })}
          {/* trunk + roots */}
          <path d="M800 160 C 790 300 810 600 800 760 M800 300 C 700 250 620 220 560 160 M800 300 C 900 250 980 220 1040 160 M800 680 C 700 720 620 760 540 780 M800 680 C 900 720 980 760 1060 780" stroke="rgba(201,164,92,.6)" strokeWidth="6" />
        </g>,
      );
    case "transformation":
      return svg(
        <>
          <rect x="520" y="140" width="560" height="620" fill="#15130f" stroke="#3a3024" strokeWidth="6" />
          <rect x="550" y="170" width="500" height="560" fill="none" stroke="rgba(201,164,92,.35)" strokeWidth="2" />
          {/* abstract mural: a rising light and many small figures */}
          <circle cx="800" cy="360" r="90" fill="rgba(230,198,126,.25)" />
          <circle cx="800" cy="360" r="40" fill="rgba(255,240,210,.55)" />
          {Array.from({ length: 13 }).map((_, i) => (
            <g key={i} transform={`translate(${590 + i * 35} ${620 - Math.abs(6 - i) * 8})`}>
              <circle cx="0" cy="-36" r="7" fill="rgba(217,205,180,.45)" />
              <path d="M-8 -26 L8 -26 L10 10 L-10 10 Z" fill="rgba(217,205,180,.35)" />
            </g>
          ))}
          {Array.from({ length: 24 }).map((_, i) => (
            <text key={i} x={560 + (i % 12) * 42} y={i < 12 ? 200 : 712} fontSize="22" fill="rgba(201,164,92,.5)" fontFamily="Noto Sans Runic">
              {"ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ"[i % 12]}
            </text>
          ))}
        </>,
      );
  }
}

/** Foreground particles: embers, ash, rain or snow. */
export function ArtFront({ id }: { id: ArtId }) {
  const kind: Record<ArtId, "ember" | "ash" | "rain" | "snow" | "none"> = {
    olympus: "none",
    blades: "ember",
    tragedy: "ash",
    fall: "rain",
    voyage: "none",
    father: "snow",
    realms: "snow",
    transformation: "ember",
  };
  const k = kind[id];
  if (k === "none") return null;
  const n = k === "rain" ? 60 : 26;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: n }).map((_, i) => {
        const left = (i * 37 + 11) % 100;
        const delay = (i * 0.61) % 8;
        if (k === "ember")
          return <span key={i} className="ember" style={{ left: `${left}%`, animationDelay: `${delay}s`, animationDuration: `${8 + (i % 6)}s`, ["--drift" as string]: `${((i % 5) - 2) * 20}px` }} />;
        if (k === "rain")
          return (
            <span
              key={i}
              className="flake"
              style={{ left: `${left}%`, width: 1, height: 26, borderRadius: 0, background: "rgba(220,200,190,.35)", animationDelay: `${delay * 0.3}s`, animationDuration: `${0.9 + (i % 5) * 0.15}s`, ["--drift" as string]: "-60px" }}
            />
          );
        const size = 2 + (i % 3);
        return (
          <span
            key={i}
            className="flake"
            style={{
              left: `${left}%`,
              width: size,
              height: size,
              background: k === "ash" ? "rgba(160,150,140,.7)" : undefined,
              animationDelay: `${delay}s`,
              animationDuration: `${12 + (i % 7) * 2}s`,
              ["--drift" as string]: `${((i % 7) - 3) * 18}px`,
            }}
          />
        );
      })}
    </div>
  );
}
