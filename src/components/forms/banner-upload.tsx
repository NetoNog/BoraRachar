"use client";

/* eslint-disable @next/next/no-img-element -- local preview of the uploaded banner */
import { useRef, useState } from "react";
import { ImagePlus, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { BANNER_BUCKET } from "@/lib/storage";
import { cn } from "@/lib/cn";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const MAX_INPUT_BYTES = 20 * 1024 * 1024;

/** Optional event photo. Uploads to event-banners/<userId>/ and exposes the URL as a hidden field. */
export function BannerUpload({
  userId,
  initialUrl = null,
  consentError,
}: {
  userId: string;
  initialUrl?: string | null;
  consentError?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(initialUrl);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    if (!ACCEPTED.includes(file.type)) return toast.error("Use uma foto JPG, PNG, WebP ou HEIC.");
    if (file.size > MAX_INPUT_BYTES) return toast.error("Essa foto é grande demais (máx. 20 MB).");

    setUploading(true);
    try {
      const blob = await compressImage(file);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${userId}/${Date.now()}.${ext}`;
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.storage
        .from(BANNER_BUCKET)
        .upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });
      if (error) throw error;
      setUrl(supabase.storage.from(BANNER_BUCKET).getPublicUrl(path).data.publicUrl);
    } catch (error) {
      console.error("[banner-upload]", error);
      toast.error("Não foi possível enviar a foto. Tente outra.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">
        Banner do racha <span className="font-normal text-muted">(opcional)</span>
      </p>

      <div className="relative">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          aria-label={url ? "Trocar foto do banner" : "Adicionar foto do banner"}
          className={cn(
            "relative block aspect-[16/9] w-full overflow-hidden rounded-3xl",
            url ? "bg-surface-2" : "border-2 border-dashed border-line bg-surface-2",
          )}
        >
          {url ? (
            <img src={url} alt="Prévia do banner" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted">
              <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
                <ImagePlus className="size-6" />
              </span>
              <span className="text-sm font-semibold text-fg">Adicionar foto da quadra</span>
              <span className="text-xs">Sem foto, o racha usa uma ilustração</span>
            </span>
          )}
          {uploading ? (
            <span className="absolute inset-0 grid place-items-center bg-black/50 text-white">
              <Loader2 className="size-7 animate-spin" />
            </span>
          ) : null}
        </button>

        {url && !uploading ? (
          <button
            type="button"
            onClick={() => setUrl(null)}
            aria-label="Remover banner"
            className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur"
          >
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />
      <input type="hidden" name="banner_url" value={url ?? ""} />

      {/* Consent is asked for every new photo; an unchanged banner was already accepted. */}
      {url && url !== initialUrl ? (
        <label
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm",
            consentError ? "border-red-500 bg-red-500/5" : "border-line bg-surface",
          )}
        >
          <input type="checkbox" name="banner_consent" className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" />
          <span>
            <span className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="size-4 text-brand" /> A foto respeita todos
            </span>
            <span className="mt-0.5 block text-xs text-muted">
              Sem ofensas, nudez, violência ou preconceito, e sem expor ninguém sem permissão. Fotos denunciadas pela
              galera saem do ar automaticamente.
            </span>
            {consentError ? <span className="mt-1 block text-xs font-medium text-red-500">{consentError}</span> : null}
          </span>
        </label>
      ) : null}
    </div>
  );
}
