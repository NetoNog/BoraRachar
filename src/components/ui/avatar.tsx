/* eslint-disable @next/next/no-img-element -- avatars come from arbitrary OAuth/storage hosts */
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

export function Avatar({
  src,
  name,
  className,
}: {
  src: string | null | undefined;
  name: string | null | undefined;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-grid size-10 shrink-0 place-items-center overflow-hidden rounded-full",
        "bg-gradient-to-br from-orange-400 to-orange-600 text-xs font-bold text-white",
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" className="size-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
      <span className="sr-only">{name ?? "Jogador"}</span>
    </span>
  );
}

export function AvatarStack({
  players,
  total,
  max = 4,
  size = "size-8",
}: {
  players: { user_id: string; username: string | null; avatar_url: string | null }[];
  total: number;
  max?: number;
  size?: string;
}) {
  const shown = players.slice(0, max);
  const rest = Math.max(total - shown.length, 0);
  if (total === 0) return null;
  return (
    <div className="flex items-center -space-x-2.5">
      {shown.map((p) => (
        <Avatar key={p.user_id} src={p.avatar_url} name={p.username} className={cn(size, "ring-2 ring-surface")} />
      ))}
      {rest > 0 ? (
        <span
          className={cn(
            size,
            "z-10 inline-grid place-items-center rounded-full bg-brand text-[11px] font-bold text-white ring-2 ring-surface",
          )}
        >
          +{rest}
        </span>
      ) : null}
    </div>
  );
}
