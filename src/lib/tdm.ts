import "server-only";
import { prisma } from "@/lib/prisma";
import {
  moveRealToEscrow,
  releaseEscrowToReal,
  removeFromEscrow,
  creditReal,
  writeAudit,
} from "@/lib/escrow";
import { isReusableSquad, snapshotTeamForEntry } from "@/lib/teams";
import type { Prisma } from "@/generated/prisma/client";
import { TDM_PLATFORM_FEE_RATE, TDM_ESTIMATED_DURATION_MIN, RESULT_SUBMISSION_SLA_MIN } from "@/lib/pricing";

export class TdmActionError extends Error {}

type Tx = Prisma.TransactionClient;

const TDM_TEAM_CAPACITY: Record<string, number> = { ONE_V_ONE: 1, TWO_V_TWO: 2, FOUR_V_FOUR: 4 };

/** Used when a player enters solo (no existing squad picked) — a 1-member team of just themself. */
async function ensureSoloTeam(tx: Tx, userId: string) {
  return tx.team.create({
    data: {
      context: "TDM_SIDE",
      captainId: userId,
      members: { create: { userId, isCaptain: true } },
    },
    include: { members: true },
  });
}

/**
 * Enters a copy of an existing squad (formed via "My Squads" or the LFG board)
 * as one side of a 2v2/4v4 challenge — only the captain can commit their squad, and
 * its member count must exactly match the challenge's declared team size.
 */
async function enterExistingTeam(
  tx: Tx,
  userId: string,
  teamSize: "ONE_V_ONE" | "TWO_V_TWO" | "FOUR_V_FOUR",
  teamId: string
) {
  const requiredSize = TDM_TEAM_CAPACITY[teamSize];
  const team = await tx.team.findUniqueOrThrow({ where: { id: teamId }, include: { members: true } });
  if (team.captainId !== userId) {
    throw new TdmActionError("Only the squad captain can enter it into a challenge");
  }
  if (!isReusableSquad(team)) throw new TdmActionError("This squad is already locked into an entry");
  if (team.members.length !== requiredSize) {
    throw new TdmActionError(
      `This challenge needs exactly ${requiredSize} player(s) — your squad has ${team.members.length}`
    );
  }
  return snapshotTeamForEntry(tx, team, { context: "TDM_SIDE" });
}

async function resolveTeamForEntry(
  tx: Tx,
  userId: string,
  teamSize: "ONE_V_ONE" | "TWO_V_TWO" | "FOUR_V_FOUR",
  teamId: string | undefined
) {
  if (teamId) return enterExistingTeam(tx, userId, teamSize, teamId);
  if (TDM_TEAM_CAPACITY[teamSize] !== 1) {
    throw new TdmActionError(`Select a squad with exactly ${TDM_TEAM_CAPACITY[teamSize]} players for this challenge`);
  }
  return ensureSoloTeam(tx, userId);
}

/** Splits the wager evenly across every member of the team, escrowing each individually (remainder to the first member). */
async function escrowTeamWager(tx: Tx, team: { id: string; members: { userId: string }[] }, wagerAmount: number) {
  const base = Math.floor(wagerAmount / team.members.length);
  let remainder = wagerAmount - base * team.members.length;
  for (const m of team.members) {
    const share = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    await moveRealToEscrow(tx, m.userId, share);
    await tx.teamMember.update({
      where: { teamId_userId: { teamId: team.id, userId: m.userId } },
      data: { feeShare: share },
    });
  }
}

/** The reverse of escrowTeamWager — refunds each member their own escrowed share. */
async function refundTeamWager(tx: Tx, teamId: string) {
  const members = await tx.teamMember.findMany({ where: { teamId } });
  for (const m of members) {
    await releaseEscrowToReal(tx, m.userId, m.feeShare);
  }
}

