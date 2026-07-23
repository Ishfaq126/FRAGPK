import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { generateReferralCode } from "@/lib/referral";

async function upsertUser(opts: {
  phone: string;
  password: string;
  pubgUid: string;
  pubgIgn: string;
  pubgLevel: number;
  pubgRank: string;
  role: "PLAYER" | "FREELANCER" | "ADMIN";
  realBalance?: number;
}) {
  const passwordHash = await hashPassword(opts.password);
  const user = await prisma.user.upsert({
    where: { phone: opts.phone },
    update: {},
    create: {
      phone: opts.phone,
      passwordHash,
      pubgUid: opts.pubgUid,
      pubgIgn: opts.pubgIgn,
      pubgLevel: opts.pubgLevel,
      pubgRank: opts.pubgRank,
      role: opts.role,
      referralCode: generateReferralCode(),
      wallet: { create: { realBalance: opts.realBalance ?? 0 } },
    },
  });
  return user;
}

async function main() {
  console.log("Seeding demo users...");

  const admin = await upsertUser({
    phone: "+923000000001",
    password: "Admin@12345",
    pubgUid: "5000000001",
    pubgIgn: "FragPK_Admin",
    pubgLevel: 70,
    pubgRank: "Conqueror",
    role: "ADMIN",
    realBalance: 0,
  });

  const freelancer = await upsertUser({
    phone: "+923000000002",
    password: "Mod@12345",
    pubgUid: "5000000002",
    pubgIgn: "FragPK_Mod",
    pubgLevel: 65,
    pubgRank: "Ace Master",
    role: "FREELANCER",
    realBalance: 0,
  });

  const player1 = await upsertUser({
    phone: "+923001111111",
    password: "Player@123",
    pubgUid: "5000001001",
    pubgIgn: "ShadowSniper",
    pubgLevel: 58,
    pubgRank: "Crown",
    role: "PLAYER",
    realBalance: 5000,
  });

  const player2 = await upsertUser({
    phone: "+923002222222",
    password: "Player@123",
    pubgUid: "5000001002",
    pubgIgn: "DesertHawk",
    pubgLevel: 61,
    pubgRank: "Ace",
    role: "PLAYER",
    realBalance: 3000,
  });

  console.log("Seeding demo matches...");

  const now = Date.now();
  const startTime = new Date(now + 2 * 60 * 60 * 1000); // 2h from now
  const checkInOpensAt = new Date(startTime.getTime() - 30 * 60 * 1000);
  const credentialsRevealAt = new Date(startTime.getTime() - 10 * 60 * 1000);

  await prisma.match.create({
    data: {
      title: "FragPK Squad Showdown #1",
      mode: "SQUAD",
      entryFeePerPlayer: 100,
      prizePool: 3000,
      payoutStructure: [
        { placement: 1, amount: 1800 },
        { placement: 2, amount: 900 },
        { placement: 3, amount: 300 },
      ],
      moderatorBounty: 200,
      maxTeams: 25,
      startTime,
      checkInOpensAt,
      credentialsRevealAt,
      createdByAdminId: admin.id,
    },
  });

  await prisma.match.create({
    data: {
      title: "FragPK Solo Sprint #1",
      mode: "SOLO",
      entryFeePerPlayer: 50,
      prizePool: 1000,
      payoutStructure: [
        { placement: 1, amount: 600 },
        { placement: 2, amount: 300 },
        { placement: 3, amount: 100 },
      ],
      moderatorBounty: 100,
      maxTeams: 50,
      startTime: new Date(now + 4 * 60 * 60 * 1000),
      checkInOpensAt: new Date(now + 3.5 * 60 * 60 * 1000),
      credentialsRevealAt: new Date(now + 3.83 * 60 * 60 * 1000),
      createdByAdminId: admin.id,
    },
  });

  console.log("Done.", {
    admin: admin.phone,
    freelancer: freelancer.phone,
    players: [player1.phone, player2.phone],
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
