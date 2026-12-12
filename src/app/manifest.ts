import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Bora Rachar — Chamou, fechou, jogou.",
    short_name: "Bora Rachar",
    description: "Chamou, fechou, jogou. Encontre, crie e dê hype nos rachas de basquete da sua cidade.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b1120",
    theme_color: "#0b1120",
    lang: "pt-BR",
    categories: ["sports", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      { name: "Criar racha", url: "/events/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Meus rachas", url: "/my-games", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
