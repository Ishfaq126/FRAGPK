import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { UserSearchInput } from "@/components/admin/UserSearchInput";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;

  const users = await prisma.user.findMany({
    where: q
      ? {
          OR: [
            { phone: { contains: q, mode: "insensitive" } },
            { pubgUid: { contains: q, mode: "insensitive" } },
            { pubgIgn: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">Users</h1>
      <UserSearchInput />

      <AngledCard>
        {users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>IGN</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>PUBG UID</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>KYC</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <Link href={`/admin/users/${u.id}`} className="text-pubg-yellow hover:underline">
                      {u.pubgIgn}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{u.phone}</TableCell>
                  <TableCell className="text-muted-foreground">{u.pubgUid}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{u.role}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        u.kycStatus === "PENDING"
                          ? "border-gold/40 text-gold"
                          : u.kycStatus === "APPROVED"
                            ? "border-win/40 text-win"
                            : ""
                      }
                    >
                      {u.kycStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {u.isBanned ? <Badge variant="outline" className="border-loss/40 text-loss">Banned</Badge> : "Active"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </AngledCard>
    </div>
  );
}
