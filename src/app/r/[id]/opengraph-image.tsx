import { ImageResponse } from "next/og";
import { getPublicEvent } from "@/services/public-event.service";
import { uuidSchema } from "@/lib/validation";
import { FORMAT_LABELS } from "@/lib/domain";
import { formatEventDate } from "@/lib/format";

export const alt = "Racha no Bora Rachar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link-preview card (WhatsApp, Instagram, X): banner + title + when/where. */
export default async function OpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const valid = uuidSchema.safeParse(id);
  const event = valid.success ? await getPublicEvent(valid.data) : null;

  const title = event?.title ?? "Racha de basquete";
  const subtitle = event ? `${formatEventDate(event.starts_at)} · ${event.location_name}` : "Encontre rachas na sua cidade";
  const badge = event ? FORMAT_LABELS[event.game_format] : "Bora Rachar";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "linear-gradient(135deg, #fb923c 0%, #ea580c 55%, #7c2d12 100%)",
          fontFamily: "sans-serif",
        }}
      >
        {event?.banner_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- Satori renders plain <img>
          <img src={event.banner_url} alt="" width={1200} height={630} style={{ position: "absolute", objectFit: "cover" }} />
        ) : null}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background: "linear-gradient(0deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.15) 60%, rgba(0,0,0,0.25) 100%)",
          }}
        />
        <div style={{ position: "absolute", left: 64, right: 64, bottom: 56, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", gap: 16, marginBottom: 20 }}>
            <span style={{ background: "#ffffff", color: "#ea580c", fontSize: 30, fontWeight: 800, padding: "6px 22px", borderRadius: 999 }}>
              {badge}
            </span>
            {event?.cancelled_at ? (
              <span style={{ background: "#ef4444", color: "#fff", fontSize: 30, fontWeight: 800, padding: "6px 22px", borderRadius: 999 }}>
                CANCELADO
              </span>
            ) : null}
          </div>
          <div style={{ color: "#fff", fontSize: 76, fontWeight: 800, lineHeight: 1.05 }}>{title}</div>
          <div style={{ color: "rgba(255,255,255,0.88)", fontSize: 36, marginTop: 16 }}>{subtitle}</div>
          {event ? (
            <div style={{ color: "#fdba74", fontSize: 32, marginTop: 14, fontWeight: 700 }}>
              🔥 {event.hype_count} hype · {event.checkin_count} confirmados
            </div>
          ) : null}
        </div>
        <div style={{ position: "absolute", top: 48, right: 64, color: "#fff", fontSize: 40, fontWeight: 800 }}>🏀 Bora Rachar</div>
      </div>
    ),
    size,
  );
}
