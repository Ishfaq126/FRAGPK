import "server-only";
import { prisma } from "@/lib/prisma";
import { debitReal, creditReal, writeAudit } from "@/lib/escrow";
import { getOrCreateMatchChannel, sendSystemMessage } from "@/lib/chat";
import { isReusableSquad, snapshotTeamForEntry } from "@/lib/teams";
import type { Prisma } from "@/generated/prisma/client";
import { RESULT_SUBMISSION_SLA_MIN } from "@/lib/pricing";

export class MatchActionError extends Error {}

const OPEN_STATUSES = new Set(["UNCLAIMED", "CLAIMED", "CREDENTIALS_SET"]);

type Tx = Prisma.TransactionClient;

/** Row-locks the match so concurrent registrations queue up and each sees an accurate entrant count. */
async function lockMatch(tx: Tx, matchId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Match" WHERE "id" = ${matchId} FOR UPDATE`;
  return tx.match.findUniqueOrThrow({ where: { id: matchId } });
}

/** `maxTeams` caps entrants: a registered squad counts once, a solo player counts once. */
export async function countEntrants(client: Tx | typeof prisma, matchId: string) {
  const [solos, squads] = await Promise.all([
    client.matchRegistration.count({ where: { matchId, teamId: null } }),
    client.matchRegistration.groupBy({ by: ["teamId"], where: { matchId, teamId: { not: null } } }),
  ]);
  return solos + squads.length;
}

async function assertHasOpenSlot(tx: Tx, match: { id: string; maxTeams: number }) {
  if ((await countEntrants(tx, match.id)) >= match.maxTeams) {
    throw new MatchActionError("This match is full");
  }
}

export async function registerForMatch(matchId: string, playerId: string) {
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, matchId);

    if (!OPEN_STATUSES.has(match.status)) {
      throw new MatchActionError("Registration is closed for this match");
    }
    if (new Date() >= match.startTime) {
      throw new MatchActionError("This match has already started");
    }

    const existing = await tx.matchRegistration.findUnique({
      where: { matchId_playerId: { matchId, playerId } },
    });
    if (existing) throw new MatchActionError("You are already registered for this match");
    await assertHasOpenSlot(tx, match);

    // Solo registration — pay your own entry fee directly. For DUO/SQUAD
    // matches, captains use registerTeamForMatch() instead so the whole
    // squad's fee can be split.
    await debitReal(tx, playerId, match.entryFeePerPlayer);

    await tx.transaction.create({
      data: {
        userId: playerId,
        type: "ENTRY_FEE",
        amount: match.entryFeePerPlayer,
        status: "APPROVED",
        relatedMatchId: matchId,
      },
    });

    return tx.matchRegistration.create({
      data: {
        matchId,
        playerId,
        paymentStatus: "PAID_CAPTAIN",
        amountPaid: match.entryFeePerPlayer,
      },
    });
  });
}

export async function checkInForMatch(matchId: string, playerId: string) {
  const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
  const now = new Date();

  if (now < match.checkInOpensAt) throw new MatchActionError("Check-in has not opened yet");
  if (now >= match.startTime) throw new MatchActionError("This match has already started");

  const registration = await prisma.matchRegistration.findUnique({
    where: { matchId_playerId: { matchId, playerId } },
  });
  if (!registration) throw new MatchActionError("You are not registered for this match");
  if (registration.paymentStatus === "UNPAID") {
    throw new MatchActionError("Payment required before check-in");
  }
  if (registration.checkInStatus) return registration;

  return prisma.matchRegistration.update({
    where: { id: registration.id },
    data: { checkInStatus: true, checkedInAt: now },
  });
}

const MODE_CAPACITY: Record<string, number> = { SOLO: 1, DUO: 2, SQUAD: 4 };

export type SplitMode = "CAPTAIN_PAYS" | "EQUAL" | "CUSTOM";

