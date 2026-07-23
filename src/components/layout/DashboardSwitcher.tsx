import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";

export function DashboardSwitcher({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-xs text-muted-foreground hover:border-gold/50 hover:text-gold"
    >
      <ArrowLeftRight className="size-3.5" />
      {label}
    </Link>
  );
}
