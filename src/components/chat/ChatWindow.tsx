"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRealtimeChannel } from "@/hooks/useRealtimeChannel";
import { chatTopic } from "@/lib/realtime/topics";
import { ChatMessageBubble, type ChatMessage } from "./ChatMessageBubble";

const GROUP_WINDOW_MS = 3 * 60_000;

/** A message shows its avatar/name/time header only if it starts a new "run" — a different author, a system message in between, or a >3min gap since the previous one from the same author (like Slack/Discord clustering). */
function shouldShowHeader(messages: ChatMessage[], index: number) {
  const current = messages[index];
  if (current.isSystem) return false;
  const prev = messages[index - 1];
  if (!prev || prev.isSystem) return true;
  if (prev.authorIgn !== current.authorIgn) return true;
  return new Date(current.createdAt).getTime() - new Date(prev.createdAt).getTime() > GROUP_WINDOW_MS;
}

export function ChatWindow({
  channelId,
  currentUserIgn,
  height = "h-96",
}: {
  channelId: string;
  currentUserIgn: string;
  height?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/chat/${channelId}/messages`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setMessages(data.messages ?? []);
          setLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [channelId]);

  useRealtimeChannel(chatTopic(channelId), (event, payload) => {
    if (event === "new_message") {
      setMessages((prev) => [...prev, payload as ChatMessage]);
    }
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setPending(true);
    const res = await fetch(`/api/chat/${channelId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: draft }),
    });
    setPending(false);
    if (!res.ok) {
      const data = await res.json();
      toast.error(data.error ?? "Failed to send message");
      return;
    }
    setDraft("");
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={scrollRef}
        className={`flex flex-col gap-2 overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-3 ${height}`}
      >
        {!loaded ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet — say hello.</p>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((m, i) => (
              <ChatMessageBubble
                key={m.id}
                message={m}
                isOwn={m.authorIgn === currentUserIgn}
                showHeader={shouldShowHeader(messages, i)}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
      <form onSubmit={onSubmit} className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message..."
          maxLength={500}
          className="rounded-full"
        />
        <Button
          type="submit"
          disabled={pending || !draft.trim()}
          size="icon"
          className="shrink-0 rounded-full bg-gold text-black hover:bg-gold/90"
        >
          <Send className="size-4" />
        </Button>
      </form>
    </div>
  );
}