/**
 * Registers a whole squad for a DUO/SQUAD match in one go, splitting the
 * total fee (entryFeePerPlayer * memberCount) across the team according to
 * `splitMode`. Each member's owed amount is stored on TeamMember.feeShare —
 * CAPTAIN_PAYS debits the captain immediately; EQUAL/CUSTOM leave each
 * member's registration UNPAID until they call paySplitShare() themselves.
 * Placement rewards are later split back in these same proportions
 * (see reviewSubmission in this file).
 */
export async function registerTeamForMatch(params: {
  matchId: string;
  captainId: string;
  teamId: string;
  splitMode: SplitMode;
  customShares?: Record<string, number>;
}) {
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, params.matchId);
    if (!OPEN_STATUSES.has(match.status)) {
      throw new MatchActionError("Registration is closed for this match");
    }
    if (new Date() >= match.startTime) {
      throw new MatchActionError("This match has already started");
    }
    if (match.mode === "SOLO") {
      throw new MatchActionError("Solo matches don't support team registration");
    }

    const squad = await tx.team.findUniqueOrThrow({
      where: { id: params.teamId },
      include: { members: true },
    });
    if (squad.captainId !== params.captainId) {
      throw new MatchActionError("Only the team captain can register the squad");
    }
    if (!isReusableSquad(squad)) {
      throw new MatchActionError("This team isn't set up for match registration");
    }

    const capacity = MODE_CAPACITY[match.mode] ?? 4;
    if (squad.members.length > capacity) {
      throw new MatchActionError(`${match.mode} matches allow at most ${capacity} players per squad`);
    }

    const existing = await tx.matchRegistration.findFirst({
      where: { matchId: params.matchId, playerId: { in: squad.members.map((m) => m.userId) } },
    });
    if (existing) throw new MatchActionError("One or more team members are already registered for this match");
    await assertHasOpenSlot(tx, match);

    const team = await snapshotTeamForEntry(tx, squad, { context: "MATCH_SQUAD", matchId: match.id });

    const totalFee = match.entryFeePerPlayer * team.members.length;
    const shares = new Map<string, number>();

    if (params.splitMode === "CAPTAIN_PAYS") {
      for (const m of team.members) shares.set(m.userId, m.userId === params.captainId ? totalFee : 0);
    } else if (params.splitMode === "EQUAL") {
      const base = Math.floor(totalFee / team.members.length);
      let remainder = totalFee - base * team.members.length;
      for (const m of team.members) {
        shares.set(m.userId, base + (remainder > 0 ? 1 : 0));
        if (remainder > 0) remainder--;
      }
    } else {
      const provided = params.customShares ?? {};
      const sum = team.members.reduce((s, m) => s + (provided[m.userId] ?? 0), 0);
      if (sum !== totalFee) {
        throw new MatchActionError(`Custom shares must add up to Rs ${totalFee}`);
      }
      for (const m of team.members) shares.set(m.userId, provided[m.userId] ?? 0);
    }

    const registrations = [];
    for (const m of team.members) {
      const share = shares.get(m.userId) ?? 0;
      await tx.teamMember.update({ where: { id: m.id }, data: { feeShare: share } });

      const isCaptainPaysAll = params.splitMode === "CAPTAIN_PAYS";
      const isCaptain = m.userId === params.captainId;
      // Already-settled if: captain-pays-all covers everyone, or this member's split share is zero.
      const alreadySettled = isCaptainPaysAll || share === 0;
      let amountPaid = 0;

      if (isCaptainPaysAll && isCaptain) {
        await debitReal(tx, m.userId, totalFee);
        await tx.transaction.create({
          data: { userId: m.userId, type: "ENTRY_FEE", amount: totalFee, status: "APPROVED", relatedMatchId: match.id },
        });
        amountPaid = totalFee;
      }

      registrations.push(
        await tx.matchRegistration.create({
          data: {
            matchId: params.matchId,
            teamId: team.id,
            playerId: m.userId,
            paymentStatus: alreadySettled ? "PAID_CAPTAIN" : "UNPAID",
            amountPaid,
          },
        })
      );
    }

    return registrations;
  });
}

