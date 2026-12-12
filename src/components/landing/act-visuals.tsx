import { AlarmClock, Check, Lock, MapPinCheck, Repeat, ShieldCheck } from "lucide-react";

/** "Chamou": the game link shared in the group chat, with its preview. */
export function ShareVisual() {
  return (
    <div className="space-y-2" aria-hidden>
      <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-soft p-2 text-sm">
        <div className="mb-2 overflow-hidden rounded-xl bg-surface">
          <div className="h-2 bg-brand" />
          <div className="p-2.5">
            <p className="text-[13px] font-bold">Racha de sábado</p>
            <p className="text-xs text-muted">Sáb, 09:00 · Praça do Centro · 7/10 confirmados</p>
          </div>
        </div>
        <p className="px-1 pb-0.5">Bora? Fecha em 10, confirma aí 👇</p>
      </div>
      <div className="flex flex-wrap gap-1.5 text-xs font-semibold text-muted">
        <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1">
          <Repeat className="size-3.5" /> Toda semana
        </span>
        <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1">
          <Lock className="size-3.5" /> Só quem tem o link
        </span>
      </div>
    </div>
  );
}

/** "Fechou": the list, the waitlist and the reminder. */
export function ListVisual() {
  const rows = ["Lucas", "Bia", "João Pedro"];
  return (
    <div className="space-y-2 text-sm" aria-hidden>
      <ul className="divide-y divide-line rounded-2xl bg-surface">
        {rows.map((name) => (
          <li key={name} className="flex items-center justify-between px-3 py-2">
            {name}
            <Check className="size-4 text-brand" />
          </li>
        ))}
        <li className="px-3 py-2 text-muted">+ 7 confirmados · 10/10</li>
        <li className="flex items-center justify-between px-3 py-2">
          <span>Rafa</span>
          <span className="text-xs font-semibold text-muted">1º na espera</span>
        </li>
      </ul>
      <p className="flex items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2 text-xs">
        <AlarmClock className="size-4 shrink-0 text-brand" />
        Começa em 1h. 27°, sem chuva. Rota pronta.
      </p>
    </div>
  );
}

/** "Jogou": GPS check-in, XP and the player's word. */
export function ProgressVisual() {
  return (
    <div className="space-y-2 text-sm" aria-hidden>
      <div className="flex items-center gap-3 rounded-2xl bg-surface p-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-brand-fg">
          <MapPinCheck className="size-5" />
        </span>
        <span className="flex-1 leading-tight">
          <strong className="block">Cheguei!</strong>
          <span className="text-xs text-muted">Confirmado pela localização</span>
        </span>
        <span className="font-display-tight text-xl text-brand">+50 XP</span>
      </div>
      <div className="rounded-2xl bg-surface p-3">
        <div className="mb-1.5 flex justify-between text-xs font-semibold">
          <span>Nível 6 · Rato de quadra</span>
          <span className="text-muted">1.740 XP</span>
        </div>
        <div className="h-1.5 rounded-full bg-surface-2">
          <div className="h-full w-[40%] rounded-full bg-brand" />
        </div>
      </div>
      <p className="flex items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2 text-xs">
        <ShieldCheck className="size-4 shrink-0 text-brand" />
        Palavra de jogador: nunca furou em 12 rachas
      </p>
    </div>
  );
}
