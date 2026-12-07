"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[70dvh] place-items-center px-8 text-center">
      <div>
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-brand-soft text-3xl">😵</div>
        <h1 className="text-lg font-bold">Deu ruim na quadra</h1>
        <p className="mt-1 text-sm text-muted">Não conseguimos carregar essa tela. Tente de novo.</p>
        <Button className="mt-5" onClick={reset}>
          <RotateCcw className="size-4" /> Tentar novamente
        </Button>
      </div>
    </main>
  );
}