/** A non-captain (or captain, for their own share) pays their individually-owed portion of a split-fee squad registration. */
export async function paySplitShare(matchId: string, playerId: string) {
  return prisma.$transaction(async (tx) => {
    const registration = await tx.matchRegistration.findUnique({
      where: { matchId_playerId: { matchId, playerId } },
    });
    if (!registration) throw new MatchActionError("You are not registered for this match");
    if (!registration.teamId) throw new MatchActionError("This registration has no team fee split to pay");

    const teamMember = await tx.teamMember.findUniqueOrThrow({
      where: { teamId_userId: { teamId: registration.teamId, userId: playerId } },
    });
    const owed = teamMember.feeShare;
    if (owed <= 0) throw new MatchActionError("Nothing owed on this registration");

    // Atomically claim the UNPAID row before debiting — otherwise a
    // double-click (two concurrent "pay my share" requests) can both read
    // UNPAID and both debit the player for the same share.
    const claim = await tx.matchRegistration.updateMany({
      where: { id: registration.id, paymentStatus: "UNPAID" },
      data: { paymentStatus: "PAID_SPLIT", amountPaid: owed },
    });
    if (claim.count === 0) {
      throw new MatchActionError("Your share has already been paid");
    }

    await debitReal(tx, playerId, owed);
    await tx.transaction.create({
      data: { userId: playerId, type: "ENTRY_FEE", amount: owed, status: "APPROVED", relatedMatchId: matchId },
    });

    return tx.matchRegistration.findUniqueOrThrow({ where: { id: registration.id } });
  });
}

export type CredentialsResult =
  | { status: "locked"; revealAt: Date }
  | { status: "not_eligible"; reason: string }
  | { status: "revealed"; roomId: string; roomPassword: string };

/**
 * The one path that ever returns the actual room secret. Independently
 * re-validates payment + check-in + reveal-time on every call — the secret
 * never rides over Realtime, only a "go re-check" ping does (see Phase 3(b)).
 */
export async function getMatchCredentials(
  matchId: string,
  playerId: string
): Promise<CredentialsResult> {
  const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
  const registration = await prisma.matchRegistration.findUnique({
    where: { matchId_playerId: { matchId, playerId } },
  });

  if (!registration || registration.paymentStatus === "UNPAID") {
    return { status: "not_eligible", reason: "Payment pending" };
  }
  if (registration.disqualified) {
    return {
      status: "not_eligible",
      reason: `You have been disqualified from this match${registration.disqualifiedReason ? `: ${registration.disqualifiedReason}` : ""}`,
    };
  }
  if (!registration.checkInStatus) {
    return { status: "not_eligible", reason: "Check-in required" };
  }
  if (new Date() < match.credentialsRevealAt) {
    return { status: "locked", revealAt: match.credentialsRevealAt };
  }
  if (!match.roomId || !match.roomPassword) {
    return { status: "not_eligible", reason: "Room credentials not set yet — check back shortly" };
  }
  return { status: "revealed", roomId: match.roomId, roomPassword: match.roomPassword };
}

// ---------------------------------------------------------------------------
// Freelance Moderator cycle: claim -> credentials-set -> submission -> review
// ---------------------------------------------------------------------------

/** Atomic conditional update — prevents two freelancers claiming the same match. */
export async function claimMatch(matchId: string, freelancerId: string) {
  const result = await prisma.match.updateMany({
    where: { id: matchId, status: "UNCLAIMED" },
    data: { status: "CLAIMED", freelancerId, claimedAt: new Date() },
  });
  if (result.count === 0) {
    throw new MatchActionError("This match has already been claimed");
  }
  return prisma.match.findUniqueOrThrow({ where: { id: matchId } });
}

