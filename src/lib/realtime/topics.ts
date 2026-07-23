// Pure topic-name helpers — safe to import from client or server code.
// Broadcasting itself (lib/realtime/channels.ts) is server-only.

export const matchTopic = (matchId: string) => `match:${matchId}`;
export const tdmTopic = (challengeId: string) => `tdm:${challengeId}`;
export const chatTopic = (channelId: string) => `chat:${channelId}`;
export const adminOverviewTopic = () => "admin:overview";
