"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRealtimeChannel } from "@/hooks/useRealtimeChannel";
import { chatTopic } from "@/lib/realtime/topics";
import { ChatMessageBubble, type ChatMessage } from "./ChatMessageBubble";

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
      <div ref={scrollRef} className={`flex flex-col gap-3 overflow-y-auto rounded-lg border border-white/10 bg-white/5 p-3 ${height}`}>
        {!loaded ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet — say hello.</p>
        ) : (
          messages.map((m) => (
            <ChatMessageBubble key={m.id} message={m} isOwn={m.authorIgn === currentUserIgn} />
          ))
        )}
      </div>
      <form onSubmit={onSubmit} className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message..."
          maxLength={500}
        />
        <Button type="submit" disabled={pending} className="bg-gold text-black hover:bg-gold/90">
          Send
        </Button>
      </form>
    </div>
  );
}