/** Callable by the assigned freelancer, or by an ADMIN overriding a stalled freelancer. */
export async function setMatchCredentials(params: {
  matchId: string;
  actorId: string;
  actorRole: "FREELANCER" | "ADMIN";
  roomId: string;
  roomPassword: string;
}) {
  const match = await prisma.match.findUniqueOrThrow({ where: { id: params.matchId } });

  if (params.actorRole !== "ADMIN" && match.freelancerId !== params.actorId) {
    throw new MatchActionError("You have not claimed this match");
  }
  if (!["CLAIMED", "CREDENTIALS_SET", "LIVE"].includes(match.status)) {
    throw new MatchActionError("This match is not in a state to receive credentials");
  }

  if (params.actorRole === "ADMIN" && match.freelancerId !== params.actorId) {
    // Only log when an admin is actually overriding someone else's match,
    // not when an admin happens to be the assigned freelancer themself.
    await writeAudit(prisma, {
      actorAdminId: params.actorId,
      action: "MATCH_CREDENTIALS_OVERRIDDEN",
      targetType: "Match",
      targetId: params.matchId,
      beforeJson: { roomId: match.roomId },
      afterJson: { roomId: params.roomId },
    });
  }

  // Conditional on the status read above, so this can't undo a results
  // submission or payout that landed in between.
  const result = await prisma.match.updateMany({
    where: { id: params.matchId, status: match.status },
    data: {
      roomId: params.roomId,
      roomPassword: params.roomPassword,
      status: match.status === "CLAIMED" ? "CREDENTIALS_SET" : match.status,
    },
  });
  if (result.count === 0) {
    throw new MatchActionError("This match was just updated — refresh and try again");
  }
  return prisma.match.findUniqueOrThrow({ where: { id: params.matchId } });
}

/**
 * Enforces the "your registered PUBG UID/IGN/level/rank must be accurate"
 * policy: callable by the assigned freelancer (who checks the player's
 * actual in-game profile against what they registered with) or an admin,
 * any time before the match is finalized. Disqualification immediately
 * revokes room-credential access (see getMatchCredentials above) and, once
 * results are approved, silently excludes the player from every payout
 * (see reviewSubmission below) — this is the "kicked from room / rewards
 * withheld" consequence, applied uniformly regardless of when it's caught.
 */
export async function disqualifyRegistration(params: {
  matchId: string;
  playerId: string;
  actorId: string;
  actorRole: "FREELANCER" | "ADMIN";
  reason: string;
}) {
  const match = await prisma.match.findUniqueOrThrow({ where: { id: params.matchId } });
  if (params.actorRole !== "ADMIN" && match.freelancerId !== params.actorId) {
    throw new MatchActionError("You have not claimed this match");
  }
  if (match.status === "COMPLETED" || match.status === "CANCELLED") {
    throw new MatchActionError("This match has already finished");
  }

  const registration = await prisma.matchRegistration.findUnique({
    where: { matchId_playerId: { matchId: params.matchId, playerId: params.playerId } },
    include: { player: { select: { pubgIgn: true } } },
  });
  if (!registration) throw new MatchActionError("This player is not registered for this match");

  const claim = await prisma.matchRegistration.updateMany({
    where: { id: registration.id, disqualified: false },
    data: {
      disqualified: true,
      disqualifiedReason: params.reason,
      disqualifiedAt: new Date(),
      disqualifiedById: params.actorId,
    },
  });
  if (claim.count === 0) throw new MatchActionError("This player is already disqualified");
  const updated = await prisma.matchRegistration.findUniqueOrThrow({ where: { id: registration.id } });

  await writeAudit(prisma, {
    actorAdminId: params.actorId,
    action: "MATCH_PLAYER_DISQUALIFIED",
    targetType: "MatchRegistration",
    targetId: registration.id,
    beforeJson: { disqualified: false },
    afterJson: { disqualified: true, reason: params.reason },
    note: params.reason,
  });

  const channel = await getOrCreateMatchChannel(params.matchId);
  await sendSystemMessage({
    channelId: channel.id,
    actorId: params.actorId,
    body: `${registration.player.pubgIgn} has been disqualified from this match (PUBG ID/stats mismatch: ${params.reason}). They will not receive room access or rewards.`,
  });

  return updated;
}

