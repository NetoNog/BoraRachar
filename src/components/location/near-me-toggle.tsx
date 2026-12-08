"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LocateFixed, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";

/** Toggles distance sorting by writing the device location to ?near=lat,lng. */
export function NearMeToggle({ active }: { active: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  function navigate(near: string | null) {
    const next = new URLSearchParams(params.toString());
    if (near) next.set("near", near);
    else next.delete("near");
    const qs = next.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  }

  function enable() {
    if (!("geolocation" in navigator)) return void toast.error("Seu navegador não suporta localização.");
    navigator.geolocation.getCurrentPosition(
      // ~110 m precision is enough to sort courts and avoids leaking an exact position in the URL.
      (pos) => navigate(`${pos.coords.latitude.toFixed(3)},${pos.coords.longitude.toFixed(3)}`),
      () => toast.error("Permita a localização para ver os rachas mais perto."),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }

  return (
    <button
      type="button"
      onClick={() => (active ? navigate(null) : enable())}
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors",
        active ? "bg-brand text-white" : "bg-brand-soft text-brand",
      )}
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : active ? <X className="size-3.5" /> : <LocateFixed className="size-3.5" />}
      Perto de mim
    </button>
  );
}
