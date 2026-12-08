/* eslint-disable @next/next/no-img-element -- reported media comes from Supabase Storage / OAuth hosts */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getCurrentProfile } from "@/services/auth.service";
import { listReportedMedia } from "@/services/moderation.service";
import { REPORT_REASON_LABELS, REPORT_THRESHOLD } from "@/lib/domain";
import { formatEventDate } from "@/lib/format";
import { ResolveMediaButtons } from "@/components/moderation/resolve-media-buttons";
import { cn } from "@/lib/cn";

export const metadata = { title: "Moderação" };

export default async function AdminReportsPage() {
  const profile = await getCurrentProfile();
  // Hide the page entirely from non-admins; the RPC enforces it again in the database.
  if (!profile?.is_admin) notFound();

  const items = await listReportedMedia();

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-28">
      <header className="mb-6 flex items-center gap-3">
        <Link href="/profile" aria-label="Voltar" className="grid size-11 place-items-center rounded-full bg-surface-2">
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-xl font-extrabold">Moderação de fotos</h1>
          <p className="text-xs text-muted">Com {REPORT_THRESHOLD} denúncias a foto sai do ar sozinha.</p>
        </div>
      </header>

      {items.length === 0 ? (
        <div className="rounded-4xl border border-dashed border-line bg-surface p-8 text-center">
          <ShieldCheck className="mx-auto size-10 text-green-500" />
          <p className="mt-3 font-bold">Nenhuma denúncia</p>
          <p className="mt-1 text-sm text-muted">A galera está se comportando.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.media_url} className="overflow-hidden rounded-3xl border border-line bg-surface">
              <div className={cn("relative bg-surface-2", item.target_type === "avatar" ? "aspect-square" : "aspect-[16/9]")}>
                <img src={item.media_url} alt="Foto denunciada" className="absolute inset-0 size-full object-cover" loading="lazy" />
                <span
                  className={cn(
                    "absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-bold",
                    item.is_live ? "bg-red-500 text-white" : "bg-black/60 text-white",
                  )}
                >
                  {item.is_live ? "NO AR" : "FORA DO AR"}
                </span>
              </div>
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold">
                    {item.target_type === "avatar" ? "Avatar" : "Banner"} de {item.owner_username ?? "jogador"}
                  </p>
                  <span className="text-sm font-extrabold text-brand">
                    {item.report_count} denúncia{item.report_count === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.reasons.map((r) => (
                    <span key={r} className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                      {REPORT_REASON_LABELS[r]}
                    </span>
                  ))}
                </div>
                {item.details.length > 0 ? (
                  <ul className="space-y-1 text-xs text-muted">
                    {item.details.slice(0, 3).map((d, i) => (
                      <li key={i}>“{d}”</li>
                    ))}
                  </ul>
                ) : null}
                <p className="text-[11px] text-muted">Última denúncia: {formatEventDate(item.last_reported_at)}</p>
                {item.target_type === "event_banner" ? (
                  <Link href={`/events/${item.target_id}`} className="block text-xs font-semibold text-brand">
                    Abrir racha
                  </Link>
                ) : null}
                <ResolveMediaButtons mediaUrl={item.media_url} isBlocked={item.is_blocked} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
