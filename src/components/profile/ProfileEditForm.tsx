"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PubgAccuracyNotice } from "@/components/shared/PubgAccuracyNotice";

export function ProfileEditForm({
  pubgUid,
  pubgIgn,
  pubgLevel,
  pubgRank,
}: {
  pubgUid: string;
  pubgIgn: string;
  pubgLevel: number;
  pubgRank: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [form, setForm] = useState({ pubgUid, pubgIgn, pubgLevel: String(pubgLevel), pubgRank });
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setErrors({});

    const res = await fetch("/api/profile/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, pubgLevel: Number(form.pubgLevel) }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      if (data.issues) setErrors(data.issues);
      toast.error(data.error ?? "Failed to update profile");
      return;
    }
    toast.success("Profile updated");
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Edit details
      </Button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pubgUid">PUBG UID</Label>
          <Input
            id="pubgUid"
            value={form.pubgUid}
            onChange={(e) => setForm((f) => ({ ...f, pubgUid: e.target.value }))}
            required
          />
          {errors.pubgUid?.map((err) => (
            <p key={err} className="text-xs text-loss">
              {err}
            </p>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pubgIgn">PUBG In-Game Name</Label>
          <Input
            id="pubgIgn"
            value={form.pubgIgn}
            onChange={(e) => setForm((f) => ({ ...f, pubgIgn: e.target.value }))}
            required
          />
          {errors.pubgIgn?.map((err) => (
            <p key={err} className="text-xs text-loss">
              {err}
            </p>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pubgLevel">PUBG Level</Label>
          <Input
            id="pubgLevel"
            type="number"
            min={1}
            max={100}
            value={form.pubgLevel}
            onChange={(e) => setForm((f) => ({ ...f, pubgLevel: e.target.value }))}
            required
          />
          {errors.pubgLevel?.map((err) => (
            <p key={err} className="text-xs text-loss">
              {err}
            </p>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pubgRank">PUBG Rank</Label>
          <Input
            id="pubgRank"
            value={form.pubgRank}
            onChange={(e) => setForm((f) => ({ ...f, pubgRank: e.target.value }))}
            required
          />
          {errors.pubgRank?.map((err) => (
            <p key={err} className="text-xs text-loss">
              {err}
            </p>
          ))}
        </div>
      </div>

      <PubgAccuracyNotice />

      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="bg-gold text-black hover:bg-gold/90">
          {pending ? "Saving..." : "Save changes"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => {
            setOpen(false);
            setForm({ pubgUid, pubgIgn, pubgLevel: String(pubgLevel), pubgRank });
            setErrors({});
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
