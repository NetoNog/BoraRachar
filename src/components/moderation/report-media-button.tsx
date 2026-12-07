"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { reportMediaAction } from "@/app/actions/moderation";
import type { MediaTarget, ReportReason } from "@/lib/database.types";
import { REPORT_REASON_LABELS, REPORT_REASONS, REPORT_THRESHOLD } from "@/lib/domain";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { cn } from "@/lib/cn";

const TARGET_LABEL: Record<MediaTarget, string> = {
  event_banner: "foto do racha",
  avatar: "foto de perfil",
};

export function ReportMediaButton({
  targetType,
  targetId,
  mediaUrl,
  variant = "inline",
}: {
  targetType: MediaTarget;
  targetId: string;
  mediaUrl: string;
  variant?: "overlay" | "inline" | "icon";
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [pending, startTransition] = useTransition();
  const label = `Denunciar ${TARGET_LABEL[targetType]}`;

  function submit() {
    if (!reason) return;
    startTransition(async () => {
      const result = await reportMediaAction({
        target_type: targetType,
        target_id: targetId,
        media_url: mediaUrl,
        reason,
        details: details.trim() || undefined,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      setReason(null);
      setDetails("");
      toast.success(
        result.data.alreadyReported ? "Você já denunciou essa foto." : "Denúncia enviada. Obrigado por cuidar da galera!",
      );
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        title={label}
        className={cn(
          variant === "overlay" && "grid size-11 place-items-center rounded-full bg-black/35 text-white backdrop-blur",
          variant === "icon" && "grid size-8 place-items-center rounded-full text-muted hover:bg-surface-3",
          variant === "inline" && "inline-flex items-center gap-1.5 text-xs font-semibold text-muted",
        )}
      >
        <Flag className={variant === "icon" ? "size-3.5" : "size-4"} />
        {variant === "inline" ? "Denunciar foto" : null}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <p className="mb-4 text-sm text-muted">
          A denúncia é anônima. Com {REPORT_THRESHOLD} denúncias de jogadores diferentes, a foto sai do ar
          automaticamente.
        </p>
        <div className="space-y-2" role="radiogroup" aria-label="Motivo da denúncia">
          {REPORT_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={reason === r}
              onClick={() => setReason(r)}
              className={cn(
                "flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition-colors",
                reason === r ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface-2",
              )}
            >
              {REPORT_REASON_LABELS[r]}
              <span
                className={cn("size-4 rounded-full border-2", reason === r ? "border-brand bg-brand" : "border-muted")}
                aria-hidden
              />
            </button>
          ))}
        </div>
        <Textarea
          className="mt-4 min-h-20"
          placeholder="Detalhes (opcional)"
          maxLength={300}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          aria-label="Detalhes da denúncia"
        />
        <Button className="mt-4 w-full" size="lg" disabled={!reason} loading={pending} onClick={submit}>
          Enviar denúncia
        </Button>
      </Sheet>
    </>
  );
}
