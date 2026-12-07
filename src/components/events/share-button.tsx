"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";

export function ShareButton({ title }: { title: string }) {
  async function share() {
    const url = window.location.href;
    const text = `Bora colar no racha "${title}"? 🏀🔥`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch {
        // User dismissed the native share sheet.
      }
      return;
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast.success("Link copiado! Manda no grupo da galera.");
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label="Compartilhar racha"
      className="grid size-11 place-items-center rounded-full bg-black/35 text-white backdrop-blur"
    >
      <Share2 className="size-5" />
    </button>
  );
}
