"use client";

import { createContext, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type EventLive = {
  hypeCount: number;
  checkinCount: number;
  setHypeCount: Dispatch<SetStateAction<number>>;
  setCheckinCount: Dispatch<SetStateAction<number>>;
};

const EventLiveContext = createContext<EventLive | null>(null);

/** Holds the event counters and keeps them in sync via Supabase Realtime. */
export function EventLiveProvider({
  eventId,
  initialHypeCount,
  initialCheckinCount,
  children,
}: {
  eventId: string;
  initialHypeCount: number;
  initialCheckinCount: number;
  children: ReactNode;
}) {
  const [hypeCount, setHypeCount] = useState(initialHypeCount);
  const [checkinCount, setCheckinCount] = useState(initialCheckinCount);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`event:${eventId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "events", filter: `id=eq.${eventId}` },
        (payload) => {
          const row = payload.new as { hype_count?: number; checkin_count?: number };
          if (typeof row.hype_count === "number") setHypeCount(row.hype_count);
          if (typeof row.checkin_count === "number") setCheckinCount(row.checkin_count);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [eventId]);

  const value = useMemo(
    () => ({ hypeCount, checkinCount, setHypeCount, setCheckinCount }),
    [hypeCount, checkinCount],
  );
  return <EventLiveContext.Provider value={value}>{children}</EventLiveContext.Provider>;
}

export function useEventLive(): EventLive {
  const ctx = useContext(EventLiveContext);
  if (!ctx) throw new Error("useEventLive must be used inside <EventLiveProvider>");
  return ctx;
}
