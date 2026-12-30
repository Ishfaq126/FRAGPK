"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";

/**
 * Subscribes to a Supabase Realtime broadcast topic (public — no RLS setup
 * required) and invokes `onEvent` for every event received. Every payload
 * broadcast in this app is a non-secret "go re-check" ping (see
 * lib/realtime/channels.ts), so a public channel is the right fit: nothing
 * sensitive ever rides over it.
 */
export function useRealtimeChannel(topic: string, onEvent: (event: string, payload: unknown) => void) {
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  });

  useEffect(() => {
    const channel = supabase
      .channel(topic)
      .on("broadcast", { event: "*" }, ({ event, payload }) => {
        onEventRef.current(event, payload);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [topic]);
}
