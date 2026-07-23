import "server-only";
import { prisma } from "@/lib/prisma";

export class TeamActionError extends Error {}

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
 * challenges). Deliberately excludes TDM's own internal `TDM_SIDE` bookkeeping
 * teams (the throwaway 1-member team created behind the scenes for a solo
 * wager), which would otherwise flood this list with single-member junk.
 */
export async function getMyTeams(userId: string) {
  return prisma.team.findMany({
    where: { context: "MATCH_SQUAD", captainId: userId },
    include: { members: { include: { user: { select: { pubgIgn: true, pubgUid: true } } } } },
    orderBy: { createdAt: "desc" },
  });
}