async function isChallengeParticipant(
  client: Tx | typeof prisma,
  challenge: { creatorTeamId: string; acceptedByTeamId: string | null },
  userId: string
): Promise<boolean> {
  const teamIds = [challenge.creatorTeamId, challenge.acceptedByTeamId].filter(Boolean) as string[];
  const membership = await client.teamMember.findFirst({ where: { teamId: { in: teamIds }, userId } });
  return !!membership;
}

export async function createChallenge(params: {
  creatorId: string;
  teamSize: "ONE_V_ONE" | "TWO_V_TWO" | "FOUR_V_FOUR";
  wagerAmount: number;
  teamId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const team = await resolveTeamForEntry(tx, params.creatorId, params.teamSize, params.teamId);
    await escrowTeamWager(tx, team, params.wagerAmount);

    return tx.tdmChallenge.create({
      data: {
        creatorId: params.creatorId,
        creatorTeamId: team.id,
        teamSize: params.teamSize,
        wagerAmount: params.wagerAmount,
        status: "OPEN",
      },
    });
  });
}

/**
 * Atomic conditional update + dual escrow in one transaction: if any member's
 * balance is insufficient, the whole transaction (including the OPEN->ACCEPTED
 * flip) rolls back, so the challenge is never left half-escrowed. Once both
 * sides are locked in, the challenge drops into the same unclaimed pool
 * freelancers pull matches from.
 */
export async function acceptChallenge(challengeId: string, accepterId: string, teamId?: string) {
  return prisma.$transaction(async (tx) => {
    const challenge = await tx.tdmChallenge.findUniqueOrThrow({ where: { id: challengeId } });
    if (challenge.creatorId === accepterId) {
      throw new TdmActionError("You cannot accept your own challenge");
    }

    const result = await tx.tdmChallenge.updateMany({
      where: { id: challengeId, status: "OPEN" },
      data: { status: "ACCEPTED" },
    });
    if (result.count === 0) {
      throw new TdmActionError("This challenge is no longer open");
    }

    const team = await resolveTeamForEntry(tx, accepterId, challenge.teamSize, teamId);
    const overlap = await tx.teamMember.findFirst({
      where: { teamId: challenge.creatorTeamId, userId: { in: team.members.map((m) => m.userId) } },
    });
    if (overlap) throw new TdmActionError("A player can't be on both sides of a challenge");
    await escrowTeamWager(tx, team, challenge.wagerAmount);

    return tx.tdmChallenge.update({
      where: { id: challengeId },
      data: { acceptedByTeamId: team.id },
    });
  });
}

export async function deleteChallenge(challengeId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const challenge = await tx.tdmChallenge.findUniqueOrThrow({ where: { id: challengeId } });
    if (challenge.creatorId !== userId) {
      throw new TdmActionError("Only the creator can delete this challenge");
    }

    const result = await tx.tdmChallenge.updateMany({
      where: { id: challengeId, status: "OPEN" },
      data: { status: "DELETED" },
    });
    if (result.count === 0) {
      throw new TdmActionError("This challenge has already been accepted and can no longer be deleted");
    }

    await refundTeamWager(tx, challenge.creatorTeamId);
    return tx.tdmChallenge.findUniqueOrThrow({ where: { id: challengeId } });
  });
}

// ---------------------------------------------------------------------------
// Freelance moderator room cycle (mirrors Matches): claim -> room credentials
// -> submit result -> admin review. Players never report results themselves.
// ---------------------------------------------------------------------------

/** Atomic conditional update — prevents two freelancers claiming the same challenge. */
export async function claimTdmChallenge(challengeId: string, freelancerId: string) {
  const result = await prisma.tdmChallenge.updateMany({
    where: { id: challengeId, status: "ACCEPTED" },
    data: { status: "CLAIMED", freelancerId, claimedAt: new Date() },
  });
  if (result.count === 0) {
    throw new TdmActionError("This challenge has already been claimed");
  }
  return prisma.tdmChallenge.findUniqueOrThrow({ where: { id: challengeId } });
}

