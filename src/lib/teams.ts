import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export class TeamActionError extends Error {}

type Tx = Prisma.TransactionClient;

/**
 * Freezes a reusable squad into a separate Team row for ONE match/challenge
 * entry. `TeamMember.feeShare` is what refunds, payouts and "pay my share"
 * read back later, so it has to belong to a single entry: if two entries
 * shared the squad's own rows, the second would overwrite what the first is
 * owed, and editing the roster would change who gets paid.
 */
export async function snapshotTeamForEntry(
  tx: Tx,
  team: { captainId: string; members: { userId: string; isCaptain: boolean }[] },
  entry: { context: "MATCH_SQUAD"; matchId: string } | { context: "TDM_SIDE" }
) {
  return tx.team.create({
    data: {
      ...entry,
      captainId: team.captainId,
      members: { create: team.members.map((m) => ({ userId: m.userId, isCaptain: m.isCaptain })) },
    },
    include: { members: true },
  });
}

/** True for squads a captain manages; false for per-entry snapshots, which must stay frozen. */
export function isReusableSquad(team: { context: string; matchId: string | null }) {
  return team.context === "MATCH_SQUAD" && team.matchId === null;
}

export async function createTeam(captainId: string) {
  return prisma.team.create({
    data: {
      context: "MATCH_SQUAD",
      captainId,
      members: { create: { userId: captainId, isCaptain: true } },
    },
    include: { members: { include: { user: { select: { pubgIgn: true, pubgUid: true } } } } },
  });
}

export async function addTeamMember(params: { teamId: string; captainId: string; memberPubgUid: string }) {
  const team = await prisma.team.findUniqueOrThrow({ where: { id: params.teamId } });
  if (team.captainId !== params.captainId) {
    throw new TeamActionError("Only the captain can add members");
  }
  if (!isReusableSquad(team)) throw new TeamActionError("This squad is locked into an entry");

  const member = await prisma.user.findUnique({ where: { pubgUid: params.memberPubgUid } });
  if (!member) throw new TeamActionError("No player found with that PUBG UID");

  const existing = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId: params.teamId, userId: member.id } },
  });
  if (existing) throw new TeamActionError("This player is already on the team");

  const memberCount = await prisma.teamMember.count({ where: { teamId: params.teamId } });
  if (memberCount >= 4) throw new TeamActionError("A squad can have at most 4 members");

  return prisma.teamMember.create({
    data: { teamId: params.teamId, userId: member.id, isCaptain: false },
  });
}

export async function removeTeamMember(params: { teamId: string; captainId: string; memberUserId: string }) {
  const team = await prisma.team.findUniqueOrThrow({ where: { id: params.teamId } });
  if (team.captainId !== params.captainId) {
    throw new TeamActionError("Only the captain can remove members");
  }
  if (!isReusableSquad(team)) throw new TeamActionError("This squad is locked into an entry");
  if (params.memberUserId === params.captainId) {
    throw new TeamActionError("The captain can't be removed from their own team");
  }

  await prisma.teamMember.delete({
    where: { teamId_userId: { teamId: params.teamId, userId: params.memberUserId } },
  });
}

/**
 * A captain's squads formed via "My Squads" or the LFG board — reusable
 * anywhere a captain needs to enter one as a unit (Match registration, TDM
 * challenges). Deliberately excludes the internal per-entry teams (TDM sides and
 * match snapshots), which would otherwise flood this list with duplicates.
 */
export async function getMyTeams(userId: string) {
  return prisma.team.findMany({
    where: { context: "MATCH_SQUAD", matchId: null, captainId: userId },
    include: { members: { include: { user: { select: { pubgIgn: true, pubgUid: true } } } } },
    orderBy: { createdAt: "desc" },
  });
}
