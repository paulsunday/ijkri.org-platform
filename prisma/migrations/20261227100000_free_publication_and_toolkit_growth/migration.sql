-- Free publication option (no APC, article paid to read) and topic
-- toolkit growth: referral rewards and follow-up emails.
CREATE TYPE "PublicationOption" AS ENUM ('OPEN_ACCESS', 'FREE_PUBLICATION');

ALTER TABLE "Submission" ADD COLUMN "publicationOption" "PublicationOption" NOT NULL DEFAULT 'OPEN_ACCESS';

ALTER TABLE "Journal" ADD COLUMN "freePublicationEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Journal" ADD COLUMN "toolkitFollowUpEmailsEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Journal" ADD COLUMN "toolkitReferralsForUnlock" INTEGER NOT NULL DEFAULT 3;

ALTER TABLE "User" ADD COLUMN "toolkitReferredById" TEXT;
ALTER TABLE "User" ADD COLUMN "toolkitEmailsOptOut" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "toolkitFollowUpStage" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "toolkitFollowUpSentAt" TIMESTAMP(3);

CREATE INDEX "User_toolkitReferredById_idx" ON "User"("toolkitReferredById");

ALTER TABLE "User" ADD CONSTRAINT "User_toolkitReferredById_fkey" FOREIGN KEY ("toolkitReferredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
