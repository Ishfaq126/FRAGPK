import Link from "next/link";
import { LogoutButton } from "./LogoutButton";
import { DashboardSwitcher } from "./DashboardSwitcher";

export function Sidebar({
  links,
}: {
  links: { href: string; label: string }[];
}) {
  return (
    <>
      {/* Mobile: horizontal scrollable top bar */}
      <header className="flex items-center gap-3 overflow-x-auto border-b border-white/10 bg-background/95 px-3 py-2 md:hidden">
        <span className="shrink-0 text-sm font-semibold uppercase tracking-widest text-pubg-yellow">
          Admin
        </span>
        <nav className="flex shrink-0 gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="shrink-0 rounded-md px-2.5 py-1.5 text-xs whitespace-nowrap text-muted-foreground hover:bg-white/5 hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <LogoutButton className="ml-auto shrink-0" />
      </header>

      {/* Desktop: fixed vertical sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-white/10 bg-background/60 p-4 md:flex">
        <span className="mb-6 text-sm font-semibold uppercase tracking-widest text-pubg-yellow">
          Admin
        </span>
        <nav className="flex flex-1 flex-col gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-white/5 hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-2">
          <DashboardSwitcher href="/app/dashboard" label="Player view" />
          <DashboardSwitcher href="/moderator/dashboard" label="Freelancer view" />
          <LogoutButton />
        </div>
      </aside>
    </>
  );
}