export function computeSlaDeadline(match: { startTime: Date; estimatedDurationMin: number }) {
  return new Date(
    match.startTime.getTime() + (match.estimatedDurationMin + RESULT_SUBMISSION_SLA_MIN) * 60_000
  );
}

export async function submitMatchResults(params: {
  matchId: string;
  freelancerId: string;
  scorecardProofUrl?: string;
  videoProofUrl?: string;
  placements: { playerId: string; placement: number }[];
  kills: { playerId: string; kills: number }[];
}) {
  const match = await prisma.match.findUniqueOrThrow({ where: { id: params.matchId } });

  if (match.freelancerId !== params.freelancerId) {
    throw new MatchActionError("You have not claimed this match");
  }
  if (!["CREDENTIALS_SET", "LIVE"].includes(match.status)) {
    throw new MatchActionError("This match is not ready for a results submission");
  }

  const registrations = await prisma.matchRegistration.findMany({ where: { matchId: params.matchId } });
  // Solo players are their own entrant; squad members share their team's.
  const entrantByPlayer = new Map(
    registrations.filter((r) => r.paymentStatus !== "UNPAID").map((r) => [r.playerId, r.teamId ?? r.playerId])
  );
  for (const p of [...params.placements.map((p) => p.playerId), ...params.kills.map((k) => k.playerId)]) {
    if (!entrantByPlayer.has(p)) {
      throw new MatchActionError("Every placement/kill entry must reference a paid player registered for this match");
    }
  }

  // Every entry below turns into a payout, so each prize may appear only once.
  const entrantByPlacement = new Map<number, string>();
  const placementByEntrant = new Map<string, number>();
  for (const { playerId, placement } of params.placements) {
    const entrant = entrantByPlayer.get(playerId)!;
    if (
      (entrantByPlacement.get(placement) ?? entrant) !== entrant ||
      (placementByEntrant.get(entrant) ?? placement) !== placement
    ) {
      throw new MatchActionError("Each placement must go to one player/squad, and each player/squad to one placement");
    }
    entrantByPlacement.set(placement, entrant);
    placementByEntrant.set(entrant, placement);
  }
  if (new Set(params.placements.map((p) => p.playerId)).size !== params.placements.length) {
    throw new MatchActionError("A player can only have one placement entry");
  }
  if (new Set(params.kills.map((k) => k.playerId)).size !== params.kills.length) {
    throw new MatchActionError("A player can only have one kill entry");
  }

  return prisma.$transaction(async (tx) => {
    // Atomically claim the match first — two concurrent submissions would
    // otherwise both be reviewable, and each approval pays out in full.
    const claim = await tx.match.updateMany({
      where: { id: params.matchId, status: { in: ["CREDENTIALS_SET", "LIVE"] } },
      data: { status: "PENDING_REVIEW" },
    });
    if (claim.count === 0) {
      throw new MatchActionError("This match is not ready for a results submission");
    }

    return tx.freelancerSubmission.create({
      data: {
        matchId: params.matchId,
        freelancerId: params.freelancerId,
        scorecardProofUrl: params.scorecardProofUrl,
        videoProofUrl: params.videoProofUrl,
        finalScoresJson: { placements: params.placements, kills: params.kills } as never,
        submittedAt: new Date(),
        slaDeadlineAt: computeSlaDeadline(match),
      },
    });
  });
}

// ---------------------------------------------------------------------------
// Admin match ops: create match, override credentials, approve/reject payout
// ---------------------------------------------------------------------------

