"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CredentialsSetForm({
  matchId,
  existingRoomId,
  existingRoomPassword,
}: {
  matchId: string;
  existingRoomId?: string | null;
  existingRoomPassword?: string | null;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [roomId, setRoomId] = useState(existingRoomId ?? "");
  const [roomPassword, setRoomPassword] = useState(existingRoomPassword ?? "");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await fetch(`/api/matches/${matchId}/credentials-set`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, roomPassword }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Failed to set credentials");
      return;
    }
    toast.success("Room credentials broadcast to registered players");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="roomId">Room ID</Label>
          <Input id="roomId" required value={roomId} onChange={(e) => setRoomId(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="roomPassword">Room Password</Label>
          <Input
            id="roomPassword"
            required
            value={roomPassword}
            onChange={(e) => setRoomPassword(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" disabled={pending} className="bg-gold text-black hover:bg-gold/90">
        {pending ? "Saving..." : existingRoomId ? "Update credentials" : "Set credentials"}
      </Button>
    </form>
  );
}
