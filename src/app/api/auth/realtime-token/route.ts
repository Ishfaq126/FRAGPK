import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { mintBridgeJwt } from "@/lib/auth/bridge-jwt";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { token, expiresInSeconds } = await mintBridgeJwt({ userId: user.id, role: user.role });
  return NextResponse.json({ token, expiresInSeconds });
}
