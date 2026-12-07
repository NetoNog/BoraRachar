"use client";

import { useRef, useState, useTransition } from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { Flame } from "lucide-react";
import { toast } from "sonner";
import { hypeEventAction } from "@/app/actions/events";
import { useEventLive } from "@/components/events/event-live-provider";
import { FireBurst } from "@/components/events/fire-burst";
import { compactNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

type Burst = { id: number; origin: { x: number; y: number } };

export function HypeButton({
  eventId,
  initialHyped,
  closed = false,
}: {
  eventId: string;
  initialHyped: boolean;
  closed?: boolean;
}) {
  const { hypeCount, setHypeCount } = useEventLive();
  const [hyped, setHyped] = useState(initialHyped);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [, startTransition] = useTransition();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const controls = useAnimationControls();
  const reduceMotion = useReducedMotion();

  function launchBurst() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect || reduceMotion) return;
    const burst = { id: Date.now(), origin: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } };
    setBursts((list) => [...list, burst]);
    window.setTimeout(() => setBursts((list) => list.filter((b) => b.id !== burst.id)), 2400);
  }

  function handleClick() {
    if (closed) return;
    if (hyped) {
      // Already hyped: a quick "nope" wiggle instead of another burst.
      void controls.start({ x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.35 } });
      toast("Você já deu hype nesse racha 🔥", { id: `hyped-${eventId}` });
      return;
    }

    setHyped(true);
    setHypeCount((count) => count + 1);
    launchBurst();
    navigator.vibrate?.([20, 30, 40]);
    void controls.start({ scale: [1, 0.9, 1.08, 1], transition: { duration: 0.45, ease: "easeOut" } });

    startTransition(async () => {
      const result = await hypeEventAction(eventId);
      if (!result.ok) {
        setHyped(false);
        setHypeCount((count) => Math.max(count - 1, 0));
        toast.error(result.error);
        return;
      }
      setHypeCount(result.data.hypeCount);
    });
  }

  return (
    <>
      <motion.button
        ref={buttonRef}
        type="button"
        animate={controls}
        onClick={handleClick}
        disabled={closed}
        aria-pressed={hyped}
        aria-label={hyped ? `Você deu hype. ${hypeCount} hypes` : `Dar hype. ${hypeCount} hypes`}
        data-tour="hype"
        className={cn(
          "relative flex w-full items-center gap-4 overflow-hidden rounded-3xl p-3 pr-5 text-left",
          "transition-colors duration-300 disabled:opacity-60",
          hyped
            ? "bg-gradient-to-r from-orange-500 via-orange-600 to-red-600 text-white shadow-[0_14px_34px_-12px_rgba(249,115,22,0.9)]"
            : "border border-line bg-surface-2 text-fg",
        )}
      >
        <span
          className={cn(
            "relative grid size-14 shrink-0 place-items-center rounded-2xl",
            hyped ? "bg-white/20" : "bg-brand-soft text-brand",
          )}
        >
          <motion.span
            animate={
              hyped && !reduceMotion
                ? { scale: [1, 1.12, 0.95, 1.06, 1], rotate: [0, -4, 3, -2, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={hyped ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
          >
            <Flame className="size-7" fill="currentColor" />
          </motion.span>
        </span>

        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold">
            {closed ? "Racha encerrado" : hyped ? "Hype dado!" : "Dar hype"}
          </span>
          <span className={cn("block text-xs", hyped ? "text-white/80" : "text-muted")}>
            {hyped ? "Esse racha subiu no ranking da cidade" : "Toque para subir esse racha no ranking"}
          </span>
        </span>

        <span className="relative h-8 min-w-10 overflow-hidden text-right text-2xl font-black tabular-nums">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={hypeCount}
              className="block"
              initial={reduceMotion ? false : { y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduceMotion ? undefined : { y: -24, opacity: 0 }}
              transition={{ type: "spring", duration: 0.35, bounce: 0.3 }}
            >
              {compactNumber(hypeCount)}
            </motion.span>
          </AnimatePresence>
        </span>
      </motion.button>

      {bursts.map((b) => (
        <FireBurst key={b.id} origin={b.origin} />
      ))}
    </>
  );
}
