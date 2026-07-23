"use client";

import { createClient } from "@supabase/supabase-js";

/**
 * Anon-key browser client. Our users aren't Supabase Auth users, so RLS-aware
 * features (Realtime private channels, Storage) authenticate separately via
 * the "bridge JWT" — see lib/auth/bridge-jwt.ts and useRealtimeAuth().
 */
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

/** Fetches a fresh bridge JWT and applies it to the Realtime connection; re-arms before it expires. */
export async function authenticateRealtime() {
  const res = await fetch("/api/auth/realtime-token");
  if (!res.ok) return;
  const { token, expiresInSeconds } = await res.json();

  supabase.realtime.setAuth(token);

  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(authenticateRealtime, Math.max((expiresInSeconds - 30) * 1000, 10_000));
}
