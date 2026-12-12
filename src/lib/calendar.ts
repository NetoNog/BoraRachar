export type CalendarEvent = {
  id: string;
  title: string;
  location_name: string;
  address: string;
  starts_at: string;
  ends_at: string;
  rules: string | null;
};

/** "20261210T190000Z" (UTC, as required by both iCalendar and Google). */
export function toCalendarStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function description(event: CalendarEvent, url: string): string {
  return [event.rules, `Detalhes e rota: ${url}`].filter(Boolean).join("\n\n");
}

export function googleCalendarUrl(event: CalendarEvent, url: string): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `🏀 ${event.title}`,
    dates: `${toCalendarStamp(event.starts_at)}/${toCalendarStamp(event.ends_at)}`,
    location: `${event.location_name}, ${event.address}`,
    details: description(event, url),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** RFC 5545 text escaping. */
function escapeText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Folds content lines longer than 75 octets (RFC 5545 §3.1). */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const charSize = new TextEncoder().encode(char).length;
    if (size + charSize > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += charSize;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** iCalendar file with a 1-hour-before alarm (Apple Calendar, Outlook, Google import). */
export function buildIcs(event: CalendarEvent, url: string, now: Date = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bora Rachar//Rachas//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@pickup`,
    `DTSTAMP:${toCalendarStamp(now.toISOString())}`,
    `DTSTART:${toCalendarStamp(event.starts_at)}`,
    `DTEND:${toCalendarStamp(event.ends_at)}`,
    `SUMMARY:${escapeText(`🏀 ${event.title}`)}`,
    `LOCATION:${escapeText(`${event.location_name}, ${event.address}`)}`,
    `DESCRIPTION:${escapeText(description(event, url))}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT1H",
    `DESCRIPTION:${escapeText(event.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