export async function setTdmCredentials(params: {
  challengeId: string;
  actorId: string;
  actorRole: "FREELANCER" | "ADMIN";
  roomId: string;
  roomPassword: string;
}) {
  const challenge = await prisma.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });

  if (params.actorRole !== "ADMIN" && challenge.freelancerId !== params.actorId) {
    throw new TdmActionError("You have not claimed this challenge");
  }
  if (!["CLAIMED", "ROOM_SET"].includes(challenge.status)) {
    throw new TdmActionError("This challenge is not in a state to receive room credentials");
  }

  const isFirstSet = challenge.status === "CLAIMED";
  const roomSetAt = isFirstSet ? new Date() : challenge.roomSetAt!;
  const slaDeadlineAt = isFirstSet
    ? new Date(roomSetAt.getTime() + (TDM_ESTIMATED_DURATION_MIN + RESULT_SUBMISSION_SLA_MIN) * 60_000)
    : challenge.slaDeadlineAt!;

  // Conditional on the status read above: an unconditional write could drag a
  // challenge that was submitted or paid out meanwhile back to ROOM_SET.
  const result = await prisma.tdmChallenge.updateMany({
    where: { id: params.challengeId, status: challenge.status },
    data: {
      roomId: params.roomId,
      roomPassword: params.roomPassword,
      status: "ROOM_SET",
      roomSetAt,
      slaDeadlineAt,
    },
  });
  if (result.count === 0) {
    throw new TdmActionError("This challenge was just updated — refresh and try again");
  }
  return prisma.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });
}

export async function submitTdmResult(params: {
  challengeId: string;
  freelancerId: string;
  winnerTeamId: string;
  proofUrl?: string;
}) {
  const challenge = await prisma.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });

  if (challenge.freelancerId !== params.freelancerId) {
    throw new TdmActionError("You have not claimed this challenge");
  }
  if (challenge.status !== "ROOM_SET") {
    throw new TdmActionError("This challenge is not ready for a result submission");
  }
  if (![challenge.creatorTeamId, challenge.acceptedByTeamId].includes(params.winnerTeamId)) {
    throw new TdmActionError("Winner must be one of the two participating teams");
  }

  const result = await prisma.tdmChallenge.updateMany({
    where: { id: params.challengeId, status: "ROOM_SET" },
    data: {
      proposedWinnerTeamId: params.winnerTeamId,
      proofUrl: params.proofUrl,
      submittedAt: new Date(),
      adminApprovalStatus: "PENDING",
      status: "PENDING_REVIEW",
    },
  });
  if (result.count === 0) {
    throw new TdmActionError("This challenge is not ready for a result submission");
  }
  return prisma.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });
}

/** Admin approves the freelancer's proposed winner (triggers payout) or rejects it (opens a dispute for manual resolution). */
export async function reviewTdmResult(params: {
  adminId: string;
  challengeId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    if (params.decision === "REJECTED") {
      // Atomically claim the review before creating the dispute — otherwise
      // a double-click could open two dispute records for the same result.
      const claim = await tx.tdmChallenge.updateMany({
        where: { id: params.challengeId, status: "PENDING_REVIEW", adminApprovalStatus: "PENDING" },
        data: {
          status: "DISPUTED",
          adminApprovalStatus: "REJECTED",
          adminReviewedById: params.adminId,
          adminReviewNote: params.note,
          reviewedAt: new Date(),
        },
      });
      if (claim.count === 0) {
        throw new TdmActionError("This challenge has no pending result submission");
      }
      const challenge = await tx.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });
      await tx.tdmDispute.create({
        data: {
          tdmChallengeId: challenge.id,
          raisedById: params.adminId,
          reason: params.note ?? "Admin rejected the submitted result",
        },
      });
      return challenge;
    }

    // Claim the review first (outer guard, gives a clean "already reviewed"
    // error) — payoutTdmChallenge below has its own authoritative claim on
    // the challenge itself, so money can never move twice either way.
    const claim = await tx.tdmChallenge.updateMany({
      where: { id: params.challengeId, status: "PENDING_REVIEW", adminApprovalStatus: "PENDING" },
      data: {
        adminApprovalStatus: "APPROVED",
        adminReviewedById: params.adminId,
        adminReviewNote: params.note,
        reviewedAt: new Date(),
      },
    });
    if (claim.count === 0) {
      throw new TdmActionError("This challenge has no pending result submission");
    }

    const challenge = await tx.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });
    return payoutTdmChallenge(tx, challenge, challenge.proposedWinnerTeamId!);
  });
}

