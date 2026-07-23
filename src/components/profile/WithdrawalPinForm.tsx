"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function WithdrawalPinForm({ hasPin }: { hasPin: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPin, setNewPin] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await fetch("/api/profile/withdrawal-pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPin }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Failed to set PIN");
      return;
    }
    toast.success(hasPin ? "Withdrawal PIN updated" : "Withdrawal PIN set");
    setCurrentPassword("");
    setNewPin("");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {hasPin
          ? "This PIN is required before every withdrawal."
          : "Set a 6-digit PIN — you'll need to enter it before every withdrawal."}
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="currentPassword">Account password</Label>
        <Input
          id="currentPassword"
          type="password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="newPin">{hasPin ? "New 6-digit PIN" : "6-digit PIN"}</Label>
        <Input
          id="newPin"
          type="password"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          required
          value={newPin}
          onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
      </div>
      <Button
        type="submit"
        disabled={pending || newPin.length !== 6}
        className="w-fit bg-gold text-black hover:bg-gold/90"
      >
        {pending ? "Saving..." : hasPin ? "Update PIN" : "Set PIN"}
      </Button>
    </form>
  );
}
