import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { assertChannelAccess, listMessages, sendMessage, ChatActionError } from "@/lib/chat";
import { z } from "zod";

const sendSchema = z.object({ body: z.string().trim().min(1).max(500) });

export async function GET(_request: Request, ctx: RouteContext<"/api/chat/[channelId]/messages">) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { channelId } = await ctx.params;

  try {
    await assertChannelAccess(channelId, user);
    const messages = await listMessages(channelId);
    return NextResponse.json({ messages });
  } catch (err) {
    if (err instanceof ChatActionError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    throw err;
  }
}

export async function POST(request: Request, ctx: RouteContext<"/api/chat/[channelId]/messages">) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { channelId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    await assertChannelAccess(channelId, user);
    const message = await sendMessage({ channelId, authorId: user.id, body: parsed.data.body });
    return NextResponse.json({ ok: true, message }, { status: 201 });
  } catch (err) {
    if (err instanceof ChatActionError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    throw err;
  }
}
