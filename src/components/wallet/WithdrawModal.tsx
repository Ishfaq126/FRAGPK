"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatPKR, WITHDRAWAL_KYC_THRESHOLD } from "@/lib/money";

export function WithdrawModal({
  realBalance,
  hasWithdrawalPin,
}: {
  realBalance: number;
  hasWithdrawalPin: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);

    const res = await fetch("/api/wallet/withdraw", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Number(amount), pin }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      if (data.code === "KYC_REQUIRED") {
        toast.error("CNIC/KYC verification required for withdrawals over " + formatPKR(WITHDRAWAL_KYC_THRESHOLD));
      } else {
        toast.error(data.error ?? "Withdrawal request failed");
      }
      return;
    }

    toast.success("Withdrawal request submitted");
    setOpen(false);
    setAmount("");
    setPin("");
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline">Withdraw</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Withdraw funds</DialogTitle>
          <DialogDescription>
            Withdrawals over {formatPKR(WITHDRAWAL_KYC_THRESHOLD)} (cumulative) require
            CNIC/KYC verification. Funds are held until an admin approves.
          </DialogDescription>
        </DialogHeader>

        {!hasWithdrawalPin ? (
          <p className="text-sm text-muted-foreground">
            You need to set a withdrawal PIN before you can withdraw.{" "}
            <Link href="/app/profile" className="text-pubg-yellow hover:underline">
              Set it in your profile
            </Link>
            .
          </p>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="withdraw-amount">Amount (Rs)</Label>
              <Input
                id="withdraw-amount"
                type="number"
                min={100}
                max={realBalance}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Available balance: {formatPKR(realBalance)}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="withdraw-pin">6-digit PIN</Label>
              <Input
                id="withdraw-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={pending || pin.length !== 6}>
                {pending ? "Submitting..." : "Request withdrawal"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
