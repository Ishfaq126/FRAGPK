"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { formatShortTime } from "@/lib/datetime";

export type ChatMessage = {
  id: string;
  body: string;
  authorIgn: string;
  authorRole: string;
  createdAt: string;
  isSystem?: boolean;
};

const ROLE_COLOR: Record<string, string> = {
  ADMIN: "text-loss",
  FREELANCER: "text-gold",
  PLAYER: "text-pubg-yellow",
};

const ROLE_AVATAR_BG: Record<string, string> = {
  ADMIN: "bg-loss/20 text-loss",
  FREELANCER: "bg-gold/20 text-gold",
  PLAYER: "bg-pubg-yellow/20 text-pubg-yellow",
};

function initials(name: string) {
  return name.slice(0, 2).toUpperCase();
}

export function ChatMessageBubble({
  message,
  isOwn,
  showHeader,
}: {
  message: ChatMessage;
  isOwn: boolean;
  showHeader: boolean;
}) {
  if (message.isSystem) {
    return (
      <p className="text-center text-xs text-muted-foreground">{message.body}</p>
    );
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={cn("flex items-end gap-2", isOwn && "flex-row-reverse")}
    >
      <div className="w-8 shrink-0">
        {showHeader && !isOwn && (
          <div
            className={cn(
              "flex size-8 items-center justify-center rounded-full text-[10px] font-bold",
              ROLE_AVATAR_BG[message.authorRole]
            )}
          >
            {initials(message.authorIgn)}
          </div>
        )}
      </div>

      <div className={cn("flex max-w-[75%] flex-col gap-0.5", isOwn && "items-end")}>
        {showHeader && (
          <div className={cn("flex items-baseline gap-2 px-1", isOwn && "flex-row-reverse")}>
            <span className={cn("text-xs font-semibold", ROLE_COLOR[message.authorRole])}>
              {isOwn ? "You" : message.authorIgn}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {formatShortTime(message.createdAt)}
            </span>
          </div>
        )}
        <p
          className={cn(
            "rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm",
            isOwn
              ? "rounded-br-md bg-gold text-black"
              : "rounded-bl-md bg-white/8 text-foreground"
          )}
        >
          {message.body}
        </p>
      </div>
    </motion.div>
  );
}
