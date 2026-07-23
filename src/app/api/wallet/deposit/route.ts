import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { submitDeposit } from "@/lib/escrow";
import { depositSchema } from "@/lib/validators/wallet";
import { broadcastServer, adminOverviewTopic } from "@/lib/realtime/channels";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = depositSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { amount, paymentGateway, trxIdReference, proofImageUrl } = parsed.data;

  const transaction = await submitDeposit({
    userId: user.id,
    amount,
    paymentGateway,
    trxIdReference,
    proofImageUrl: proofImageUrl || undefined,
  });

  await broadcastServer(adminOverviewTopic(), "deposit_created");
  return NextResponse.json({ ok: true, transaction }, { status: 201 });
}
