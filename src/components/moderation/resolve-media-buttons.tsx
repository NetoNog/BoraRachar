"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { resolveMediaAction } from "@/app/actions/moderation";
import { Button } from "@/components/ui/button";

export function ResolveMediaButtons({ mediaUrl, isBlocked }: { mediaUrl: string; isBlocked: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function resolve(action: "remove" | "restore") {
    startTransition(async () => {
      const result = await resolveMediaAction(mediaUrl, action);
      if (!result.ok) return void toast.error(result.error);
      toast.success(action === "remove" ? "Foto removida e bloqueada." : "Denúncias descartadas e foto restaurada.");
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => resolve("restore")}>
        Manter foto
      </Button>
      <Button
        size="sm"
        className="bg-red-500 shadow-none hover:bg-red-600"
        disabled={pending || isBlocked}
        onClick={() => resolve("remove")}
      >
        {isBlocked ? "Bloqueada" : "Remover"}
      </Button>
    </div>
  );
}
