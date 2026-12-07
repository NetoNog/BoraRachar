"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui/avatar";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

/** Uploads to avatars/<userId>/ (RLS-enforced) and exposes the public URL as a hidden field. */
export function AvatarUpload({ userId, initialUrl, name }: { userId: string; initialUrl: string | null; name: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    if (!ALLOWED.includes(file.type)) return toast.error("Use uma imagem JPG, PNG ou WebP.");
    if (file.size > MAX_BYTES) return toast.error("A foto pode ter no máximo 2 MB.");

    setUploading(true);
    const supabase = getSupabaseBrowserClient();
    const ext = file.type.split("/")[1];
    const path = `${userId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { cacheControl: "3600", upsert: false });
    setUploading(false);
    if (error) {
      toast.error("Não foi possível enviar a foto.");
      return;
    }
    setUrl(supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl);
  }

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="relative rounded-full ring-4 ring-brand-soft"
        aria-label="Escolher foto de perfil"
      >
        <Avatar src={url} name={name} className="size-24 text-2xl" />
        <span className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full bg-brand text-white ring-4 ring-bg">
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED.join(",")}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />
      <input type="hidden" name="avatar_url" value={url ?? ""} />
      <span className="mt-2 text-xs text-muted">Toque para trocar a foto</span>
      <span className="mt-1 max-w-64 text-center text-[11px] text-muted/80">
        Use uma foto que respeite todos. Fotos denunciadas pela galera saem do ar.
      </span>
    </div>
  );
}
