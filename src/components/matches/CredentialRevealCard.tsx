"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, Copy } from "lucide-react";
import { toast } from "sonner";
import { AngledCard } from "@/components/shared/AngledCard";
import { CountdownTimer } from "./CountdownTimer";
import { useRealtimeChannel } from "@/hooks/useRealtimeChannel";
import { matchTopic } from "@/lib/realtime/topics";
import type { CredentialsResult } from "@/lib/matches";

async function fetchCredentials(matchId: string): Promise<CredentialsResult> {
  const res = await fetch(`/api/matches/${matchId}/credentials`);
  const data = await res.json();
  if (data.status === "locked") data.revealAt = new Date(data.revealAt);
  return data;
}

export function CredentialRevealCard({
  matchId,
  initial,
}: {
  matchId: string;
  initial: CredentialsResult;
}) {
  const { data, refetch } = useQuery({
    queryKey: ["match-credentials", matchId],
    queryFn: () => fetchCredentials(matchId),
    initialData: initial,
    // Realtime is the primary trigger; this interval is just a safety net
    // in case a broadcast is missed (dropped connection, etc).
    refetchInterval: 60_000,
  });

  useRealtimeChannel(matchTopic(matchId), (event) => {
    if (event === "credentials_set") refetch();
  });

  const result = data ?? initial;

  function copy(text: string) {
    navigator.clipboard.writeText(text);
    toast.success("Copied");
  }

  return (
    <AngledCard className="border-loss/20">
      <AnimatePresence mode="wait">
        {result.status === "revealed" ? (
          <motion.div
            key="revealed"
            initial={{ opacity: 0, filter: "blur(6px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            transition={{ duration: 0.5 }}
            className="flex flex-col gap-3"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-loss">
              Room Credentials
            </p>
            <CredentialRow label="Room ID" value={result.roomId} onCopy={copy} />
            <CredentialRow label="Password" value={result.roomPassword} onCopy={copy} />
          </motion.div>
        ) : result.status === "locked" ? (
          <motion.div
            key="locked"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center gap-2 py-4 text-center"
          >
            <Lock className="size-5 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Room ID / Pass reveal in</p>
            <span className="font-mono text-xl text-gold">
              <CountdownTimer target={result.revealAt} onComplete={() => refetch()} />
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="not-eligible"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center gap-2 py-4 text-center opacity-60"
          >
            <Lock className="size-5" />
            <p className="text-sm">{result.reason}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </AngledCard>
  );
}

function CredentialRow({
  label,
  value,
  onCopy,
}: {
  label: string;
  value: string;
  onCopy: (v: string) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border border-loss/30 bg-loss/5 px-3 py-2">
      <div>
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="font-mono text-base">{value}</p>
      </div>
      <button onClick={() => onCopy(value)} className="text-muted-foreground hover:text-foreground">
        <Copy className="size-4" />
      </button>
    </div>
  );
}
