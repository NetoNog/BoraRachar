"use client";

import { useState } from "react";
import { CalendarPlus, Download } from "lucide-react";
import { googleCalendarUrl, type CalendarEvent } from "@/lib/calendar";
import { Sheet } from "@/components/ui/sheet";

export function AddToCalendar({ event, eventUrl }: { event: CalendarEvent; eventUrl: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-left"
      >
        <span className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand">
          <CalendarPlus className="size-5" />
        </span>
        <span className="flex-1">
          <span className="block font-semibold">Adicionar à agenda</span>
          <span className="block text-xs text-muted">Google Agenda, iPhone ou Outlook</span>
        </span>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Adicionar à agenda">
        <div className="grid gap-3">
          <a
            href={googleCalendarUrl(event, eventUrl)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex h-14 items-center gap-3 rounded-2xl border border-line bg-surface-2 px-4 font-semibold"
          >
            <CalendarPlus className="size-5 text-brand" /> Google Agenda
          </a>
          <a
            href={`/api/events/${event.id}/calendar`}
            download
            onClick={() => setOpen(false)}
            className="flex h-14 items-center gap-3 rounded-2xl border border-line bg-surface-2 px-4 font-semibold"
          >
            <Download className="size-5 text-brand" /> iPhone, Outlook e outros (.ics)
          </a>
        </div>
        <p className="mt-4 text-xs text-muted">O evento já vem com um alerta 1 hora antes do jogo.</p>
      </Sheet>
    </>
  );
}
