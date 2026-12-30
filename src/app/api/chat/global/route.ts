import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { getOrCreateGlobalChannel } from "@/lib/chat";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const channel = await getOrCreateGlobalChannel();
  return NextResponse.json({ channelId: channel.id });
}
