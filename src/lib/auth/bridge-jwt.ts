import "server-only";
import { SignJWT } from "jose";
import type { Role } from "@/generated/prisma/enums";

const encodedSupabaseSecret = new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET);
const BRIDGE_JWT_TTL_SECONDS = 60 * 60; // 1 hour

/**
 * Mints a Supabase-compatible JWT for a user authenticated through our own
 * custom phone+password system (not Supabase Auth). Supabase accepts any
 * correctly-signed JWT here — it doesn't have to originate from its own
 * Auth service — so this is what lets our users use Realtime private
 * channels and Storage RLS policies (via `auth.jwt() ->> 'app_role'`).
 *
 * Deliberately short-lived and re-minted client-side on a timer
 * (see lib/supabase/client.ts) rather than stored anywhere persistent.
 */
export async function mintBridgeJwt(params: { userId: string; role: Role }) {
  const token = await new SignJWT({
    sub: params.userId,
    role: "authenticated",
    app_role: params.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${BRIDGE_JWT_TTL_SECONDS}s`)
    .sign(encodedSupabaseSecret);

  return { token, expiresInSeconds: BRIDGE_JWT_TTL_SECONDS };
}