export async function createMatch(params: {
  adminId: string;
  title: string;
  mode: "SOLO" | "DUO" | "SQUAD";
  entryFeePerPlayer: number;
  prizePool: number;
  payoutStructure: { placement: number; amount: number }[];
  killRewardPerKill: number;
  moderatorBounty: number;
  maxTeams: number;
  startTime: Date;
  estimatedDurationMin: number;
}) {
  const checkInOpensAt = new Date(params.startTime.getTime() - 30 * 60_000);
  const credentialsRevealAt = new Date(params.startTime.getTime() - 10 * 60_000);

  return prisma.match.create({
    data: {
      title: params.title,
      mode: params.mode,
      entryFeePerPlayer: params.entryFeePerPlayer,
      prizePool: params.prizePool,
      payoutStructure: params.payoutStructure,
      killRewardPerKill: params.killRewardPerKill,
      moderatorBounty: params.moderatorBounty,
      maxTeams: params.maxTeams,
      startTime: params.startTime,
      estimatedDurationMin: params.estimatedDurationMin,
      checkInOpensAt,
      credentialsRevealAt,
      createdByAdminId: params.adminId,
    },
  });
}

/**
 * Approve pays out every placement in `payoutStructure` and every kill entry
 * to the referenced registered player, and credits the freelancer's bounty;
 * reject records the reason and reopens the match so the freelancer can submit
 * corrected results. `finalScoresJson` entries reference players
 * by `playerId` directly (chosen from a dropdown/checklist of this match's
 * registrations in the submission form) — no free-text name matching.
 */
