"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Pencil } from "lucide-react";
import { toast } from "sonner";
import { cancelEventAction } from "@/app/actions/events";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

export function OrganizerActions({ eventId, inSeries }: { eventId: string; inSeries: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function cancel(scope: "one" | "series") {
    startTransition(async () => {
      const result = await cancelEventAction(eventId, scope);
      if (!result.ok) return void toast.error(result.error);
      setOpen(false);
      toast.success(
        result.data.cancelled > 1
          ? `${result.data.cancelled} rachas cancelados. Os confirmados vão ser avisados.`
          : "Racha cancelado. Os confirmados vão ser avisados.",
      );
      router.refresh();
    });
  }

  return (
    <section className="flex gap-3" aria-label="Ações do organizador">
      <Link
        href={`/events/${eventId}/edit`}
        className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-surface-2 text-sm font-semibold"
      >
        <Pencil className="size-4" /> Editar
      </Link>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-red-500/10 text-sm font-semibold text-red-500"
      >
        <Ban className="size-4" /> Cancelar racha
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Cancelar racha?">
        <p className="mb-5 text-sm text-muted">
          Todos os confirmados e quem está na lista de espera recebem um aviso. Não dá para desfazer.
        </p>
        <div className="grid gap-3">
          <Button variant="secondary" className="bg-red-500 text-white hover:bg-red-600" loading={pending} onClick={() => cancel("one")}>
            {inSeries ? "Cancelar só este jogo" : "Sim, cancelar"}
          </Button>
          {inSeries ? (
            <Button variant="outline" disabled={pending} onClick={() => cancel("series")}>
              Cancelar este e os próximos da série
            </Button>
          ) : null}
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            Voltar
          </Button>
        </div>
      </Sheet>
    </section>
  );
}
