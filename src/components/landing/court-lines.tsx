import { cn } from "@/lib/cn";

/** Half court seen from above (FIBA proportions), drawn in chalk lines. Decorative. */
export function CourtLines({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 500 470"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      className={cn("pointer-events-none", className)}
      aria-hidden
    >
      <rect x="1.5" y="1.5" width="497" height="467" />
      {/* Paint and free-throw circle */}
      <rect x="168" y="1.5" width="164" height="192" />
      <circle cx="250" cy="193" r="60" />
      {/* Backboard and rim */}
      <path d="M220 40h60" />
      <circle cx="250" cy="52" r="8" />
      {/* Three-point line */}
      <path d="M30 1.5V99A225 225 0 0 0 470 99V1.5" />
      {/* Centre circle */}
      <path d="M190 468.5a60 60 0 0 1 120 0" />
    </svg>
  );
}
