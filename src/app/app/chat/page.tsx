import { requireUser } from "@/lib/auth/dal";
import { getOrCreateGlobalChannel } from "@/lib/chat";
import { AngledCard } from "@/components/shared/AngledCard";
import { ChatWindow } from "@/components/chat/ChatWindow";

export default async function ChatPage() {
  const user = await requireUser();
  const channel = await getOrCreateGlobalChannel();

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-bold">Global Chat</h1>
      <AngledCard>
        <ChatWindow channelId={channel.id} currentUserIgn={user.pubgIgn} height="h-[60vh]" />
      </AngledCard>
    </div>
  );
}
