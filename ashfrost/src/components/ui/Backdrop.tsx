"use client";
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef } from "react";

const spring = { stiffness: 50, damping: 20 };

/** Snow and sparks drawn over a picture, nearer flakes moving more than far ones. */
function Drift() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, c = el.getContext("2d")!;
    let raf = 0, last = performance.now(), px = 0;
    const size = () => { el.width = el.clientWidth; el.height = el.clientHeight; };
    size();
    const bits = Array.from({ length: 110 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.25 + Math.random() ** 2, spark: i % 4 === 0, p: Math.random() * 6 }));
    const move = (e: PointerEvent) => { px = e.clientX / innerWidth - 0.5; };
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000), w = el.width, h = el.height;
      last = now;
      c.clearRect(0, 0, w, h);
      for (const b of bits) {
        b.y += dt * (b.spark ? -0.07 : 0.09) * b.z; b.x += Math.sin(now / 1400 + b.p) * dt * 0.02;
        if (b.y > 1.03) b.y = -0.03; else if (b.y < -0.03) b.y = 1.03;
        c.globalAlpha = b.spark ? 0.45 + 0.4 * Math.sin(now / 180 + b.p) : 0.3 + b.z * 0.4;
        c.fillStyle = b.spark ? "#ff9d4d" : "#eef6ff";
        c.beginPath(); c.arc((((b.x - px * 0.09 * b.z) % 1) + 1) % 1 * w, b.y * h, (b.spark ? 1.4 : 2.3) * b.z + 0.4, 0, 7); c.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    addEventListener("resize", size);
    addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); removeEventListener("pointermove", move); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}

/** A picture filling its area, with a slow push in and depth that follows the pointer. `whole` keeps all of it in view over a blurred copy. */
export default function Backdrop({ src, alt, local, whole = false, className = "" }: { src: string; alt: string; local: boolean; whole?: boolean; className?: string }) {
  const still = useReducedMotion();
  const px = useSpring(0, spring), py = useSpring(0, spring);
  const x = useTransform(px, (v) => v * -34), y = useTransform(py, (v) => v * -20), rotateY = useTransform(px, (v) => v * 3), rotateX = useTransform(py, (v) => v * -2);
  useEffect(() => {
    if (still) return;
    const f = (e: PointerEvent) => { px.set(e.clientX / innerWidth - 0.5); py.set(e.clientY / innerHeight - 0.5); };
    addEventListener("pointermove", f, { passive: true });
    return () => removeEventListener("pointermove", f);
  }, [still, px, py]);
  return (
    <div className={`overflow-hidden bg-ink [perspective:1200px] ${className}`} data-backdrop>
      <AnimatePresence initial={false}>
        <motion.div key={src} className="absolute -inset-[5%]" style={{ x, y, rotateX, rotateY }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.1 }}>
          <motion.div className="absolute inset-0" initial={{ scale: 1 }} animate={{ scale: still ? 1 : 1.07 }} transition={{ duration: 16, ease: "easeOut" }}>
            {whole && <Image src={src} alt="" aria-hidden fill sizes="50vw" unoptimized={local} className="scale-110 object-cover opacity-60 blur-2xl" />}
            <Image src={src} alt={alt} fill sizes="100vw" priority unoptimized={local}
              className={whole ? "object-contain [mask-image:linear-gradient(to_bottom,transparent_calc(50%-28vw),#000_calc(50%-13vw),#000_calc(50%+13vw),transparent_calc(50%+28vw))] max-lg:[mask-image:none]" : "object-cover object-[50%_30%]"} />
          </motion.div>
        </motion.div>
      </AnimatePresence>
      {!still && <Drift />}
    </div>
  );
}
