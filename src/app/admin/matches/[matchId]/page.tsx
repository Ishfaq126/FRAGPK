import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
import { CredentialsSetForm } from "@/components/matches/CredentialsSetForm";
import { formatPKR } from "@/lib/money";
import { formatDateTime } from "@/lib/datetime";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminMatchDetailPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      freelancer: { select: { pubgIgn: true, phone: true } },
      registrations: { include: { player: { select: { pubgIgn: true, phone: true } } } },
    },
  });
  if (!match) notFound();

  return (
    <div className="flex flex-col gap-4">
      <AngledCard className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Badge variant="outline">{match.mode}</Badge>
          <Badge variant="outline">{match.status.replace("_", " ")}</Badge>
        </div>
        <h1 className="text-xl font-bold">{match.title}</h1>
        <p className="text-sm text-muted-foreground">
          Start {formatDateTime(match.startTime)} · Entry {formatPKR(match.entryFeePerPlayer)} ·
          Prize {formatPKR(match.prizePool)} · Bounty {formatPKR(match.moderatorBounty)}
        </p>
        <p className="text-sm text-muted-foreground">
          Freelancer: {match.freelancer ? `${match.freelancer.pubgIgn} (${match.freelancer.phone})` : "Unclaimed"}
        </p>
      </AngledCard>

      <AngledCard>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Override Room Credentials
        </h2>
        <CredentialsSetForm
          matchId={match.id}
          existingRoomId={match.roomId}
          existingRoomPassword={match.roomPassword}
        />
      </AngledCard>

      <AngledCard>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Registrations ({match.registrations.length})
        </h2>
        {match.registrations.length === 0 ? (
          <p className="text-sm text-muted-foreground">No players registered yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Checked in</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {match.registrations.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.player.pubgIgn}</TableCell>
                  <TableCell className="text-muted-foreground">{r.player.phone}</TableCell>
                  <TableCell>{formatPKR(r.amountPaid)}</TableCell>
                  <TableCell>{r.checkInStatus ? "Yes" : "No"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </AngledCard>
    </div>
  );
}
