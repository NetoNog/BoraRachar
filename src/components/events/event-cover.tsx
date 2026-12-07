/* eslint-disable @next/next/no-img-element -- banners come from Supabase Storage at arbitrary sizes */
import { CourtArt } from "@/components/events/court-art";
import { cn } from "@/lib/cn";

/** Event banner photo, or the generated court illustration when there is none. */
export function EventCover({
  eventId,
  bannerUrl,
  className,
  priority = false,
}: {
  eventId: string;
  bannerUrl: string | null;
  className?: string;
  priority?: boolean;
}) {
  if (!bannerUrl) return <CourtArt seed={eventId} className={className} />;
  return (
    <div className={cn("relative overflow-hidden bg-surface-2", className)}>
      <img
        src={bannerUrl}
        alt=""
        className="absolute inset-0 size-full object-cover"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" aria-hidden />
    </div>
  );
}
