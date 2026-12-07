"use client";

import { useMemo } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";

type Particle = {
  id: number;
  kind: "flame" | "ember";
  x: number;
  rise: number;
  size: number;
  rotate: number;
  delay: number;
  duration: number;
};

function makeParticles(originY: number, count: number): Particle[] {
  return Array.from({ length: count }, (_, id) => {
    const kind = id % 3 === 0 ? "ember" : "flame";
    return {
      id,
      kind,
      // Narrow column that widens as it rises, like a plume.
      x: (Math.random() - 0.5) * (kind === "ember" ? 260 : 180),
      rise: originY * (0.55 + Math.random() * 0.5),
      size: kind === "ember" ? 4 + Math.random() * 6 : 22 + Math.random() * 26,
      rotate: (Math.random() - 0.5) * 50,
      delay: Math.random() * 0.25,
      duration: 1 + Math.random() * 0.9,
    };
  });
}

function Flame({ size }: { size: number }) {
  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 24 31" aria-hidden>
      <path
        d="M12 1C12 1 2 11 2 19a10 10 0 0 0 20 0C22 11 12 1 12 1Z"
        fill="url(#pickup-flame-outer)"
      />
      <path d="M12 12s-5 5-5 9a5 5 0 0 0 10 0c0-4-5-9-5-9Z" fill="url(#pickup-flame-inner)" />
    </svg>
  );
}

/**
 * Full-screen plume of flames rising from the origin point. Purely decorative:
 * pointer-events none, removed by the parent after ~2s.
 */
export function FireBurst({ origin }: { origin: { x: number; y: number } }) {
  const particles = useMemo(() => makeParticles(origin.y, 26), [origin.y]);

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="pickup-flame-outer" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ea580c" />
            <stop offset="0.55" stopColor="#f97316" />
            <stop offset="1" stopColor="#fbbf24" />
          </linearGradient>
          <linearGradient id="pickup-flame-inner" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fde68a" />
            <stop offset="1" stopColor="#fff7ed" />
          </linearGradient>
        </defs>
      </svg>

      {/* Warm flash from the bottom of the screen */}
      <motion.div
        className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-orange-500/35 via-orange-500/10 to-transparent"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0] }}
        transition={{ duration: 1.4, ease: "easeOut" }}
      />

      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute"
          style={{ left: origin.x, top: origin.y, translateX: "-50%", translateY: "-50%" }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
          animate={{
            x: [0, p.x * 0.4, p.x],
            y: [0, -p.rise * 0.45, -p.rise],
            opacity: [0, 1, 0],
            scale: p.kind === "flame" ? [0.4, 1.1, 0.5] : [1, 1, 0.3],
            rotate: [0, p.rotate * 0.5, p.rotate],
          }}
          transition={{ duration: p.duration, delay: p.delay, ease: [0.22, 1, 0.36, 1] }}
        >
          {p.kind === "flame" ? (
            <Flame size={p.size} />
          ) : (
            <span
              className="block rounded-full bg-amber-300 shadow-[0_0_10px_3px_rgba(251,146,60,0.8)]"
              style={{ width: p.size, height: p.size }}
            />
          )}
        </motion.div>
      ))}

      <motion.span
        className="absolute text-2xl font-black text-brand drop-shadow-[0_2px_8px_rgba(249,115,22,0.6)]"
        style={{ left: origin.x, top: origin.y, translateX: "-50%" }}
        initial={{ y: -10, opacity: 0, scale: 0.6 }}
        animate={{ y: -130, opacity: [0, 1, 1, 0], scale: 1.2 }}
        transition={{ duration: 1.2, ease: "easeOut" }}
      >
        +1 🔥
      </motion.span>
    </div>,
    document.body,
  );
}
