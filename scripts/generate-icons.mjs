// Rasterizes public/icons/icon.svg into the PNG sizes required by Android/iOS install prompts.
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const dir = new URL("../public/icons/", import.meta.url);
const out = (name) => fileURLToPath(new URL(name, dir));
const svg = await readFile(new URL("icon.svg", dir));
const badge = await readFile(new URL("badge.svg", dir));

const targets = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
];
for (const [name, size] of targets) {
  await sharp(svg).resize(size, size).png().toFile(out(name));
}

// Maskable: full-bleed background with the logo inside the 80% safe zone.
const inner = await sharp(svg).resize(400, 400).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#f97316" } })
  .composite([{ input: inner, gravity: "center" }])
  .png()
  .toFile(out("icon-maskable-512.png"));

await sharp(badge).resize(96, 96).png().toFile(out("badge-96.png"));
console.log("icons generated");
