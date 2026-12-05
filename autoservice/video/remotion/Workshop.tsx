import { AbsoluteFill, Easing, interpolate, random, Sequence, useCurrentFrame } from "remotion";

/* Usta Servis hero film, workshop part: lift bay → brake disc and sparks → diagnostics.
   Palette: graphite night, cold LED white, signal blue #2f6bff. */
const BLUE = "#2f6bff";
const S = 90; // frames per scene

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

function Fade({ children }: { children: React.ReactNode }) {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 10, S - 10, S], [0, 1, 1, 0], clamp);
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
}

/* drifting dust in light cones */
function Dust({ n, seed, area }: { n: number; seed: string; area: [number, number, number, number] }) {
  const f = useCurrentFrame();
  const [x0, y0, w, h] = area;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const x = x0 + random(`${seed}x${i}`) * w + Math.sin((f + i * 13) / 40) * 12;
        const y = y0 + ((random(`${seed}y${i}`) * h + f * (0.3 + random(`${seed}v${i}`) * 0.6)) % h);
        const r = 1 + random(`${seed}r${i}`) * 2.2;
        return <circle key={i} cx={x} cy={y} r={r} fill="#dfe8ff" opacity={0.15 + random(`${seed}o${i}`) * 0.35} />;
      })}
    </>
  );
}

/* ---------- 1. lift bay ---------- */
function LiftBay() {
  const f = useCurrentFrame();
  const lift = interpolate(f, [8, 80], [0, -150], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const zoom = interpolate(f, [0, S], [1, 1.08]);
  const lamp = (i: number) => interpolate(f, [4 + i * 5, 7 + i * 5, 9 + i * 5, 12 + i * 5], [0, 1, 0.5, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#06080d", transform: `scale(${zoom})` }}>
      <svg viewBox="0 0 1920 1080" width="1920" height="1080">
        <defs>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#cfdcff" stopOpacity="0.35" />
            <stop offset="1" stopColor="#cfdcff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#141a26" />
            <stop offset="1" stopColor="#07090e" />
          </linearGradient>
          <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a3550" />
            <stop offset="0.45" stopColor="#121827" />
            <stop offset="1" stopColor="#06080d" />
          </linearGradient>
          <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={BLUE} stopOpacity="0.45" />
            <stop offset="1" stopColor={BLUE} stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* back wall with panel seams */}
        <rect width="1920" height="760" fill="#0a0d14" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={i * 170 - 60} y={120} width={2} height={640} fill="#121828" />
        ))}
        <rect x="0" y="560" width="1920" height="10" fill="#10162a" />
        <rect x="0" y="566" width="1920" height="3" fill={BLUE} opacity={0.6 * lamp(5)} />
        {/* floor */}
        <rect y="760" width="1920" height="320" fill="url(#floor)" />
        <ellipse cx="960" cy="860" rx="700" ry="70" fill="url(#glow)" opacity={lamp(5)} />
        {/* ceiling LED strips and cones */}
        {[0, 1, 2, 3, 4].map((i) => {
          const x = 260 + i * 350;
          return (
            <g key={i} opacity={lamp(i)}>
              <polygon points={`${x - 60},60 ${x + 60},60 ${x + 260},900 ${x - 260},900`} fill="url(#cone)" />
              <rect x={x - 90} y="52" width="180" height="10" rx="5" fill="#eef3ff" />
            </g>
          );
        })}
        {/* two-post lift */}
        <rect x="430" y="300" width="46" height="470" fill="#1a2234" />
        <rect x="1444" y="300" width="46" height="470" fill="#1a2234" />
        <rect x="436" y="300" width="8" height="470" fill={BLUE} opacity="0.8" />
        <rect x="1476" y="300" width="8" height="470" fill={BLUE} opacity="0.8" />
        <g transform={`translate(0 ${lift})`}>
          <rect x="470" y="700" width="330" height="16" fill="#2b354b" />
          <rect x="1120" y="700" width="330" height="16" fill="#2b354b" />
          {/* sedan side silhouette */}
          <path
            d="M560 690 Q560 630 640 616 L820 600 Q910 500 1040 494 L1180 494 Q1270 500 1350 596 L1480 612 Q1540 624 1544 676 L1544 700 L560 700 Z"
            fill="url(#body)"
          />
          <path d="M850 598 Q920 520 1040 512 L1160 512 Q1240 518 1300 598 Z" fill="#1c2a4a" opacity="0.9" />
          <path d="M570 646 Q1000 610 1540 640" stroke="#9fb6ff" strokeOpacity="0.5" strokeWidth="3" fill="none" />
          <circle cx="720" cy="700" r="58" fill="#05070b" />
          <circle cx="720" cy="700" r="30" fill="#1b2232" stroke="#3a4560" strokeWidth="4" />
          <circle cx="1370" cy="700" r="58" fill="#05070b" />
          <circle cx="1370" cy="700" r="30" fill="#1b2232" stroke="#3a4560" strokeWidth="4" />
          <rect x="1526" y="640" width="18" height="16" rx="4" fill="#f1f5ff" opacity={lamp(4)} />
        </g>
        <Dust n={70} seed="bay" area={[200, 80, 1520, 800]} />
      </svg>
    </AbsoluteFill>
  );
}

