import { requirePageRole } from "@/lib/auth/dal";
import { Sidebar } from "@/components/layout/Sidebar";

const LINKS = [
  { href: "/admin/overview", label: "Overview" },
  { href: "/admin/matches", label: "Matches" },
  { href: "/admin/moderator-reviews", label: "Moderator Reviews" },
  { href: "/admin/wallets", label: "Wallets" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/tdm-disputes", label: "TDM Disputes" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePageRole(["ADMIN"]);

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <Sidebar links={LINKS} />
      <main className="flex-1 overflow-x-auto p-4 md:p-6">{children}</main>
    </div>
  );
}
