-- Disqualification fields for MatchRegistration (PUBG ID/level/rank mismatch policy).
ALTER TABLE "MatchRegistration" ADD COLUMN "disqualified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "MatchRegistration" ADD COLUMN "disqualifiedReason" TEXT;
ALTER TABLE "MatchRegistration" ADD COLUMN "disqualifiedAt" TIMESTAMP(3);
ALTER TABLE "MatchRegistration" ADD COLUMN "disqualifiedById" TEXT;
