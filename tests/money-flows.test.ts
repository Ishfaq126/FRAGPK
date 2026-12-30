/**
 * Integration tests for the flows that move real money. They need a real
 * Postgres (the guarantees under test are row locks and conditional updates),
 * pointed at by TEST_DATABASE_URL — deliberately NOT DATABASE_URL, so running
 * the suite can never write test rows into a live database by accident.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";

if (!process.env.TEST_DATABASE_URL) {
  throw new Error("Set TEST_DATABASE_URL to a disposable, migrated Postgres database");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

// Loaded lazily because lib/prisma reads DATABASE_URL at import time.
const load = async () => ({
  ...(await import("@/lib/prisma")),
  ...(await import("@/lib/matches")),
  ...(await import("@/lib/tdm")),
  ...(await import("@/lib/teams")),
  ...(await import("@/lib/escrow")),
});
const lib = load();

after(async () => (await lib).prisma.$disconnect());

type Role = "PLAYER" | "FREELANCER" | "ADMIN";

async function makeUser(balance = 0, role: Role = "PLAYER") {
  const { prisma } = await lib;
  const id = randomUUID();
  return prisma.user.create({
    data: {
      phone: id,
      passwordHash: "x",
      pubgUid: id,
      pubgIgn: id.slice(0, 8),
      pubgLevel: 50,
      pubgRank: "Ace",
      role,
      referralCode: id,
      wallet: { create: { realBalance: balance } },
    },
  });
}

async function wallet(userId: string) {
  const { prisma } = await lib;
  const w = await prisma.wallet.findUniqueOrThrow({ where: { userId } });
  return { real: w.realBalance, escrow: w.escrowBalance };
}

async function makeSquad(size: number, balance: number) {
  const { createTeam, addTeamMember } = await lib;
  const members = await Promise.all(Array.from({ length: size }, () => makeUser(balance)));
  const team = await createTeam(members[0].id);
  for (const m of members.slice(1)) {
    await addTeamMember({ teamId: team.id, captainId: members[0].id, memberPubgUid: m.pubgUid });
  }
  return { teamId: team.id, captain: members[0], members };
}

async function makeMatch(opts: { mode?: "SOLO" | "DUO" | "SQUAD"; maxTeams?: number; fee?: number } = {}) {
  const { createMatch } = await lib;
  const admin = await makeUser(0, "ADMIN");
  const match = await createMatch({
    adminId: admin.id,
    title: "Test match",
    mode: opts.mode ?? "SOLO",
    entryFeePerPlayer: opts.fee ?? 100,
    prizePool: 1000,
    payoutStructure: [
      { placement: 1, amount: 400 },
      { placement: 2, amount: 200 },
    ],
    killRewardPerKill: 10,
    moderatorBounty: 50,
    maxTeams: opts.maxTeams ?? 25,
    startTime: new Date(Date.now() + 3_600_000),
    estimatedDurationMin: 30,
  });
  return { match, admin };
}

/** Claims the match and sets the room, leaving it ready for a result submission. */
async function openRoom(matchId: string) {
  const { claimMatch, setMatchCredentials } = await lib;
  const mod = await makeUser(0, "FREELANCER");
  await claimMatch(matchId, mod.id);
  await setMatchCredentials({ matchId, actorId: mod.id, actorRole: "FREELANCER", roomId: "1", roomPassword: "1" });
  return mod;
}

const settle = async <T>(ps: Promise<T>[]) => {
  const results = await Promise.allSettled(ps);
  return results.filter((r) => r.status === "fulfilled").length;
};

test("a match never accepts more entrants than maxTeams, even concurrently", async () => {
  const { registerForMatch, prisma } = await lib;
  const { match } = await makeMatch({ maxTeams: 2 });
  const players = await Promise.all(Array.from({ length: 6 }, () => makeUser(100)));

  assert.equal(await settle(players.map((p) => registerForMatch(match.id, p.id))), 2);
  assert.equal(await prisma.matchRegistration.count({ where: { matchId: match.id } }), 2);
  const balances = await Promise.all(players.map((p) => wallet(p.id)));
  assert.equal(balances.reduce((s, b) => s + b.real, 0), 400, "rejected players must keep their fee");
});

test("maxTeams counts a squad as one entrant", async () => {
  const { registerForMatch, registerTeamForMatch } = await lib;
  const { match } = await makeMatch({ mode: "SQUAD", maxTeams: 2 });
  for (let i = 0; i < 2; i++) {
    const squad = await makeSquad(3, 300);
    await registerTeamForMatch({ matchId: match.id, captainId: squad.captain.id, teamId: squad.teamId, splitMode: "EQUAL" });
  }
  const late = await makeUser(100);
  await assert.rejects(registerForMatch(match.id, late.id), /full/i);
});