/**
 * The single authoritative money-moving step for a TDM challenge — reached
 * from two different callers (a freelancer's approved result, or an admin's
 * dispute resolution). The atomic claim at the top guarantees this challenge
 * can be paid out exactly once no matter which caller gets here first, or
 * how many times either is invoked concurrently/accidentally.
 */
async function payoutTdmChallenge(
  tx: Tx,
  challenge: { id: string; creatorTeamId: string; acceptedByTeamId: string | null; wagerAmount: number },
  winnerTeamId: string
) {
  if (![challenge.creatorTeamId, challenge.acceptedByTeamId].includes(winnerTeamId)) {
    throw new TdmActionError("Winner must be one of the two participating teams");
  }

  const claimed = await tx.tdmChallenge.updateMany({
    where: { id: challenge.id, status: { not: "COMPLETED" } },
    data: { status: "COMPLETED", winnerTeamId, resolvedAt: new Date() },
  });
  if (claimed.count === 0) {
    throw new TdmActionError("This challenge has already been resolved and paid out");
  }

  const loserTeamId = winnerTeamId === challenge.creatorTeamId ? challenge.acceptedByTeamId! : challenge.creatorTeamId;

  const [winnerMembers, loserMembers] = await Promise.all([
    tx.teamMember.findMany({ where: { teamId: winnerTeamId } }),
    tx.teamMember.findMany({ where: { teamId: loserTeamId } }),
  ]);

  // Remove exactly what was actually escrowed for each member (their own
  // `feeShare` from escrowTeamWager) rather than a freshly recomputed equal
  // split — the wager doesn't always divide evenly, so re-deriving an even
  // split here would remove the wrong amount from whichever member absorbed
  // the remainder, leaving stale "dust" in their escrow balance forever.
  for (const m of loserMembers) {
    await removeFromEscrow(tx, m.userId, m.feeShare);
  }

  // Platform keeps a cut of the combined pot; the rest is split among the
  // winning team's members. The fee itself isn't credited anywhere — it's
  // simply the gap between what leaves both sides' escrow and what gets paid
  // out.
  const totalPot = challenge.wagerAmount * 2;
  const platformFee = Math.round(totalPot * TDM_PLATFORM_FEE_RATE);
  const payoutPot = totalPot - platformFee;
  const winnerShare = Math.floor(payoutPot / winnerMembers.length);
  for (const m of winnerMembers) {
    await removeFromEscrow(tx, m.userId, m.feeShare);
    await creditReal(tx, m.userId, winnerShare);
    await tx.transaction.create({
      data: {
        userId: m.userId,
        type: "PRIZE_PAYOUT",
        amount: winnerShare,
        status: "APPROVED",
        relatedTdmId: challenge.id,
      },
    });
  }

  return tx.tdmChallenge.findUniqueOrThrow({ where: { id: challenge.id } });
}