/* ---------- 2. brake disc + sparks ---------- */
function Brake() {
  const f = useCurrentFrame();
  const rot = f * 9;
  const push = interpolate(f, [0, S], [1.05, 1.18]);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(60% 60% at 55% 50%, #121a2e 0%, #05070c 75%)" }}>
      {/* bokeh behind */}
      <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{ position: "absolute", filter: "blur(14px)" }}>
        {Array.from({ length: 14 }, (_, i) => (
          <circle
            key={i}
            cx={random(`bk${i}`) * 1920}
            cy={random(`bky${i}`) * 1080}
            r={30 + random(`bkr${i}`) * 70}
            fill={i % 3 === 0 ? BLUE : "#cfd9f5"}
            opacity={0.08 + random(`bko${i}`) * 0.12}
          />
        ))}
      </svg>
      <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{ position: "absolute", transform: `scale(${push})` }}>
        <defs>
          <radialGradient id="disc" cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#c9ced8" />
            <stop offset="0.6" stopColor="#6f7686" />
            <stop offset="1" stopColor="#2a2f3a" />
          </radialGradient>
          <linearGradient id="cal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4d86ff" />
            <stop offset="1" stopColor="#1638a8" />
          </linearGradient>
        </defs>
        <g transform={`translate(1060 560) rotate(${rot})`}>
          <circle r="380" fill="url(#disc)" />
          {Array.from({ length: 48 }, (_, i) => (
            <line key={i} x1="0" y1="-150" x2="0" y2="-372" stroke="#3a404c" strokeWidth="2" opacity="0.35" transform={`rotate(${i * 7.5})`} />
          ))}
          {Array.from({ length: 36 }, (_, i) => (
            <circle key={i} cx="0" cy={i % 2 ? -250 : -310} r="9" fill="#1d2129" transform={`rotate(${i * 10 + (i % 2) * 5})`} />
          ))}
          <circle r="150" fill="#3a404c" />
          <circle r="120" fill="#262b35" />
          {Array.from({ length: 5 }, (_, i) => (
            <circle key={i} cx="0" cy="-80" r="16" fill="#0d1016" transform={`rotate(${i * 72})`} />
          ))}
          <circle r="40" fill="#0d1016" />
        </g>
        {/* caliper, static */}
        <path d="M1300 250 Q1500 380 1500 560 Q1500 740 1300 870 L1230 800 Q1380 700 1380 560 Q1380 420 1230 320 Z" fill="url(#cal)" />
        <path d="M1310 280 Q1460 400 1462 560" stroke="#a9c3ff" strokeWidth="6" fill="none" opacity="0.6" />
        <text x="1395" y="575" fill="#eaf0ff" fontFamily="Arial Narrow, sans-serif" fontWeight="700" fontSize="44" letterSpacing="6" transform="rotate(90 1395 575)">
          USTA
        </text>
        {/* sparks from the contact point */}
        {Array.from({ length: 60 }, (_, i) => {
          const born = (i * 3) % 90;
          const age = (f - born + 90) % 90;
          if (age > 26) return null;
          const ang = (200 + random(`sa${i}`) * 50) * (Math.PI / 180);
          const v = 26 + random(`sv${i}`) * 24;
          const x = 700 + Math.cos(ang) * v * age;
          const y = 760 + Math.sin(ang) * v * age * -1 + 0.9 * age * age;
          const tail = 4;
          const x2 = x - Math.cos(ang) * v * tail;
          const y2 = y + Math.sin(ang) * v * tail - 0.9 * tail * (2 * age);
          return (
            <line key={i} x1={x} y1={y} x2={x2} y2={y2} stroke={age < 10 ? "#fff3d6" : "#ffb347"} strokeWidth={3} strokeLinecap="round" opacity={1 - age / 26} />
          );
        })}
        <circle cx="700" cy="760" r="40" fill="#ffcf80" opacity={0.35 + 0.15 * Math.sin(f)} style={{ filter: "blur(18px)" }} />
      </svg>
    </AbsoluteFill>
  );
}

