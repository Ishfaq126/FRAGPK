"use client";

import { useQuery } from "@tanstack/react-query";
import { StatBadge } from "@/components/shared/StatBadge";
import { useRealtimeChannel } from "@/hooks/useRealtimeChannel";
import { adminOverviewTopic } from "@/lib/realtime/topics";
import { formatPKR } from "@/lib/money";

type Stats = {
  activeMatches: number;
  totalEscrowed: number;
  openDisputes: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
};

async function fetchStats(): Promise<Stats> {
  const res = await fetch("/api/admin/overview-stats");
  return res.json();
}

export function LiveOverviewStats({ initial }: { initial: Stats }) {
  const { data, refetch } = useQuery({
    queryKey: ["admin-overview-stats"],
    queryFn: fetchStats,
    initialData: initial,
    refetchInterval: 60_000,
  });

  useRealtimeChannel(adminOverviewTopic(), () => refetch());

  const stats = data ?? initial;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      <StatBadge label="Active Matches" value={stats.activeMatches} tone="gold" />
      <StatBadge label="Total Escrowed" value={formatPKR(stats.totalEscrowed)} tone="win" />
      <StatBadge label="Open Disputes" value={stats.openDisputes} tone="loss" />
      <StatBadge label="Pending Deposits" value={stats.pendingDeposits} />
      <StatBadge label="Pending Withdrawals" value={stats.pendingWithdrawals} />
    </div>
  );
}
