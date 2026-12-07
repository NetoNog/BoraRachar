import { cn } from "@/lib/cn";

// Deterministic palette per event so cards look varied without photo uploads.
const PALETTES = [
  ["#f97316", "#7c2d12"],
  ["#fb923c", "#9a3412"],
  ["#ea580c", "#431407"],
  ["#f59e0b", "#78350f"],
  ["#ef4444", "#7f1d1d"],
] as const;

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Stylized half-court illustration used as the event cover. */
export function CourtArt({ seed, className }: { seed: string; className?: string }) {
  const h = hash(seed);
  const [from, to] = PALETTES[h % PALETTES.length]!;
  const flip = h % 2 === 0;
  const gradientId = `court-${h}`;

  return (
    <div className={cn("relative overflow-hidden", className)} aria-hidden>
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        </defs>
        <rect width="400" height="240" fill={`url(#${gradientId})`} />
        <g
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="3"
          transform={flip ? "translate(400 0) scale(-1 1)" : undefined}
        >
          <rect x="-10" y="70" width="130" height="100" />
          <circle cx="120" cy="120" r="50" />
          <path d="M-10 20 A 210 210 0 0 1 -10 220" transform="translate(40 0)" />
          <path d="M30 0 Q 230 120 30 240" />
          <circle cx="400" cy="120" r="60" />
          <line x1="400" y1="0" x2="400" y2="240" />
          <circle cx="22" cy="120" r="9" />
        </g>
        <g transform={`translate(${flip ? 90 : 310} ${70 + (h % 40)}) rotate(${h % 60})`} opacity="0.9">
          <circle r="34" fill="#f97316" stroke="#1f1307" strokeWidth="3" />
          <g fill="none" stroke="#1f1307" strokeWidth="3">
            <line x1="-34" y1="0" x2="34" y2="0" />
            <line x1="0" y1="-34" x2="0" y2="34" />
            <path d="M-24 -24 Q -8 0 -24 24" />
            <path d="M24 -24 Q 8 0 24 24" />
          </g>
        </g>
      </svg>
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
    </div>
  );
}
