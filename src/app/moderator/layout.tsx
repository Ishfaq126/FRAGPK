import { requirePageRole } from "@/lib/auth/dal";
import { TopNav } from "@/components/layout/TopNav";
import { DashboardSwitcher } from "@/components/layout/DashboardSwitcher";

const LINKS = [
  { href: "/moderator/dashboard", label: "Unclaimed Matches" },
  { href: "/moderator/active", label: "Active Matches" },
  { href: "/moderator/bounty-wallet", label: "Bounty Wallet" },
];

export default async function ModeratorLayout({ children }: { children: React.ReactNode }) {
  await requirePageRole(["FREELANCER", "ADMIN"]);

  return (
    <div className="flex flex-1 flex-col">
      <TopNav
        title="FragPK Moderator"
        links={LINKS}
        extra={<DashboardSwitcher href="/app/dashboard" label="Player view" />}
      />
      <main className="flex-1 p-4">{children}</main>
    </div>
  );
}
