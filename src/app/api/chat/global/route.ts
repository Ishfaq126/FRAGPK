import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { getOrCreateGlobalChannel } from "@/lib/chat";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const channel = await getOrCreateGlobalChannel();
  return NextResponse.json({ channelId: channel.id });
}
