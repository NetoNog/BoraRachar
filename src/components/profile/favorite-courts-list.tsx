"use client";

import { useState, useTransition } from "react";
import { Star, X } from "lucide-react";
import { toast } from "sonner";
import { removeFavoriteCourtAction } from "@/app/actions/favorites";
import type { FavoriteCourt } from "@/lib/database.types";

export function FavoriteCourtsList({ initial }: { initial: FavoriteCourt[] }) {
  const [courts, setCourts] = useState(initial);
  const [pending, startTransition] = useTransition();

  function remove(id: string) {
    startTransition(async () => {
      const result = await removeFavoriteCourtAction(id);
      if (!result.ok) return void toast.error(result.error);
      setCourts((list) => list.filter((c) => c.id !== id));
    });
  }

  return (
    <section className="rounded-3xl border border-line bg-surface p-4" aria-label="Quadras favoritas">
      <p className="flex items-center gap-2 font-semibold">
        <Star className="size-4 text-amber-500" fill="currentColor" /> Quadras favoritas
      </p>
      {courts.length === 0 ? (
        <p className="mt-2 text-xs text-muted">
          Toque em “Favoritar quadra” num racha para ser avisado sempre que marcarem jogo lá.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {courts.map((court) => (
            <li key={court.id} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{court.name}</p>
                <p className="text-xs text-muted">
                  {court.city}, {court.state}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remove(court.id)}
                disabled={pending}
                aria-label={`Remover ${court.name} das favoritas`}
                className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-3 disabled:opacity-60"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
