import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { submitDeposit } from "@/lib/escrow";
import { depositSchema } from "@/lib/validators/wallet";
import { broadcastServer, adminOverviewTopic } from "@/lib/realtime/channels";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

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