/* ---------- 3. diagnostics ---------- */
function Diagnostics() {
  const f = useCurrentFrame();
  const pan = interpolate(f, [0, S], [-40, 40]);
  const needle = interpolate(f, [0, 30, 55, S], [-120, 40, 10, 22], clamp);
  const wave = (k: number, amp: number, freq: number) =>
    Array.from({ length: 120 }, (_, i) => {
      const x = i * 8;
      const y = Math.sin((i + f * 2 + k * 30) / freq) * amp + Math.sin((i + f) / (freq * 0.37)) * amp * 0.3;
      return `${i ? "L" : "M"}${x} ${y.toFixed(1)}`;
    }).join(" ");
  const rpm = Math.round(interpolate(f, [0, 30, 55, S], [800, 3400, 2100, 2350], clamp) / 10) * 10;
  return (
    <AbsoluteFill style={{ background: "#05070c" }}>
      <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{ transform: `translateX(${pan}px) scale(1.06)` }}>
        <defs>
          <radialGradient id="screenGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={BLUE} stopOpacity="0.35" />
            <stop offset="1" stopColor={BLUE} stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="960" cy="540" rx="900" ry="520" fill="url(#screenGlow)" />
        {/* engine bay hints */}
        <rect x="80" y="760" width="1760" height="320" fill="#0b0f18" />
        <rect x="160" y="800" width="420" height="160" rx="8" fill="#121827" />
        <rect x="1340" y="800" width="420" height="160" rx="8" fill="#121827" />
        <path d="M580 880 C 760 820, 1160 960, 1340 880" stroke="#2a3550" strokeWidth="18" fill="none" />
        {/* tablet */}
        <g transform="translate(470 170)">
          <rect width="980" height="620" rx="18" fill="#0d1220" stroke="#273352" strokeWidth="6" />
          <rect x="30" y="30" width="920" height="560" rx="6" fill="#070b14" />
          {[0, 1, 2, 3].map((i) => (
            <line key={i} x1="60" x2="620" y1={110 + i * 120} y2={110 + i * 120} stroke="#16203a" strokeWidth="2" />
          ))}
          <g transform="translate(60 170)">
            <path d={wave(0, 40, 9)} stroke={BLUE} strokeWidth="4" fill="none" transform="scale(0.58 1)" />
          </g>
          <g transform="translate(60 330)">
            <path d={wave(1, 26, 5)} stroke="#9fd0ff" strokeWidth="3" fill="none" transform="scale(0.58 1)" />
          </g>
          <g transform="translate(60 470)">
            <path d={wave(2, 18, 14)} stroke="#4fe3a1" strokeWidth="3" fill="none" transform="scale(0.58 1)" />
          </g>
          {/* gauge */}
          <g transform="translate(790 250)">
            <circle r="130" fill="none" stroke="#16203a" strokeWidth="18" />
            <path d="M-92 92 A130 130 0 1 1 92 92" fill="none" stroke={BLUE} strokeWidth="18" strokeDasharray="600" strokeDashoffset={interpolate(f, [0, 40], [600, 140], clamp)} />
            <line x1="0" y1="0" x2="0" y2="-110" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" transform={`rotate(${needle})`} />
            <circle r="14" fill="#ffffff" />
            <text y="80" textAnchor="middle" fill="#e9eef7" fontFamily="DejaVu Sans Mono, monospace" fontSize="40" fontWeight="700">
              {rpm}
            </text>
          </g>
          <g transform="translate(680 470)" fontFamily="DejaVu Sans Mono, monospace" fontSize="26" fill="#8fa3cc">
            <text>P0000</text>
            <text y="40" fill="#4fe3a1">OK</text>
          </g>
        </g>
        <Dust n={40} seed="diag" area={[0, 0, 1920, 1080]} />
      </svg>
    </AbsoluteFill>
  );
}

export const Workshop = () => (
  <AbsoluteFill style={{ background: "#05070c" }}>
    <Sequence durationInFrames={S}>
      <Fade>
        <LiftBay />
      </Fade>
    </Sequence>
    <Sequence from={S} durationInFrames={S}>
      <Fade>
        <Brake />
      </Fade>
    </Sequence>
    <Sequence from={S * 2} durationInFrames={S}>
      <Fade>
        <Diagnostics />
      </Fade>
    </Sequence>
  </AbsoluteFill>
);
