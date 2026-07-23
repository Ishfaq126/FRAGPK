import Link from "next/link";
import { LogoutButton } from "./LogoutButton";

export function TopNav({
  title,
  links,
  extra,
}: {
  title: string;
  links: { href: string; label: string }[];
  extra?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-background/95 px-4 py-3 backdrop-blur-md">
      <div className="flex items-center gap-6">
        <span className="text-sm font-semibold uppercase tracking-widest text-pubg-yellow">
          {title}
        </span>
        <nav className="hidden gap-4 sm:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-3">
        {extra}
        <LogoutButton />
      </div>
    </header>
  );
}