export async function reviewSubmission(params: {
  adminId: string;
  submissionId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    // Atomically claim this submission's PENDING review before computing or
    // moving a single rupee — a double-click or a retried request must be
    // unable to run the payout loop below twice for the same submission.
    const claim = await tx.freelancerSubmission.updateMany({
      where: { id: params.submissionId, adminApprovalStatus: "PENDING" },
      data: {
        adminApprovalStatus: params.decision,
        adminReviewedById: params.adminId,
        adminReviewNote: params.note,
        reviewedAt: new Date(),
      },
    });
    if (claim.count === 0) {
      throw new MatchActionError("This submission has already been reviewed");
    }

    const submission = await tx.freelancerSubmission.findUniqueOrThrow({
      where: { id: params.submissionId },
    });
    const match = await tx.match.findUniqueOrThrow({ where: { id: submission.matchId } });

    // Move the match on together with its submission. Requiring PENDING_REVIEW
    // means a match can be paid out once, whatever submissions exist for it.
    const transition = await tx.match.updateMany({
      where: { id: match.id, status: "PENDING_REVIEW" },
      data: { status: params.decision === "APPROVED" ? "COMPLETED" : "CREDENTIALS_SET" },
    });
    if (transition.count === 0 && params.decision === "APPROVED") {
      throw new MatchActionError("This match is not awaiting review");
    }

    const unmatched: string[] = [];

    if (params.decision === "APPROVED") {
      const registrations = await tx.matchRegistration.findMany({
        where: { matchId: match.id },
        include: { player: { select: { id: true, pubgIgn: true } } },
      });
      const registrationByPlayerId = new Map(registrations.map((r) => [r.playerId, r]));
      const payoutStructure = match.payoutStructure as unknown as {
        placement: number;
        amount: number;
      }[];
      const results = submission.finalScoresJson as unknown as {
        placements: { playerId: string; placement: number }[];
        kills: { playerId: string; kills: number }[];
      } | null;

      // Kill rewards are always individual. Placement rewards are individual
      // for solo registrations, but for a team registration (DUO/SQUAD) the
      // placement amount is split across the squad in the same proportion
      // each member contributed to the entry fee (TeamMember.feeShare) — pay
      // more into the pot, get more of the placement reward back. Paid once
      // per team even if multiple rows share that team's placement.
      const teamPlacementPaid = new Set<string>();

      for (const killEntry of results?.kills ?? []) {
        const killAmount = killEntry.kills * match.killRewardPerKill;
        if (killAmount <= 0) continue;

        const reg = registrationByPlayerId.get(killEntry.playerId);
        if (!reg) {
          unmatched.push(killEntry.playerId);
          continue;
        }
        if (reg.disqualified) continue;

        await creditReal(tx, reg.player.id, killAmount);
        await tx.transaction.create({
          data: {
            userId: reg.player.id,
            type: "PRIZE_PAYOUT",
            amount: killAmount,
            status: "APPROVED",
            relatedMatchId: match.id,
            reviewedByAdminId: params.adminId,
            reviewedAt: new Date(),
            note: `${killEntry.kills} kills: Rs${killAmount}`,
          },
        });
      }

      for (const placementEntry of results?.placements ?? []) {
        const placementAmount =
          payoutStructure.find((p) => p.placement === placementEntry.placement)?.amount ?? 0;
        if (placementAmount <= 0) continue;

        const reg = registrationByPlayerId.get(placementEntry.playerId);
        if (!reg) {
          unmatched.push(placementEntry.playerId);
          continue;
        }
        if (!reg.teamId) {
          if (reg.disqualified) continue;
          await creditReal(tx, reg.player.id, placementAmount);
          await tx.transaction.create({
            data: {
              userId: reg.player.id,
              type: "PRIZE_PAYOUT",
              amount: placementAmount,
              status: "APPROVED",
              relatedMatchId: match.id,
              reviewedByAdminId: params.adminId,
              reviewedAt: new Date(),
              note: `Placement #${placementEntry.placement}: Rs${placementAmount}`,
            },
          });
          continue;
        }

        if (teamPlacementPaid.has(reg.teamId)) continue;
        teamPlacementPaid.add(reg.teamId);

        // Shares are worked out over the WHOLE squad, then members who were
        // disqualified or never paid are skipped — their part of the reward is
        // forfeited, not redirected to the rest of the squad.
        const teamMembers = await tx.teamMember.findMany({ where: { teamId: reg.teamId } });
        const totalShare = teamMembers.reduce((sum, m) => sum + m.feeShare, 0);
        for (const member of teamMembers) {
          const memberReg = registrationByPlayerId.get(member.userId);
          if (!memberReg || memberReg.disqualified || memberReg.paymentStatus === "UNPAID") continue;
          const proportion = totalShare > 0 ? member.feeShare / totalShare : 1 / teamMembers.length;
          const memberAmount = Math.floor(placementAmount * proportion);
          if (memberAmount <= 0) continue;

          await creditReal(tx, member.userId, memberAmount);
          await tx.transaction.create({
            data: {
              userId: member.userId,
              type: "PRIZE_PAYOUT",
              amount: memberAmount,
              status: "APPROVED",
              relatedMatchId: match.id,
              reviewedByAdminId: params.adminId,
              reviewedAt: new Date(),
              note: `Placement #${placementEntry.placement} (squad share): Rs${memberAmount}`,
            },
          });
        }
      }

      if (match.freelancerId && match.moderatorBounty > 0) {
        await creditReal(tx, match.freelancerId, match.moderatorBounty);
        await tx.transaction.create({
          data: {
            userId: match.freelancerId,
            type: "BOUNTY",
            amount: match.moderatorBounty,
            status: "APPROVED",
            relatedMatchId: match.id,
            reviewedByAdminId: params.adminId,
            reviewedAt: new Date(),
          },
        });
      }
    }

    await writeAudit(tx, {
      actorAdminId: params.adminId,
      action: `MATCH_SUBMISSION_${params.decision}`,
      targetType: "FreelancerSubmission",
      targetId: submission.id,
      afterJson: { unmatchedPlacements: unmatched } as Prisma.InputJsonValue,
      note: params.note,
    });

    return submission;
  });
}
