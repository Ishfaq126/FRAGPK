import "server-only";
import { prisma } from "@/lib/prisma";
import {
  moveRealToEscrow,
  releaseEscrowToReal,
  removeFromEscrow,
  creditReal,
  writeAudit,
} from "@/lib/escrow";
import type { Prisma } from "@/generated/prisma/client";
import { TDM_PLATFORM_FEE_RATE, TDM_ESTIMATED_DURATION_MIN, RESULT_SUBMISSION_SLA_MIN } from "@/lib/pricing";

export class TdmActionError extends Error {}

type Tx = Prisma.TransactionClient;

/**
 * v1 simplification: every TDM participant plays as the sole member/captain
 * of their own Team, regardless of the challenge's declared teamSize. Real
 * squad-vs-squad assembly (recruiting teammates before challenging) is a
 * fast-follow once the LFG board can hand off a roster into a Team.
 */
async function ensureSoloTeam(tx: Tx, userId: string) {
  return tx.team.create({
    data: {
      context: "TDM_SIDE",
      captainId: userId,
      members: { create: { userId, isCaptain: true } },
    },
  });
}

export async function createChallenge(params: {
  creatorId: string;
  teamSize: "ONE_V_ONE" | "TWO_V_TWO" | "FOUR_V_FOUR";
  wagerAmount: number;
}) {
  return prisma.$transaction(async (tx) => {
    const team = await ensureSoloTeam(tx, params.creatorId);
    await moveRealToEscrow(tx, params.creatorId, params.wagerAmount);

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
 * Atomic conditional update + dual escrow in one transaction: if the
 * accepter's balance is insufficient, `moveRealToEscrow` throws and the
 * whole transaction (including the OPEN->ACCEPTED flip) rolls back, so the
 * challenge is never left half-escrowed. Once both sides are locked in, the
 * challenge drops into the same unclaimed pool freelancers pull matches from.
 */
export async function acceptChallenge(challengeId: string, accepterId: string) {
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

    const team = await ensureSoloTeam(tx, accepterId);
    await moveRealToEscrow(tx, accepterId, challenge.wagerAmount);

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

    await releaseEscrowToReal(tx, challenge.creatorId, challenge.wagerAmount);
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

  return prisma.tdmChallenge.update({
    where: { id: params.challengeId },
    data: {
      roomId: params.roomId,
      roomPassword: params.roomPassword,
      status: "ROOM_SET",
      roomSetAt,
      slaDeadlineAt,
    },
  });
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

  return prisma.tdmChallenge.update({
    where: { id: params.challengeId },
    data: {
      proposedWinnerTeamId: params.winnerTeamId,
      proofUrl: params.proofUrl,
      submittedAt: new Date(),
      adminApprovalStatus: "PENDING",
      status: "PENDING_REVIEW",
    },
  });
}

/** Admin approves the freelancer's proposed winner (triggers payout) or rejects it (opens a dispute for manual resolution). */
export async function reviewTdmResult(params: {
  adminId: string;
  challengeId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const challenge = await tx.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });
    if (challenge.status !== "PENDING_REVIEW") {
      throw new TdmActionError("This challenge has no pending result submission");
    }

    if (params.decision === "REJECTED") {
      await tx.tdmDispute.create({
        data: {
          tdmChallengeId: challenge.id,
          raisedById: params.adminId,
          reason: params.note ?? "Admin rejected the submitted result",
        },
      });
      return tx.tdmChallenge.update({
        where: { id: challenge.id },
        data: {
          status: "DISPUTED",
          adminApprovalStatus: "REJECTED",
          adminReviewedById: params.adminId,
          adminReviewNote: params.note,
          reviewedAt: new Date(),
        },
      });
    }

    const resolved = await payoutTdmChallenge(tx, challenge, challenge.proposedWinnerTeamId!);
    return tx.tdmChallenge.update({
      where: { id: resolved.id },
      data: {
        adminApprovalStatus: "APPROVED",
        adminReviewedById: params.adminId,
        adminReviewNote: params.note,
        reviewedAt: new Date(),
      },
    });
  });
}

async function payoutTdmChallenge(tx: Tx, challenge: { id: string; creatorTeamId: string; acceptedByTeamId: string | null; wagerAmount: number }, winnerTeamId: string) {
  const loserTeamId = winnerTeamId === challenge.creatorTeamId ? challenge.acceptedByTeamId! : challenge.creatorTeamId;

  const [winnerMembers, loserMembers] = await Promise.all([
    tx.teamMember.findMany({ where: { teamId: winnerTeamId } }),
    tx.teamMember.findMany({ where: { teamId: loserTeamId } }),
  ]);

  const loserShare = Math.floor(challenge.wagerAmount / loserMembers.length);
  for (const m of loserMembers) {
    await removeFromEscrow(tx, m.userId, loserShare);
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
    await removeFromEscrow(tx, m.userId, Math.floor(challenge.wagerAmount / winnerMembers.length));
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

  return tx.tdmChallenge.update({
    where: { id: challenge.id },
    data: { status: "COMPLETED", winnerTeamId, resolvedAt: new Date() },
  });
}

/** Lets either participant flag a stuck or disputed result (e.g. they disagree with the freelancer's submission). */
export async function raiseDispute(params: { challengeId: string; raisedById: string; reason: string }) {
  return prisma.$transaction(async (tx) => {
    const challenge = await tx.tdmChallenge.findUniqueOrThrow({ where: { id: params.challengeId } });
    if (!["ROOM_SET", "PENDING_REVIEW"].includes(challenge.status)) {
      throw new TdmActionError("This challenge is not in a disputable state");
    }
    const isParticipant =
      challenge.creatorId === params.raisedById ||
      (challenge.acceptedByTeamId &&
        (await tx.team.findUnique({ where: { id: challenge.acceptedByTeamId } }))?.captainId ===
          params.raisedById);
    if (!isParticipant) throw new TdmActionError("You are not part of this challenge");

    await tx.tdmDispute.create({
      data: { tdmChallengeId: challenge.id, raisedById: params.raisedById, reason: params.reason },
    });
    return tx.tdmChallenge.update({ where: { id: challenge.id }, data: { status: "DISPUTED" } });
  });
}

/** v1 teams are solo, so "team display name" is just its captain's IGN. */
export async function getTeamCaptains(teamIds: string[]) {
  const teams = await prisma.team.findMany({
    where: { id: { in: teamIds } },
    include: { members: { include: { user: { select: { id: true, pubgIgn: true } } } } },
  });
  const map = new Map<string, { userId: string; pubgIgn: string }>();
  for (const team of teams) {
    const captain = team.members.find((m) => m.userId === team.captainId) ?? team.members[0];
    if (captain) map.set(team.id, { userId: captain.user.id, pubgIgn: captain.user.pubgIgn });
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
    const dispute = await tx.tdmDispute.findUniqueOrThrow({ where: { id: params.disputeId } });
    if (dispute.status === "RESOLVED") throw new TdmActionError("This dispute is already resolved");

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

  const isParticipant =
    challenge.creatorId === userId ||
    (challenge.acceptedByTeamId &&
      (await prisma.team.findUnique({ where: { id: challenge.acceptedByTeamId } }))?.captainId === userId);
  if (!isParticipant) return { status: "not_eligible", reason: "You are not part of this challenge" };

  if (!challenge.roomId || !challenge.roomPassword) {
    return { status: "not_eligible", reason: "Room credentials not set yet — check back shortly" };
  }
  return { status: "revealed", roomId: challenge.roomId, roomPassword: challenge.roomPassword };
}
