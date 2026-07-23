import Link from "next/link";
import { requirePageRole } from "@/lib/auth/dal";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { DashboardSwitcher } from "@/components/layout/DashboardSwitcher";
import { GamingAvatar } from "@/components/shared/GamingAvatar";

export default async function PlayerLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageRole(["PLAYER", "FREELANCER", "ADMIN"]);

  return (
    <div className="flex flex-1 flex-col pb-16">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <span className="text-sm font-semibold uppercase tracking-widest text-pubg-yellow">
          FragPK
        </span>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          {(user.role === "FREELANCER" || user.role === "ADMIN") && (
            <DashboardSwitcher href="/moderator/dashboard" label="Freelancer view" />
          )}
          <Link href="/app/profile" aria-label={`${user.pubgIgn}'s profile`} className="hover:opacity-80">
            <GamingAvatar seed={user.pubgUid} />
          </Link>
          <LogoutButton />
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <MobileTabBar />
    </div>
  );
}
