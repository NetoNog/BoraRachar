"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bell, Flame, MapPin, UserCheck } from "lucide-react";
import { completeTourAction } from "@/app/actions/profile";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const STEPS = [
  {
    icon: MapPin,
    title: "Rachas da sua cidade",
    body: "O feed mostra os jogos da cidade do seu perfil. Toque na localização no topo para espiar outra cidade.",
  },
  {
    icon: Flame,
    title: "Dê hype, suba o jogo",
    body: "Cada jogador pode dar um hype por racha. Quanto mais fogo, mais alto o jogo aparece no ranking da cidade.",
  },
  {
    icon: UserCheck,
    title: "Confirme que vai colar",
    body: "Toque em “Vou colar!” para entrar na lista de confirmados. Todo mundo vê quem vai e quantas vagas sobram.",
  },
  {
    icon: Bell,
    title: "Lembrete com rota pronta",
    body: "Ative o lembrete e receba um push antes do jogo. É só tocar para abrir a rota no Waze ou Google Maps.",
  },
] as const;

export function OnboardingTour() {
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(true);
  const [pending, startTransition] = useTransition();
  const reduceMotion = useReducedMotion();
  const current = STEPS[step]!;
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  function finish() {
    setVisible(false);
    startTransition(async () => {
      await completeTourAction();
    });
  }

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-title"
        >
          <motion.div
            className="w-full max-w-sm overflow-hidden rounded-4xl bg-surface p-6 pb-safe shadow-card"
            initial={reduceMotion ? { opacity: 0 } : { y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { y: 40, opacity: 0 }}
            transition={{ type: "spring", duration: 0.45, bounce: 0.15 }}
          >
            <div className="mb-5 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-muted uppercase">
                Passo {step + 1} de {STEPS.length}
              </span>
              <button type="button" onClick={finish} className="text-sm font-semibold text-muted" disabled={pending}>
                Pular
              </button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={reduceMotion ? { opacity: 0 } : { x: 24, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { x: -24, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="text-center"
              >
                <div className="relative mx-auto mb-6 grid size-28 place-items-center">
                  <span className="absolute inset-0 rounded-full bg-brand-soft" />
                  <span className="absolute inset-4 rounded-full bg-brand/20" />
                  <span className="relative grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-[0_12px_28px_-10px_var(--brand)]">
                    <Icon className="size-7" />
                  </span>
                </div>
                <h2 id="tour-title" className="text-xl font-extrabold">
                  {current.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{current.body}</p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex justify-center gap-1.5" aria-hidden>
              {STEPS.map((s, i) => (
                <span
                  key={s.title}
                  className={cn("h-1.5 rounded-full transition-all", i === step ? "w-6 bg-brand" : "w-1.5 bg-surface-3")}
                />
              ))}
            </div>

            <div className="mt-6 flex gap-3">
              {step > 0 ? (
                <Button variant="secondary" className="flex-1" onClick={() => setStep((s) => s - 1)}>
                  Voltar
                </Button>
              ) : null}
              <Button className="flex-1" onClick={() => (isLast ? finish() : setStep((s) => s + 1))}>
                {isLast ? "Bora jogar!" : "Próximo"}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
