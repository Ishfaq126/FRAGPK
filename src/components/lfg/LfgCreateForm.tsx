"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { PubgAccuracyNotice } from "@/components/shared/PubgAccuracyNotice";

export function LfgCreateForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<"SOLO" | "DUO" | "SQUAD">("SQUAD");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      title: form.get("title"),
      description: form.get("description"),
      mode,
      levelRequirementMin: form.get("levelRequirementMin") || undefined,
      rankRequirementMin: form.get("rankRequirementMin") || undefined,
      slotsTotal: form.get("slotsTotal"),
      expiresInHours: form.get("expiresInHours"),
    };

    const res = await fetch("/api/lfg", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Failed to post");
      return;
    }
    toast.success("Recruitment post created");
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="bg-gold text-black hover:bg-gold/90">Post Recruitment</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Find teammates</DialogTitle>
          <DialogDescription>Post a recruitment card for your squad.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" name="description" required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Mode</Label>
              <Select value={mode} onValueChange={(v) => setMode(v as typeof mode)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DUO">Duo</SelectItem>
                  <SelectItem value="SQUAD">Squad</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="slotsTotal">Slots needed</Label>
              <Input id="slotsTotal" name="slotsTotal" type="number" min={1} max={4} defaultValue={1} required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="levelRequirementMin">Min level (optional)</Label>
              <Input id="levelRequirementMin" name="levelRequirementMin" type="number" min={1} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rankRequirementMin">Min rank (optional)</Label>
              <Input id="rankRequirementMin" name="rankRequirementMin" placeholder="Crown" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="expiresInHours">Expires in (hours)</Label>
            <Input id="expiresInHours" name="expiresInHours" type="number" min={1} max={72} defaultValue={24} />
          </div>

          <PubgAccuracyNotice />

          <DialogFooter>
            <Button type="submit" disabled={pending} className="bg-gold text-black hover:bg-gold/90">
              {pending ? "Posting..." : "Post"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
