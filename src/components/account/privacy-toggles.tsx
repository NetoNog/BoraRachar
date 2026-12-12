"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updatePrivacyAction } from "@/app/actions/account";
import { cn } from "@/lib/cn";

type Settings = { hide_from_ranking: boolean; hide_follows: boolean };

const OPTIONS: { key: keyof Settings; label: string; description: string }[] = [
  {
    key: "hide_from_ranking",
    label: "Não aparecer no ranking",
    description: "Você continua vendo sua posição, mas os outros não veem você. Sem troféus de temporada.",
  },
  {
    key: "hide_follows",
    label: "Esconder quem eu sigo",
    description: "Só você e quem você segue sabem dessa conexão.",
  },
];

export function PrivacyToggles({ initial }: { initial: Settings }) {
  const [settings, setSettings] = useState(initial);
  const [pending, startTransition] = useTransition();

  function toggle(key: keyof Settings) {
    const next = { ...settings, [key]: !settings[key] };
    startTransition(async () => {
      const result = await updatePrivacyAction(next);
      if (!result.ok) return void toast.error(result.error);
      setSettings(next);
      toast.success("Privacidade atualizada.");
    });
  }

  return (
    <ul className="space-y-3">
      {OPTIONS.map((option) => (
        <li key={option.key} className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
          <div className="flex-1">
            <p className="font-semibold">{option.label}</p>
            <p className="text-xs text-muted">{option.description}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings[option.key]}
            aria-label={option.label}
            disabled={pending}
            onClick={() => toggle(option.key)}
            className={cn(
              "relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60",
              settings[option.key] ? "bg-brand" : "bg-surface-3",
            )}
          >
            <span
              className={cn(
                "absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform",
                settings[option.key] && "translate-x-5",
              )}
            />
          </button>
        </li>
      ))}
    </ul>
  );
}
