// Rasterizes the brand masters (brand/logo) into the PNG sizes required by Android/iOS install prompts.
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const brand = new URL("../brand/logo/", import.meta.url);
const dir = new URL("../public/icons/", import.meta.url);
const out = (name) => fileURLToPath(new URL(name, dir));
const read = (name) => readFile(new URL(name, brand));

// Full-bleed tiles: the OS applies its own corner mask.
const icon = await read("bora-rachar-app-icon.svg");
const maskable = await read("bora-rachar-app-icon-maskable.svg");
const badge = await read("bora-rachar-badge.svg");

const targets = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
];
for (const [name, size] of targets) {
  await sharp(icon, { density: 300 }).resize(size, size).png().toFile(out(name));
}

// Maskable: mascot already sits inside the 80% safe zone of the master.
await sharp(maskable, { density: 300 }).resize(512, 512).png().toFile(out("icon-maskable-512.png"));

await sharp(badge, { density: 300 }).resize(96, 96).png().toFile(out("badge-96.png"));
console.log("icons generated");
