import { prisma } from "@/lib/prisma";
import { MatchCard } from "@/components/matches/MatchCard";
import { EmptyState } from "@/components/shared/EmptyState";

export default async function MatchesPage() {
  const matches = await prisma.match.findMany({
    where: { status: { notIn: ["COMPLETED", "CANCELLED"] } },
    orderBy: { startTime: "asc" },
  });

  return (
    <div className="p-4">
      <h1 className="mb-4 text-xl font-bold">Custom Rooms</h1>
      {matches.length === 0 ? (
        <EmptyState title="No matches scheduled" description="Check back soon for upcoming Custom Rooms." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </div>
  );
}
