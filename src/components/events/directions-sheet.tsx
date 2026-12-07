"use client";

import { useState } from "react";
import { Navigation } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { googleMapsUrl, wazeUrl, type Destination } from "@/lib/maps";

function WazeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <circle cx="12" cy="11" r="9" fill="#33ccff" />
      <circle cx="9" cy="10" r="1.3" fill="#0b1120" />
      <circle cx="15" cy="10" r="1.3" fill="#0b1120" />
      <path d="M8.5 13.5c1.8 1.6 5.2 1.6 7 0" stroke="#0b1120" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <circle cx="8" cy="20.5" r="1.8" fill="#0b1120" />
      <circle cx="16" cy="20.5" r="1.8" fill="#0b1120" />
    </svg>
  );
}

function GoogleMapsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Z" fill="#ea4335" />
      <circle cx="12" cy="9" r="2.6" fill="#fff" />
    </svg>
  );
}

export function DirectionsButton({ destination, label }: { destination: Destination; label: string }) {
  const [open, setOpen] = useState(false);
  const options = [
    { name: "Waze", href: wazeUrl(destination), icon: <WazeIcon />, hint: "Navegação com trânsito ao vivo" },
    { name: "Google Maps", href: googleMapsUrl(destination), icon: <GoogleMapsIcon />, hint: "Rotas a pé, carro ou ônibus" },
  ];

  return (
    <>
      <Button variant="soft" size="sm" onClick={() => setOpen(true)} data-tour="directions">
        <Navigation className="size-4" /> Como chegar
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Como chegar">
        <p className="mb-4 text-sm text-muted">{label}</p>
        <div className="space-y-3">
          {options.map((o) => (
            <a
              key={o.name}
              href={o.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex items-center gap-4 rounded-3xl border border-line bg-surface-2 p-4 transition-colors active:bg-surface-3"
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-surface">{o.icon}</span>
              <span>
                <span className="block font-bold">Abrir no {o.name}</span>
                <span className="block text-xs text-muted">{o.hint}</span>
              </span>
            </a>
          ))}
        </div>
      </Sheet>
    </>
  );
}