test("concurrent result submissions produce one submission and one payout", async () => {
  const { registerForMatch, submitMatchResults, reviewSubmission, prisma } = await lib;
  const { match, admin } = await makeMatch();
  const player = await makeUser(100);
  await registerForMatch(match.id, player.id);
  const mod = await openRoom(match.id);

  await settle(
    Array.from({ length: 4 }, () =>
      submitMatchResults({
        matchId: match.id,
        freelancerId: mod.id,
        placements: [{ playerId: player.id, placement: 1 }],
        kills: [],
      })
    )
  );
  const submissions = await prisma.freelancerSubmission.findMany({ where: { matchId: match.id } });
  await settle(
    submissions.map((s) => reviewSubmission({ adminId: admin.id, submissionId: s.id, decision: "APPROVED" }))
  );

  assert.equal((await wallet(player.id)).real, 400);
  assert.equal((await wallet(mod.id)).real, 50);
  assert.equal(submissions.length, 1);
});

test("a rejected submission reopens the match so results can be corrected", async () => {
  const { registerForMatch, submitMatchResults, reviewSubmission } = await lib;
  const { match, admin } = await makeMatch();
  const player = await makeUser(100);
  await registerForMatch(match.id, player.id);
  const mod = await openRoom(match.id);
  const submit = (placement: number) =>
    submitMatchResults({
      matchId: match.id,
      freelancerId: mod.id,
      placements: [{ playerId: player.id, placement }],
      kills: [],
    });

  const first = await submit(2);
  await reviewSubmission({ adminId: admin.id, submissionId: first.id, decision: "REJECTED", note: "wrong place" });
  const second = await submit(1);
  await reviewSubmission({ adminId: admin.id, submissionId: second.id, decision: "APPROVED" });
  assert.equal((await wallet(player.id)).real, 400);
});

test("submissions that would pay a prize twice are refused", async () => {
  const { registerForMatch, submitMatchResults } = await lib;
  const { match } = await makeMatch();
  const [a, b] = await Promise.all([makeUser(100), makeUser(100)]);
  await registerForMatch(match.id, a.id);
  await registerForMatch(match.id, b.id);
  const mod = await openRoom(match.id);
  const base = { matchId: match.id, freelancerId: mod.id };

  await assert.rejects(
    submitMatchResults({ ...base, kills: [], placements: [{ playerId: a.id, placement: 1 }, { playerId: b.id, placement: 1 }] }),
    /placement/i
  );
  await assert.rejects(
    submitMatchResults({ ...base, kills: [], placements: [{ playerId: a.id, placement: 1 }, { playerId: a.id, placement: 2 }] }),
    /placement/i
  );
  await assert.rejects(
    submitMatchResults({ ...base, placements: [], kills: [{ playerId: a.id, kills: 5 }, { playerId: a.id, kills: 5 }] }),
    /kill/i
  );
});

test("a disqualified teammate's prize share is forfeited, not redistributed", async () => {
  const { registerTeamForMatch, paySplitShare, submitMatchResults, reviewSubmission, disqualifyRegistration } = await lib;
  const { match, admin } = await makeMatch({ mode: "SQUAD" });
  const squad = await makeSquad(4, 100);
  await registerTeamForMatch({ matchId: match.id, captainId: squad.captain.id, teamId: squad.teamId, splitMode: "EQUAL" });
  for (const m of squad.members) await paySplitShare(match.id, m.id);
  const mod = await openRoom(match.id);

  // The disqualified player is also the one the moderator picked to represent the squad.
  const cheater = squad.members[1];
  const submission = await submitMatchResults({
    matchId: match.id,
    freelancerId: mod.id,
    placements: [{ playerId: cheater.id, placement: 1 }],
    kills: [{ playerId: cheater.id, kills: 5 }],
  });
  await disqualifyRegistration({
    matchId: match.id, playerId: cheater.id, actorId: mod.id, actorRole: "FREELANCER", reason: "UID mismatch",
  });
  await reviewSubmission({ adminId: admin.id, submissionId: submission.id, decision: "APPROVED" });

  const real = await Promise.all(squad.members.map(async (m) => (await wallet(m.id)).real));
  assert.deepEqual(real, [100, 0, 100, 100]);
});

