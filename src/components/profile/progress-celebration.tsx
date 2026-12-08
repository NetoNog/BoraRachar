"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { levelTitle } from "@/lib/levels";
import { TIER_LABELS } from "@/lib/achievements";
import { Button } from "@/components/ui/button";

// ---------------------------------------------------------------------------
// Tiny localStorage store: what this device has already celebrated.
// ---------------------------------------------------------------------------
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode / quota: celebrations just won't be remembered.
  }
  listeners.forEach((l) => l());
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function useSeen(key: string): string | null | undefined {
  // undefined during SSR/hydration: render nothing until the client knows.
  return useSyncExternalStore(subscribe, () => read(key), () => undefined);
}

type Unlock = { id: string; emoji: string; label: string; tier: number };

/**
 * Celebrates a new level and/or newly unlocked achievement tiers once per device.
 * The first time a device sees a player, progress is stored silently.
 */
export function ProgressCelebration({
  userId,
  level,
  achievements,
}: {
  userId: string;
  level?: number;
  achievements?: Unlock[];
}) {
  const levelKey = `pickup:level:${userId}`;
  const achievementsKey = `pickup:achievements:${userId}`;
  const seenLevel = useSeen(levelKey);
  const seenAchievements = useSeen(achievementsKey);
  const reduceMotion = useReducedMotion();

  const currentTiers = achievements ? JSON.stringify(Object.fromEntries(achievements.map((a) => [a.id, a.tier]))) : null;

  // First visit or progress that went down (left a racha): store silently.
  useEffect(() => {
    if (level !== undefined && seenLevel !== undefined && (seenLevel === null || Number(seenLevel) > level)) {
      write(levelKey, String(level));
    }
    if (currentTiers !== null && seenAchievements === null) write(achievementsKey, currentTiers);
  }, [level, seenLevel, levelKey, currentTiers, seenAchievements, achievementsKey]);

  if (seenLevel === undefined || seenAchievements === undefined) return null;

  const leveledUp = level !== undefined && seenLevel !== null && level > Number(seenLevel);
  const previousTiers: Record<string, number> = seenAchievements ? safeParse(seenAchievements) : {};
  const unlocked =
    achievements && seenAchievements !== null ? achievements.filter((a) => a.tier > (previousTiers[a.id] ?? 0)) : [];
  const open = leveledUp || unlocked.length > 0;

  function dismiss() {
    if (level !== undefined) write(levelKey, String(level));
    if (currentTiers !== null) write(achievementsKey, currentTiers);
  }

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-6 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismiss}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="celebration-title"
            className="w-full max-w-sm rounded-4xl bg-surface p-6 text-center shadow-card"
            initial={reduceMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.45, duration: 0.6 }}
            onClick={(e) => e.stopPropagation()}
          >
            {leveledUp ? (
              <>
                <motion.div
                  className="mx-auto grid size-24 place-items-center rounded-full bg-brand text-white shadow-[0_16px_40px_-12px_var(--brand)]"
                  animate={reduceMotion ? undefined : { rotate: [0, -8, 8, 0] }}
                  transition={{ delay: 0.3, duration: 0.6 }}
                >
                  <span className="text-4xl font-extrabold">{level}</span>
                </motion.div>
                <h2 id="celebration-title" className="mt-4 text-2xl font-extrabold">
                  Subiu de nível!
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Agora você é <strong className="text-brand">{levelTitle(level!)}</strong>. Bora pro próximo racha?
                </p>
              </>
            ) : (
              <h2 id="celebration-title" className="text-2xl font-extrabold">
                Conquista desbloqueada!
              </h2>
            )}

            {unlocked.length > 0 ? (
              <ul className="mt-4 space-y-2 text-left">
                {unlocked.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 rounded-2xl bg-brand-soft p-3">
                    <span className="text-2xl" aria-hidden>
                      {a.emoji}
                    </span>
                    <span className="flex-1 font-bold">{a.label}</span>
                    {a.id !== "rookie" ? (
                      <span className="text-xs font-extrabold text-brand uppercase">{TIER_LABELS[a.tier as 0 | 1 | 2 | 3]}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}

            <Button className="mt-6 w-full" size="lg" onClick={dismiss} autoFocus>
              Partiu!
            </Button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

function safeParse(value: string): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}
