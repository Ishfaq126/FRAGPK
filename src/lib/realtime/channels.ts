import "server-only";
export { matchTopic, tdmTopic, chatTopic, adminOverviewTopic } from "./topics";

/**
 * Server-side broadcast via Supabase's Realtime Broadcast REST endpoint —
 * a plain HTTP call, not a persistent websocket, so it fits a request/response
 * route handler cleanly. Payloads here are always non-secret status pings
 * (e.g. "credentials_set", "new_message"); clients react by refetching an
 * authenticated endpoint, never by trusting broadcast payload contents.
 */
export async function broadcastServer(topic: string, event: string, payload: Record<string, unknown> = {}) {
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/realtime/v1/api/broadcast`;

  try {
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({ messages: [{ topic, event, payload }] }),
    });
  } catch (err) {
    // Realtime is additive UX, never the source of truth — a failed broadcast
    // should never fail the mutation that triggered it.
    console.error("broadcastServer failed", topic, event, err);
  }
}
