"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CreateSquadButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function create() {
    setPending(true);
    const res = await fetch("/api/teams", { method: "POST" });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create squad");
      return;
    }
    toast.success("Squad created — add your teammates by PUBG UID");
    router.refresh();
  }

  return (
    <Button size="sm" disabled={pending} onClick={create} className="bg-gold text-black hover:bg-gold/90">
      <Plus className="size-4" /> Create squad
    </Button>
  );
}
