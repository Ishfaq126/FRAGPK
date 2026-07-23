import { cn } from "@/lib/utils";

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

export function ChatMessageBubble({ message, isOwn }: { message: ChatMessage; isOwn: boolean }) {
  if (message.isSystem) {
    return (
      <p className="text-center text-xs text-muted-foreground">{message.body}</p>
    );
  }

  return (
    <div className={cn("flex flex-col gap-0.5", isOwn && "items-end")}>
      <div className="flex items-baseline gap-2">
        <span className={cn("text-xs font-semibold", ROLE_COLOR[message.authorRole])}>
          {message.authorIgn}
        </span>
        <span className="text-[10px] text-muted-foreground">
          {new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
      <p
        className={cn(
          "max-w-[85%] rounded-lg px-3 py-1.5 text-sm",
          isOwn ? "bg-gold/20 text-foreground" : "bg-white/5"
        )}
      >
        {message.body}
      </p>
    </div>
  );
}
