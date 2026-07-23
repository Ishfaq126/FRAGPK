"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type LfgApplication = {
  id: string;
  status: string;
  applicant: { pubgIgn: string; pubgLevel: number; pubgRank: string };
};

export type LfgPostData = {
  id: string;
  title: string;
  description: string;
  mode: string;
  levelRequirementMin: number | null;
  rankRequirementMin: string | null;
  slotsTotal: number;
  slotsFilled: number;
  status: string;
  authorName: string;
};

export function LfgCard({
  post,
  isAuthor,
  hasApplied,
  applications,
}: {
  post: LfgPostData;
  isAuthor: boolean;
  hasApplied: boolean;
  applications?: LfgApplication[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [showApplications, setShowApplications] = useState(false);

  async function apply() {
    setPending(true);
    const res = await fetch(`/api/lfg/${post.id}/apply`, { method: "POST" });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to apply");
      return;
    }
    toast.success("Applied — waiting on the author");
    router.refresh();
  }

  async function respond(applicationId: string, decision: "ACCEPTED" | "REJECTED") {
    setPending(true);
    const res = await fetch(`/api/lfg/${post.id}/applications/${applicationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to respond");
      return;
    }
    toast.success(`Application ${decision.toLowerCase()}`);
    router.refresh();
  }

  return (
    <AngledCard hoverGlow className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Badge variant="outline">{post.mode}</Badge>
        <Badge variant="outline">
          {post.slotsFilled}/{post.slotsTotal} slots · {post.status}
        </Badge>
      </div>

      <div>
        <h3 className="font-semibold">{post.title}</h3>
        <p className="text-xs text-muted-foreground">by {post.authorName}</p>
      </div>

      <p className="text-sm text-muted-foreground">{post.description}</p>

      {(post.levelRequirementMin || post.rankRequirementMin) && (
        <p className="text-xs text-muted-foreground">
          Requires: {post.levelRequirementMin ? `Level ${post.levelRequirementMin}+` : ""}
          {post.levelRequirementMin && post.rankRequirementMin ? " · " : ""}
          {post.rankRequirementMin ? `${post.rankRequirementMin}+` : ""}
        </p>
      )}

      {isAuthor ? (
        <Button size="sm" variant="outline" onClick={() => setShowApplications((s) => !s)}>
          {showApplications ? "Hide" : "View"} applications ({applications?.length ?? 0})
        </Button>
      ) : post.status === "OPEN" ? (
        <Button size="sm" disabled={pending || hasApplied} onClick={apply} className="bg-gold text-black hover:bg-gold/90">
          {hasApplied ? "Applied" : pending ? "Applying..." : "Apply"}
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground">This post is no longer open.</p>
      )}

      {isAuthor && showApplications && (
        <div className="flex flex-col gap-2 border-t border-white/10 pt-2">
          {applications && applications.length > 0 ? (
            applications.map((app) => (
              <div key={app.id} className="flex items-center justify-between text-sm">
                <span>
                  {app.applicant.pubgIgn}{" "}
                  <span className="text-muted-foreground">
                    (Lvl {app.applicant.pubgLevel} · {app.applicant.pubgRank})
                  </span>
                </span>
                {app.status === "PENDING" ? (
                  <div className="flex gap-1">
                    <Button size="icon-xs" className="bg-win text-black hover:bg-win/90" disabled={pending} onClick={() => respond(app.id, "ACCEPTED")}>
                      ✓
                    </Button>
                    <Button size="icon-xs" variant="destructive" disabled={pending} onClick={() => respond(app.id, "REJECTED")}>
                      ✕
                    </Button>
                  </div>
                ) : (
                  <Badge variant="outline">{app.status}</Badge>
                )}
              </div>
            ))
          ) : (
            <p className="text-xs text-muted-foreground">No applications yet.</p>
          )}
        </div>
      )}
    </AngledCard>
  );
}
