import Image from "next/image";
import { cn } from "@/lib/cn";

type Box = { width: number; height: number };

/**
 * Artwork in /public/brand (masters live in /brand/logo), sizes from each SVG viewBox.
 * "-dark" files carry a white sticker edge, so they can be larger than the light ones.
 */
const ART: Record<"wordmark", { file: string; light: Box; dark: Box }> = {
  /** The logo: "Bora" over "Rachar" in throw-up lettering. */
  wordmark: { file: "bora-rachar-wordmark", light: { width: 358, height: 240 }, dark: { width: 376, height: 257 } },
};

type LogoVariant = keyof typeof ART;

function size(box: Box, height: number) {
  return { width: Math.round((height * box.width) / box.height), height };
}

/**
 * Bora Rachar logo that follows the app theme: the "-dark" artwork (white sticker edge) on the
 * default dark theme, the regular artwork under [data-theme="light"].
 */
export function Logo({
  variant,
  height,
  className,
  priority,
  decorative = false,
}: {
  variant: LogoVariant;
  /** Rendered height in px of the light artwork; the dark one scales so the drawing keeps its size. */
  height: number;
  className?: string;
  priority?: boolean;
  /** Hide from assistive tech when a visible label already names the app. */
  decorative?: boolean;
}) {
  const art = ART[variant];
  const light = size(art.light, height);
  const dark = size(art.dark, Math.round((height * art.dark.height) / art.light.height));
  const alt = decorative ? "" : "Bora Rachar";

  return (
    <span className={cn("inline-flex shrink-0 items-center", className)}>
      <Image {...dark} style={dark} priority={priority} src={`/brand/${art.file}-dark.svg`} alt={alt} className="light:hidden" />
      <Image
        {...light}
        style={light}
        priority={priority}
        src={`/brand/${art.file}.svg`}
        alt={alt}
        className="hidden light:block"
      />
    </span>
  );
}
