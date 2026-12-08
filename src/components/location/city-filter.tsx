"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, MapPin } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CityPicker } from "@/components/location/city-picker";

/** Header location switcher: browse another city without changing the profile. */
export function CityFilter({
  city,
  state,
  homeCity,
  homeState,
  basePath = "/",
}: {
  city: string;
  state: string;
  homeCity: string;
  homeState: string;
  /** Page that receives the ?city=&state= filter (feed or map). */
  basePath?: "/" | "/map" | "/ranking";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<{ state: string; city: string } | null>(null);
  const isHome = city === homeCity && state === homeState;

  function apply(target: { state: string; city: string } | null) {
    setOpen(false);
    if (!target || (target.city === homeCity && target.state === homeState)) {
      router.push(basePath);
      return;
    }
    router.push(`${basePath}?city=${encodeURIComponent(target.city)}&state=${target.state}`);
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-left" data-tour="city">
        <span className="block text-xs text-muted">Localização</span>
        <span className="flex items-center gap-1.5 text-[15px] font-bold">
          <MapPin className="size-4 text-brand" fill="currentColor" stroke="var(--surface)" />
          {city}, {state}
          <ChevronDown className="size-4 text-muted" />
        </span>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Ver rachas de outra cidade">
        <CityPicker defaultState={state} defaultCity={city} onChange={setSelection} />
        <div className="mt-6 grid gap-3">
          <Button disabled={!selection?.city} onClick={() => apply(selection)}>
            Ver rachas
          </Button>
          {!isHome ? (
            <Button variant="ghost" onClick={() => apply(null)}>
              Voltar para {homeCity}
            </Button>
          ) : null}
        </div>
      </Sheet>
    </>
  );
}
