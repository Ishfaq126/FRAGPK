"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function DepositModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [gateway, setGateway] = useState<"EASYPAISA" | "JAZZCASH">("EASYPAISA");
  const [amount, setAmount] = useState("");
  const [trxId, setTrxId] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);

    const res = await fetch("/api/wallet/deposit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Number(amount),
        paymentGateway: gateway,
        trxIdReference: trxId,
      }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Deposit request failed");
      return;
    }

    toast.success("Deposit request submitted for review");
    setOpen(false);
    setAmount("");
    setTrxId("");
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="bg-win text-black hover:bg-win/90">Deposit</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Deposit funds</DialogTitle>
          <DialogDescription>
            Send funds via EasyPaisa or JazzCash, then submit the transaction ID
            here for admin verification.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Payment method</Label>
            <Select value={gateway} onValueChange={(v) => setGateway(v as typeof gateway)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EASYPAISA">EasyPaisa</SelectItem>
                <SelectItem value="JAZZCASH">JazzCash</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="amount">Amount (Rs)</Label>
            <Input
              id="amount"
              type="number"
              min={50}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="trxId">Transaction ID</Label>
            <Input
              id="trxId"
              required
              placeholder="From your EasyPaisa/JazzCash receipt"
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending} className="bg-win text-black hover:bg-win/90">
              {pending ? "Submitting..." : "Submit for review"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
