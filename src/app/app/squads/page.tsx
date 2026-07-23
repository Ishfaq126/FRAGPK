import { requireUser } from "@/lib/auth/dal";
import { getMyTeams } from "@/lib/teams";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { CreateSquadButton } from "@/components/squads/CreateSquadButton";
import { SquadCard } from "@/components/squads/SquadCard";

export default async function SquadsPage() {
  const user = await requireUser();
  const teams = await getMyTeams(user.id);

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">My Squads</h1>
        <CreateSquadButton />
      </div>

      {teams.length === 0 ? (
        <EmptyState
          title="No squads yet"
          description="Create a squad to split match entry fees and rewards with your teammates, or fill an LFG post to auto-form one."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {teams.map((team) => (
            <AngledCard key={team.id}>
              <SquadCard
                teamId={team.id}
                members={team.members.map((m) => ({
                  userId: m.userId,
                  pubgIgn: m.user.pubgIgn,
                  pubgUid: m.user.pubgUid,
                  isCaptain: m.isCaptain,
                  feeShare: m.feeShare,
                }))}
              />
            </AngledCard>
          ))}
        </div>
      )}
    </div>
  );
}
