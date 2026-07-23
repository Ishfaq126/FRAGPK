import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { LfgCreateForm } from "@/components/lfg/LfgCreateForm";
import { LfgCard } from "@/components/lfg/LfgCard";
import { EmptyState } from "@/components/shared/EmptyState";

export default async function LfgPage() {
  const user = await requireUser();

  const posts = await prisma.lfgPost.findMany({
    where: { status: { in: ["OPEN", "FILLED"] }, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    include: {
      author: { select: { pubgIgn: true } },
      applications: {
        include: { applicant: { select: { pubgIgn: true, pubgLevel: true, pubgRank: true } } },
      },
    },
  });

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">LFG — Find Teammates</h1>
        <LfgCreateForm />
      </div>

      {posts.length === 0 ? (
        <EmptyState title="No recruitment posts" description="Be the first to post one." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => {
            const isAuthor = post.authorId === user.id;
            const hasApplied = post.applications.some((a) => a.applicantId === user.id);
            return (
              <LfgCard
                key={post.id}
                post={{
                  id: post.id,
                  title: post.title,
                  description: post.description,
                  mode: post.mode,
                  levelRequirementMin: post.levelRequirementMin,
                  rankRequirementMin: post.rankRequirementMin,
                  slotsTotal: post.slotsTotal,
                  slotsFilled: post.slotsFilled,
                  status: post.status,
                  authorName: post.author.pubgIgn,
                }}
                isAuthor={isAuthor}
                hasApplied={hasApplied}
                applications={
                  isAuthor
                    ? post.applications.map((a) => ({
                        id: a.id,
                        status: a.status,
                        applicant: a.applicant,
                      }))
                    : undefined
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
