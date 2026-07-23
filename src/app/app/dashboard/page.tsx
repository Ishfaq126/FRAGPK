import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { AngledCard } from "@/components/shared/AngledCard";
import { Users } from "lucide-react";

export default async function DashboardPage() {
  const user = await requireUser();

  return (
    <div className="flex flex-col gap-4 p-4">
      <AngledCard>
        <h1 className="text-xl font-bold">Welcome, {user.pubgIgn}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Level {user.pubgLevel} · {user.pubgRank}
        </p>
      </AngledCard>

      <Link href="/app/squads">
        <AngledCard className="flex items-center gap-3">
          <Users className="size-5 text-gold" />
          <div>
            <p className="text-sm font-semibold">My Squads</p>
            <p className="text-xs text-muted-foreground">
              Form a squad to split entry fees and rewards for DUO/SQUAD matches
            </p>
          </div>
        </AngledCard>
      </Link>
    </div>
  );
}
