"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Crosshair } from "lucide-react";
import { toast } from "sonner";
import type { Map as LeafletMap } from "leaflet";
import type { LatLng } from "@/lib/ranking";

export type MapRacha = {
  id: string;
  title: string;
  locationName: string;
  when: string;
  hype: number;
  live: boolean;
  latitude: number;
  longitude: number;
};

const BRAZIL_CENTER: LatLng = { latitude: -14.235, longitude: -51.925 };

function pinIcon(L: typeof import("leaflet"), live: boolean) {
  return L.divIcon({
    className: "",
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -32],
    html: `<span class="racha-pin${live ? " racha-pin--live" : ""}"><span>🏀</span></span>`,
  });
}

/** Popup built with DOM nodes (textContent), so titles can never inject HTML. */
function popupContent(racha: MapRacha, onOpen: (id: string) => void): HTMLElement {
  const root = document.createElement("div");
  root.className = "racha-popup";
  const title = document.createElement("strong");
  title.textContent = racha.title;
  const place = document.createElement("span");
  place.textContent = racha.locationName;
  const meta = document.createElement("span");
  meta.textContent = `${racha.live ? "🔴 Ao vivo · " : ""}${racha.when} · 🔥 ${racha.hype}`;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Ver racha";
  button.addEventListener("click", () => onOpen(racha.id));
  root.append(title, place, meta, button);
  return root;
}

export function RachaMap({ rachas, cityCenter }: { rachas: MapRacha[]; cityCenter: LatLng | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const router = useRouter();
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;

    void import("leaflet").then((L) => {
      if (cancelled || !containerRef.current) return;
      map = L.map(containerRef.current, { zoomControl: false, attributionControl: true });
      mapRef.current = map;
      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      const points: [number, number][] = [];
      for (const racha of rachas) {
        points.push([racha.latitude, racha.longitude]);
        L.marker([racha.latitude, racha.longitude], { icon: pinIcon(L, racha.live), title: racha.title })
          .addTo(map)
          .bindPopup(popupContent(racha, (id) => router.push(`/events/${id}`)));
      }

      if (points.length > 0) {
        map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 15 });
      } else {
        const center = cityCenter ?? BRAZIL_CENTER;
        map.setView([center.latitude, center.longitude], cityCenter ? 12 : 4);
      }
    });

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
  }, [rachas, cityCenter, router]);

  function locate() {
    if (!("geolocation" in navigator)) return void toast.error("Seu navegador não suporta localização.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocating(false);
        const L = await import("leaflet");
        const map = mapRef.current;
        if (!map) return;
        const here: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        L.circleMarker(here, { radius: 8, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }).addTo(map);
        map.flyTo(here, 14);
      },
      () => {
        setLocating(false);
        toast.error("Não foi possível pegar sua localização.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" role="region" aria-label="Mapa dos rachas" />
      <button
        type="button"
        onClick={locate}
        disabled={locating}
        aria-label="Centralizar na minha localização"
        className="absolute top-3 right-3 z-[1000] grid size-11 place-items-center rounded-full border border-line bg-surface text-fg shadow-card disabled:opacity-60"
      >
        <Crosshair className={locating ? "size-5 animate-pulse" : "size-5"} />
      </button>
    </div>
  );
}
