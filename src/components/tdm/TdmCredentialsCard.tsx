"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, Copy } from "lucide-react";
import { toast } from "sonner";
import { useRealtimeChannel } from "@/hooks/useRealtimeChannel";
import { tdmTopic } from "@/lib/realtime/topics";
import type { TdmCredentialsResult } from "@/lib/tdm";

async function fetchCredentials(challengeId: string): Promise<TdmCredentialsResult> {
  const res = await fetch(`/api/tdm/${challengeId}/credentials`);
  return res.json();
}

export function TdmCredentialsCard({
  challengeId,
  initial,
}: {
  challengeId: string;
  initial: TdmCredentialsResult;
}) {
  const { data, refetch } = useQuery({
    queryKey: ["tdm-credentials", challengeId],
    queryFn: () => fetchCredentials(challengeId),
    initialData: initial,
    refetchInterval: 30_000,
  });

  useRealtimeChannel(tdmTopic(challengeId), (event) => {
    if (event === "credentials_set") refetch();
  });

  const result = data ?? initial;

  function copy(text: string) {
    navigator.clipboard.writeText(text);
    toast.success("Copied");
  }

  return (
    <div className="rounded-md border border-loss/20 bg-loss/5 p-3">
      <AnimatePresence mode="wait">
        {result.status === "revealed" ? (
          <motion.div
            key="revealed"
            initial={{ opacity: 0, filter: "blur(6px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            transition={{ duration: 0.5 }}
            className="flex flex-col gap-2"
          >
            <p className="text-[10px] font-semibold uppercase tracking-wide text-loss">Room Credentials</p>
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm">Room: {result.roomId}</span>
              <button onClick={() => copy(result.roomId)} className="text-muted-foreground hover:text-foreground">
                <Copy className="size-4" />
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm">Pass: {result.roomPassword}</span>
              <button onClick={() => copy(result.roomPassword)} className="text-muted-foreground hover:text-foreground">
                <Copy className="size-4" />
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="not-eligible"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 text-sm opacity-70"
          >
            <Lock className="size-4" />
            {result.reason}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
