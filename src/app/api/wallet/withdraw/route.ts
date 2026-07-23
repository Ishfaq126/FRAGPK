import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import {
  requestWithdrawal,
  InsufficientBalanceError,
  KycRequiredError,
  PinNotSetError,
  InvalidPinError,
  PinRateLimitError,
} from "@/lib/escrow";
import { withdrawSchema } from "@/lib/validators/wallet";
import { broadcastServer, adminOverviewTopic } from "@/lib/realtime/channels";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = withdrawSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const transaction = await requestWithdrawal({
      userId: user.id,
      amount: parsed.data.amount,
      pin: parsed.data.pin,
    });
    await broadcastServer(adminOverviewTopic(), "withdrawal_created");
    return NextResponse.json({ ok: true, transaction }, { status: 201 });
  } catch (err) {
    if (err instanceof KycRequiredError) {
      return NextResponse.json({ error: err.message, code: "KYC_REQUIRED" }, { status: 403 });
    }
    if (err instanceof PinNotSetError) {
      return NextResponse.json({ error: err.message, code: "PIN_NOT_SET" }, { status: 403 });
    }
    if (err instanceof InvalidPinError) {
      return NextResponse.json({ error: err.message, code: "INVALID_PIN" }, { status: 401 });
    }
    if (err instanceof PinRateLimitError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    if (err instanceof InsufficientBalanceError) {
      return NextResponse.json({ error: "Insufficient balance" }, { status: 400 });
    }
    console.error("withdraw error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