test("entering a squad in a second match does not change what is owed for the first", async () => {
  const { registerTeamForMatch, paySplitShare, removeTeamMember } = await lib;
  const { match: cheap } = await makeMatch({ mode: "DUO", fee: 100 });
  const { match: pricey } = await makeMatch({ mode: "DUO", fee: 600 });
  const squad = await makeSquad(2, 1000);
  const entry = { captainId: squad.captain.id, teamId: squad.teamId, splitMode: "EQUAL" as const };
  await registerTeamForMatch({ ...entry, matchId: cheap.id });
  await registerTeamForMatch({ ...entry, matchId: pricey.id });

  // Editing the roster afterwards must not strand an existing registration either.
  const mate = squad.members[1];
  await removeTeamMember({ teamId: squad.teamId, captainId: squad.captain.id, memberUserId: mate.id });
  await paySplitShare(cheap.id, mate.id);
  assert.equal((await wallet(mate.id)).real, 900);
});

test("deleting one TDM challenge refunds exactly that challenge's wager", async () => {
  const { createChallenge, deleteChallenge } = await lib;
  const squad = await makeSquad(2, 1000);
  const entry = { creatorId: squad.captain.id, teamSize: "TWO_V_TWO" as const, teamId: squad.teamId };
  const small = await createChallenge({ ...entry, wagerAmount: 100 });
  await createChallenge({ ...entry, wagerAmount: 1000 });
  await deleteChallenge(small.id, squad.captain.id);
  for (const m of squad.members) assert.deepEqual(await wallet(m.id), { real: 500, escrow: 500 });
});

test("a player cannot be on both sides of a TDM challenge", async () => {
  const { createChallenge, acceptChallenge, createTeam, addTeamMember } = await lib;
  const squad = await makeSquad(2, 1000);
  const challenge = await createChallenge({
    creatorId: squad.captain.id, teamSize: "TWO_V_TWO", teamId: squad.teamId, wagerAmount: 100,
  });
  const rival = await makeUser(1000);
  const rivalTeam = await createTeam(rival.id);
  await addTeamMember({ teamId: rivalTeam.id, captainId: rival.id, memberPubgUid: squad.members[1].pubgUid });
  await assert.rejects(acceptChallenge(challenge.id, rival.id, rivalTeam.id), /both sides/i);
  assert.deepEqual(await wallet(rival.id), { real: 1000, escrow: 0 });
});

test("a TDM pays out once when approval races a dispute or a room update", async () => {
  const { createChallenge, acceptChallenge, claimTdmChallenge, setTdmCredentials, submitTdmResult, reviewTdmResult, raiseDispute, prisma } =
    await lib;
  const admin = await makeUser(0, "ADMIN");
  for (let i = 0; i < 15; i++) {
    const [a, b, mod] = await Promise.all([makeUser(100), makeUser(100), makeUser(0, "FREELANCER")]);
    const c = await createChallenge({ creatorId: a.id, teamSize: "ONE_V_ONE", wagerAmount: 100 });
    await acceptChallenge(c.id, b.id);
    await claimTdmChallenge(c.id, mod.id);
    const room = { challengeId: c.id, actorId: mod.id, actorRole: "FREELANCER" as const, roomId: "1", roomPassword: "1" };
    await setTdmCredentials(room);
    await submitTdmResult({ challengeId: c.id, freelancerId: mod.id, winnerTeamId: c.creatorTeamId });

    await settle<unknown>([
      reviewTdmResult({ adminId: admin.id, challengeId: c.id, decision: "APPROVED" }),
      raiseDispute({ challengeId: c.id, raisedById: b.id, reason: "I won" }),
      setTdmCredentials(room),
    ]);

    // Either the payout won (final) or the dispute did (nothing paid yet) — never both.
    const { status } = await prisma.tdmChallenge.findUniqueOrThrow({ where: { id: c.id } });
    const { real } = await wallet(a.id);
    assert.deepEqual({ status, real }, real === 160 ? { status: "COMPLETED", real } : { status: "DISPUTED", real: 0 });
  }
});

test("the same payment receipt can only be credited once", async () => {
  const { submitDeposit, reviewDeposit } = await lib;
  const admin = await makeUser(0, "ADMIN");
  const player = await makeUser();
  const trx = randomUUID();
  const deposit = (trxIdReference: string) =>
    submitDeposit({ userId: player.id, amount: 500, paymentGateway: "EASYPAISA", trxIdReference });
  const claims = await Promise.all([deposit(trx.toUpperCase()), deposit(trx.toLowerCase())]);
  const approved = await settle(
    claims.map((d) => reviewDeposit({ adminId: admin.id, transactionId: d.id, decision: "APPROVED" }))
  );
  assert.equal(approved, 1);
  assert.equal((await wallet(player.id)).real, 500);
});
