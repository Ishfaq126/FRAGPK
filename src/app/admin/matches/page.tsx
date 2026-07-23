import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPKR } from "@/lib/money";
import { formatDateTime } from "@/lib/datetime";

export default async function AdminMatchesPage() {
  const matches = await prisma.match.findMany({ orderBy: { startTime: "desc" } });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Matches</h1>
        <Button render={<Link href="/admin/matches/new">Create match</Link>} nativeButton={false} />
      </div>

      {matches.length === 0 ? (
        <EmptyState title="No matches yet" description="Create the first Custom Room match." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((match) => (
            <AngledCard key={match.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Badge variant="outline">{match.mode}</Badge>
                <Badge variant="outline">{match.status.replace("_", " ")}</Badge>
              </div>
              <h3 className="font-semibold">{match.title}</h3>
              <p className="text-xs text-muted-foreground">{formatDateTime(match.startTime)}</p>
              <p className="text-sm text-muted-foreground">
                Prize <span className="text-win">{formatPKR(match.prizePool)}</span>
              </p>
              <Button
                size="sm"
                variant="outline"
                render={<Link href={`/admin/matches/${match.id}`}>Manage</Link>}
                nativeButton={false}
              />
            </AngledCard>
          ))}
        </div>
      )}
    </div>
  );
}
