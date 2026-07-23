"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Swords,
  Users,
  Wallet,
  MessageSquare,
  Gamepad2,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/app/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/app/matches", label: "Matches", icon: Gamepad2 },
  { href: "/app/challenger", label: "TDM", icon: Swords },
  { href: "/app/lfg", label: "LFG", icon: Users },
  { href: "/app/wallet", label: "Wallet", icon: Wallet },
  { href: "/app/chat", label: "Chat", icon: MessageSquare },
];

export function MobileTabBar() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-background/95 backdrop-blur-md">
      <ul className="flex items-stretch justify-between px-1">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <li key={href} className="relative flex-1">
              <Link
                href={href}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-[11px]",
                  active ? "text-gold" : "text-muted-foreground"
                )}
              >
                <Icon className="size-5" />
                {label}
                {active && (
                  <motion.div
                    layoutId="mobile-tab-indicator"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-gold"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