/** Lets any member of either side flag a stuck or disputed result (e.g. they disagree with the freelancer's submission). */
export async function raiseDispute(params: { challengeId: string; raisedById: string; reason: string }) {
  return prisma.$transaction(async (tx) => {
    const challenge = await tx.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });
    if (!(await isChallengeParticipant(tx, challenge, params.raisedById))) {
      throw new TdmActionError("You are not part of this challenge");
    }

    // Atomic claim: if an admin approves the result at the same moment, the
    // challenge must stay COMPLETED. Reopening a paid challenge as DISPUTED
    // would let resolveDispute pay it out a second time.
    const claim = await tx.tdmChallenge.updateMany({
      where: { id: challenge.id, status: { in: ["ROOM_SET", "PENDING_REVIEW"] } },
      data: { status: "DISPUTED" },
    });
    if (claim.count === 0) {
      throw new TdmActionError("This challenge is not in a disputable state");
    }

    await tx.tdmDispute.create({
      data: { tdmChallengeId: challenge.id, raisedById: params.raisedById, reason: params.reason },
    });
    return tx.tdmChallenge.findUniqueOrThrow({ where: { id: challenge.id } });
  });
}

/** Team display name — captain's IGN, plus a member count for squads bigger than one. */
export async function getTeamCaptains(teamIds: string[]) {
  const teams = await prisma.team.findMany({
    where: { id: { in: teamIds } },
    include: { members: { include: { user: { select: { id: true, pubgIgn: true } } } } },
  });
  const map = new Map<string, { userId: string; pubgIgn: string; memberCount: number }>();
  for (const team of teams) {
    const captain = team.members.find((m) => m.userId === team.captainId) ?? team.members[0];
    if (captain) {
      map.set(team.id, {
        userId: captain.user.id,
        pubgIgn: captain.user.pubgIgn,
        memberCount: team.members.length,
      });
    }
  }
  return map;
}

export async function resolveDispute(params: {
  adminId: string;
  disputeId: string;
  winnerTeamId: string;
  resolutionNote?: string;
}) {
  return prisma.$transaction(async (tx) => {
    // Outer guard on the dispute record itself (payoutTdmChallenge's own
    // atomic claim on the challenge is the real money-safety net, but this
    // gives a clean "already resolved" error without even reaching it).
    const claim = await tx.tdmDispute.updateMany({
      where: { id: params.disputeId, status: { not: "RESOLVED" } },
      data: { status: "RESOLVED" },
    });
    if (claim.count === 0) throw new TdmActionError("This dispute is already resolved");

    const dispute = await tx.tdmDispute.findUniqueOrThrow({ where: { id: params.disputeId } });
    const challenge = await tx.tdmChallenge.findUniqueOrThrow({ where: { id: dispute.tdmChallengeId } });
    const resolved = await payoutTdmChallenge(tx, challenge, params.winnerTeamId);

    await tx.tdmDispute.update({
      where: { id: dispute.id },
      data: {
        status: "RESOLVED",
        winnerTeamIdOverride: params.winnerTeamId,
        resolutionNote: params.resolutionNote,
        resolvedByAdminId: params.adminId,
        resolvedAt: new Date(),
      },
    });

    await writeAudit(tx, {
      actorAdminId: params.adminId,
      action: "TDM_DISPUTE_RESOLVED",
      targetType: "TdmDispute",
      targetId: dispute.id,
      afterJson: { winnerTeamId: params.winnerTeamId },
      note: params.resolutionNote,
    });

    return resolved;
  });
}

export type TdmCredentialsResult =
  | { status: "not_eligible"; reason: string }
  | { status: "revealed"; roomId: string; roomPassword: string };

/** Only a participant can see the room; there's no advance-reveal timer like Matches since TDM rooms are set up on the spot. */
export async function getTdmCredentials(challengeId: string, userId: string): Promise<TdmCredentialsResult> {
  const challenge = await prisma.tdmChallenge.findUniqueOrThrow({ where: { id: challengeId } });

  if (!(await isChallengeParticipant(prisma, challenge, userId))) {
    return { status: "not_eligible", reason: "You are not part of this challenge" };
  }

  if (!challenge.roomId || !challenge.roomPassword) {
    return { status: "not_eligible", reason: "Room credentials not set yet — check back shortly" };
  }
  return { status: "revealed", roomId: challenge.roomId, roomPassword: challenge.roomPassword };
}
