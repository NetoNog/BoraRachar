"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Flag, MessageCircle, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addCommentAction, deleteCommentAction, reportCommentAction } from "@/app/actions/social";
import type { ReportReason } from "@/lib/database.types";
import type { WallComment } from "@/services/comments.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { COMMENT_MAX_LENGTH } from "@/lib/validation";
import { REPORT_REASON_LABELS, REPORT_REASONS, REPORT_THRESHOLD } from "@/lib/domain";
import { formatCommentTime } from "@/lib/format";
import { useNowMinute } from "@/hooks/use-now";
import { Avatar } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type Props = {
  eventId: string;
  viewerId: string;
  isOrganizer: boolean;
  /** Cancelled or ended more than 24h ago: read-only. */
  closed: boolean;
  initialComments: WallComment[];
};

/** Short messages for the racha ("levo a bola", "atrasei 10 min"), live via Realtime. */
export function EventWall({ eventId, viewerId, isOrganizer, closed, initialComments }: Props) {
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [sending, startSending] = useTransition();
  const [reporting, setReporting] = useState<WallComment | null>(null);
  const now = useNowMinute();
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`wall:${eventId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "event_comments", filter: `event_id=eq.${eventId}` },
        async (payload) => {
          const row = payload.new as Omit<WallComment, "author">;
          const { data: author } = await supabase
            .from("profiles")
            .select("username, avatar_url")
            .eq("id", row.user_id)
            .maybeSingle();
          setComments((list) => (list.some((c) => c.id === row.id) ? list : [...list, { ...row, author }]));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [eventId]);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [comments.length]);

  function send() {
    const text = body.trim();
    if (!text) return;
    startSending(async () => {
      const result = await addCommentAction({ event_id: eventId, body: text });
      if (!result.ok) return void toast.error(result.error);
      setBody("");
      setComments((list) => (list.some((c) => c.id === result.data.id) ? list : [...list, result.data]));
    });
  }

  async function remove(comment: WallComment) {
    const result = await deleteCommentAction(comment.id);
    if (!result.ok) return void toast.error(result.error);
    setComments((list) => list.filter((c) => c.id !== comment.id));
  }

  return (
    <section aria-label="Mural do racha">
      <h2 className="mb-3 flex items-center gap-2 font-bold">
        <MessageCircle className="size-4 text-brand" /> Mural
        {comments.length > 0 ? <span className="text-xs font-semibold text-muted">({comments.length})</span> : null}
      </h2>

      {comments.length === 0 ? (
        <p className="rounded-3xl bg-surface-2 p-4 text-sm text-muted">
          {closed ? "Ninguém deixou recado." : "Nenhum recado ainda. Combine com a galera: quem leva a bola?"}
        </p>
      ) : (
        <ol ref={listRef} className="max-h-96 space-y-3 overflow-y-auto pr-1" aria-live="polite">
          {comments.map((comment) => {
            const mine = comment.user_id === viewerId;
            return (
              <li key={comment.id} className="flex gap-3">
                <Link href={`/players/${comment.user_id}`} aria-label={`Perfil de ${comment.author?.username ?? "jogador"}`}>
                  <Avatar src={comment.author?.avatar_url} name={comment.author?.username} className="size-9" />
                </Link>
                <div className={cn("min-w-0 flex-1 rounded-2xl px-3 py-2", mine ? "bg-brand-soft" : "bg-surface-2")}>
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-bold">{comment.author?.username ?? "Jogador"}</span>
                    <time dateTime={comment.created_at} className="shrink-0 text-[10px] text-muted">
                      {formatCommentTime(comment.created_at, now)}
                    </time>
                    <span className="ml-auto flex shrink-0 gap-1">
                      {mine || isOrganizer ? (
                        <button
                          type="button"
                          onClick={() => void remove(comment)}
                          aria-label="Apagar recado"
                          className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-3"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      ) : null}
                      {!mine ? (
                        <button
                          type="button"
                          onClick={() => setReporting(comment)}
                          aria-label="Denunciar recado"
                          className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-3"
                        >
                          <Flag className="size-3" />
                        </button>
                      ) : null}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm break-words whitespace-pre-line">{comment.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {!closed ? (
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label className="sr-only" htmlFor="wall-body">
            Escrever recado
          </label>
          <textarea
            id="wall-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            maxLength={COMMENT_MAX_LENGTH}
            rows={1}
            placeholder="Mandar recado pra galera"
            className="max-h-28 min-h-12 flex-1 resize-none rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm outline-none focus:border-brand focus:bg-surface"
          />
          <Button type="submit" size="icon" aria-label="Enviar recado" loading={sending} disabled={!body.trim()}>
            {sending ? null : <Send className="size-4" />}
          </Button>
        </form>
      ) : null}

      <ReportCommentSheet comment={reporting} onClose={() => setReporting(null)} />
    </section>
  );
}

function ReportCommentSheet({ comment, onClose }: { comment: WallComment | null; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!comment || !reason) return;
    startTransition(async () => {
      const result = await reportCommentAction({ comment_id: comment.id, reason });
      if (!result.ok) return void toast.error(result.error);
      setReason(null);
      onClose();
      toast.success(result.data.alreadyReported ? "Você já denunciou esse recado." : "Denúncia enviada. Valeu!");
    });
  }

  return (
    <Sheet open={comment !== null} onClose={onClose} title="Denunciar recado">
      <p className="mb-4 text-sm text-muted">
        A denúncia é anônima. Com {REPORT_THRESHOLD} denúncias de jogadores diferentes, o recado some do mural.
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
      <Button className="mt-4 w-full" size="lg" disabled={!reason} loading={pending} onClick={submit}>
        Enviar denúncia
      </Button>
    </Sheet>
  );
}
