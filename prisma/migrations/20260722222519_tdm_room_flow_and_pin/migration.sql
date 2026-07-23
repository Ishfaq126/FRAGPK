-- TDM now goes through the same freelancer/admin room cycle as Matches
-- (claim -> credentials -> submit result -> admin review) instead of
-- player self-reporting. Also adds the withdrawal PIN.

-- Rename IN_PROGRESS -> ACCEPTED conceptually by rebuilding the enum with the new value set.
ALTER TYPE "TdmStatus" RENAME TO "TdmStatus_old";
CREATE TYPE "TdmStatus" AS ENUM ('OPEN', 'ACCEPTED', 'CLAIMED', 'ROOM_SET', 'PENDING_REVIEW', 'DISPUTED', 'COMPLETED', 'DELETED');
ALTER TABLE "TdmChallenge" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "TdmChallenge" ALTER COLUMN "status" TYPE "TdmStatus" USING (
  CASE "status"::text
    WHEN 'IN_PROGRESS' THEN 'ACCEPTED'
    ELSE "status"::text
  END
)::"TdmStatus";
ALTER TABLE "TdmChallenge" ALTER COLUMN "status" SET DEFAULT 'OPEN';
DROP TYPE "TdmStatus_old";

ALTER TABLE "TdmChallenge"
  ADD COLUMN "freelancerId" TEXT,
  ADD COLUMN "claimedAt" TIMESTAMP(3),
  ADD COLUMN "roomId" TEXT,
  ADD COLUMN "roomPassword" TEXT,
  ADD COLUMN "roomSetAt" TIMESTAMP(3),
  ADD COLUMN "slaDeadlineAt" TIMESTAMP(3),
  ADD COLUMN "proposedWinnerTeamId" TEXT,
  ADD COLUMN "proofUrl" TEXT,
  ADD COLUMN "submittedAt" TIMESTAMP(3),
  ADD COLUMN "adminApprovalStatus" "ApprovalStatus",
  ADD COLUMN "adminReviewedById" TEXT,
  ADD COLUMN "adminReviewNote" TEXT,
  ADD COLUMN "reviewedAt" TIMESTAMP(3);

ALTER TABLE "TdmChallenge" ADD CONSTRAINT "TdmChallenge_freelancerId_fkey"
  FOREIGN KEY ("freelancerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DROP TABLE IF EXISTS "TdmResultReport";

ALTER TABLE "User" ADD COLUMN "withdrawalPinHash" TEXT;
