-- Remove KYC feature: drop CNIC/KYC columns and the KycStatus enum from User.
ALTER TABLE "User" DROP COLUMN "kycStatus";
ALTER TABLE "User" DROP COLUMN "cnicNumber";
ALTER TABLE "User" DROP COLUMN "cnicFrontUrl";
ALTER TABLE "User" DROP COLUMN "cnicBackUrl";

DROP TYPE "KycStatus";
