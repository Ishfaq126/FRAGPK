import "server-only";
import { prisma } from "@/lib/prisma";

export class LfgActionError extends Error {}

export async function createLfgPost(params: {
  authorId: string;
  title: string;
  description: string;
  mode: "SOLO" | "DUO" | "SQUAD";
  levelRequirementMin?: number;
  rankRequirementMin?: string;
  slotsTotal: number;
  feeSplitDetails?: unknown;
  expiresInHours: number;
}) {
  return prisma.lfgPost.create({
    data: {
      authorId: params.authorId,
      title: params.title,
      description: params.description,
      mode: params.mode,
      levelRequirementMin: params.levelRequirementMin,
      rankRequirementMin: params.rankRequirementMin,
      slotsTotal: params.slotsTotal,
      feeSplitDetails: params.feeSplitDetails as never,
      expiresAt: new Date(Date.now() + params.expiresInHours * 60 * 60 * 1000),
    },
  });
}

export async function applyToLfgPost(postId: string, applicantId: string) {
  const post = await prisma.lfgPost.findUniqueOrThrow({ where: { id: postId } });
  if (post.authorId === applicantId) throw new LfgActionError("You cannot apply to your own post");
  if (post.status !== "OPEN") throw new LfgActionError("This post is no longer accepting applications");

  const existing = await prisma.lfgApplication.findUnique({
    where: { postId_applicantId: { postId, applicantId } },
  });
  if (existing) throw new LfgActionError("You already applied to this post");

  return prisma.lfgApplication.create({
    data: { postId, applicantId },
  });
}

export async function respondToApplication(params: {
  postId: string;
  applicationId: string;
  authorId: string;
  decision: "ACCEPTED" | "REJECTED";
}) {
  return prisma.$transaction(async (tx) => {
    const post = await tx.lfgPost.findUniqueOrThrow({ where: { id: params.postId } });
    if (post.authorId !== params.authorId) {
      throw new LfgActionError("Only the post author can respond to applications");
    }

    const application = await tx.lfgApplication.findUniqueOrThrow({ where: { id: params.applicationId } });
    if (application.status !== "PENDING") {
      throw new LfgActionError("This application has already been responded to");
    }

    const updated = await tx.lfgApplication.update({
      where: { id: application.id },
      data: { status: params.decision },
    });

    if (params.decision === "ACCEPTED") {
      const acceptedCount = await tx.lfgApplication.count({
        where: { postId: params.postId, status: "ACCEPTED" },
      });

      if (acceptedCount >= post.slotsTotal) {
        await tx.lfgPost.update({ where: { id: params.postId }, data: { status: "FILLED", slotsFilled: acceptedCount } });

        // Auto-form the squad: captain (post author) + everyone accepted.
        const acceptedApplications = await tx.lfgApplication.findMany({
          where: { postId: params.postId, status: "ACCEPTED" },
        });
        const team = await tx.team.create({
          data: { context: "MATCH_SQUAD", captainId: post.authorId },
        });
        await tx.teamMember.create({
          data: { teamId: team.id, userId: post.authorId, isCaptain: true },
        });
        for (const app of acceptedApplications) {
          await tx.teamMember.create({
            data: { teamId: team.id, userId: app.applicantId, isCaptain: false },
          });
        }
      } else {
        await tx.lfgPost.update({ where: { id: params.postId }, data: { slotsFilled: acceptedCount } });
      }
    }

    return updated;
  });
}
