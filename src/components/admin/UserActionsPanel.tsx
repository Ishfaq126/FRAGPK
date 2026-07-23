"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function UserActionsPanel({
  userId,
  isBanned,
  kycStatus,
  role,
}: {
  userId: string;
  isBanned: boolean;
  kycStatus: string;
  role: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustNote, setAdjustNote] = useState("");

  async function call(url: string, body: unknown) {
    setPending(true);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Action failed");
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {isBanned ? (
          <Button disabled={pending} onClick={() => call(`/api/admin/users/${userId}/ban`, { isBanned: false })}>
            Unban
          </Button>
        ) : (
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="destructive" disabled={pending} />}>Ban</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Ban this user?</AlertDialogTitle>
                <AlertDialogDescription>They will lose access to all app routes immediately.</AlertDialogDescription>
              </AlertDialogHeader>
              <Input placeholder="Reason" value={banReason} onChange={(e) => setBanReason(e.target.value)} />
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => call(`/api/admin/users/${userId}/ban`, { isBanned: true, reason: banReason })}
                >
                  Ban
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        {role === "PLAYER" && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => call(`/api/admin/users/${userId}/promote`, {})}
          >
            Promote to Freelancer
          </Button>
        )}
      </div>

      {kycStatus === "PENDING" && (
        <div className="flex gap-2">
          <Button
            disabled={pending}
            className="bg-win text-black hover:bg-win/90"
            onClick={() => call(`/api/admin/users/${userId}/kyc`, { decision: "APPROVED" })}
          >
            Approve KYC
          </Button>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => call(`/api/admin/users/${userId}/kyc`, { decision: "REJECTED" })}
          >
            Reject KYC
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
        <Label>Manual balance adjustment</Label>
        <div className="flex gap-2">
          <Input
            type="number"
            placeholder="Amount (+/-)"
            value={adjustAmount}
            onChange={(e) => setAdjustAmount(e.target.value)}
            className="max-w-40"
          />
          <Input
            placeholder="Reason (required)"
            value={adjustNote}
            onChange={(e) => setAdjustNote(e.target.value)}
          />
          <Button
            disabled={pending || !adjustAmount || !adjustNote}
            onClick={async () => {
              const ok = await call(`/api/admin/users/${userId}/adjust-balance`, {
                amount: Number(adjustAmount),
                note: adjustNote,
              });
              if (ok) {
                setAdjustAmount("");
                setAdjustNote("");
                toast.success("Balance adjusted");
              }
            }}
          >
            Apply
          </Button>
        </div>
      </div>
    </div>
  );
}
