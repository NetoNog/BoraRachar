"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { toggleFavoriteCourtAction } from "@/app/actions/favorites";
import { ensurePush } from "@/components/pwa/ensure-push";
import { cn } from "@/lib/cn";

export function FavoriteCourtButton({ eventId, initialFavorite }: { eventId: string; initialFavorite: boolean }) {
  const [favorite, setFavorite] = useState(initialFavorite);
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await toggleFavoriteCourtAction(eventId);
      if (!result.ok) return void toast.error(result.error);
      setFavorite(result.data.favorite);
      if (!result.data.favorite) return void toast.success("Quadra removida das favoritas.");
      const push = await ensurePush();
      toast.success(
        push
          ? "Quadra favoritada! Você recebe um aviso quando marcarem racha nela."
          : "Quadra favoritada! Ative as notificações para receber o aviso de racha novo nela.",
      );
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={favorite}
      aria-label={favorite ? "Remover quadra das favoritas" : "Favoritar quadra"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 disabled:opacity-60",
        favorite ? "bg-amber-400/15 text-amber-500" : "bg-surface-2 text-muted",
      )}
    >
      <Star className="size-3.5" fill={favorite ? "currentColor" : "none"} />
      {favorite ? "Quadra favorita" : "Favoritar quadra"}
    </button>
  );
}
