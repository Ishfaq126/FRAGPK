"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatPKR } from "@/lib/money";

type Member = {
  userId: string;
  pubgIgn: string;
  pubgUid: string;
  isCaptain: boolean;
  feeShare: number;
};

export function SquadCard({ teamId, members }: { teamId: string; members: Member[] }) {
  const router = useRouter();
  const [pubgUid, setPubgUid] = useState("");
  const [pending, setPending] = useState(false);

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await fetch(`/api/teams/${teamId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberPubgUid: pubgUid }),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to add member");
      return;
    }
    toast.success("Member added");
    setPubgUid("");
    router.refresh();
  }

  async function removeMember(userId: string) {
    setPending(true);
    const res = await fetch(`/api/teams/${teamId}/members/${userId}`, { method: "DELETE" });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to remove member");
      return;
    }
    toast.success("Member removed");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {members.map((m) => (
          <div key={m.userId} className="flex items-center justify-between gap-2 text-sm">
            <span>
              {m.pubgIgn} {m.isCaptain && <Badge variant="outline" className="ml-1">Captain</Badge>}
            </span>
            <div className="flex items-center gap-2">
              {m.feeShare > 0 && <span className="text-xs text-gold">{formatPKR(m.feeShare)} owed</span>}
              {!m.isCaptain && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={pending}
                  onClick={() => removeMember(m.userId)}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {members.length < 4 && (
        <form onSubmit={addMember} className="flex gap-2">
          <Input
            placeholder="Teammate's PUBG UID"
            value={pubgUid}
            onChange={(e) => setPubgUid(e.target.value)}
            required
          />
          <Button type="submit" disabled={pending} variant="outline">
            Add
          </Button>
        </form>
      )}
    </div>
  );
}
