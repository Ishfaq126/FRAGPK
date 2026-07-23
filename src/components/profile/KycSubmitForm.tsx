"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function KycSubmitForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/profile/kyc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cnicNumber: form.get("cnicNumber"),
        cnicFrontUrl: form.get("cnicFrontUrl"),
        cnicBackUrl: form.get("cnicBackUrl"),
      }),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Submission failed");
      return;
    }
    toast.success("CNIC submitted for review");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cnicNumber">CNIC number</Label>
        <Input id="cnicNumber" name="cnicNumber" placeholder="42101-1234567-1" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cnicFrontUrl">CNIC front image URL</Label>
        <Input id="cnicFrontUrl" name="cnicFrontUrl" placeholder="https://..." required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cnicBackUrl">CNIC back image URL</Label>
        <Input id="cnicBackUrl" name="cnicBackUrl" placeholder="https://..." required />
      </div>
      <Button type="submit" disabled={pending} className="w-fit bg-gold text-black hover:bg-gold/90">
        {pending ? "Submitting..." : "Submit for verification"}
      </Button>
    </form>
  );
}
