import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Service-role client — full access, server-only. Never import this from client code. */
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);
