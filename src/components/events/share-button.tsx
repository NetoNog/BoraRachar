"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";

/** Shares the public preview link (/r/:id), which works without login and renders a WhatsApp card. */
export function ShareButton({ title, eventId }: { title: string; eventId: string }) {
  async function share() {
    const url = `${window.location.origin}/r/${eventId}`;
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
