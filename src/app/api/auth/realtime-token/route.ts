import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { mintBridgeJwt } from "@/lib/auth/bridge-jwt";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { token, expiresInSeconds } = await mintBridgeJwt({ userId: user.id, role: user.role });
  return NextResponse.json({ token, expiresInSeconds });
}
