-- Restore poin dan ledger tanpa tier/rank D–A

CREATE TYPE "PointTxType" AS ENUM ('INITIAL', 'MATCH_WIN', 'MATCH_LOSS', 'ADJUSTMENT', 'REVERSAL');

ALTER TABLE "MemberProfile"
ADD COLUMN "initialPoints" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "currentPoints" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "ClubSettings"
ADD COLUMN "pointsWin" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN "pointsLoss" INTEGER NOT NULL DEFAULT -2,
ADD COLUMN "tieBreak" VARCHAR(30) NOT NULL DEFAULT 'MORE_WINS';

CREATE TABLE "PointTransaction" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "matchId" TEXT,
    "type" "PointTxType" NOT NULL,
    "pointsBefore" INTEGER NOT NULL,
    "delta" INTEGER NOT NULL,
    "pointsAfter" INTEGER NOT NULL,
    "reason" TEXT,
    "isReversed" BOOLEAN NOT NULL DEFAULT false,
    "reversesId" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PointTransaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PointTransaction_reversesId_key" ON "PointTransaction"("reversesId");
CREATE INDEX "PointTransaction_memberId_createdAt_idx" ON "PointTransaction"("memberId", "createdAt");
CREATE INDEX "PointTransaction_matchId_idx" ON "PointTransaction"("matchId");
CREATE INDEX "MemberProfile_currentPoints_idx" ON "MemberProfile"("currentPoints");

ALTER TABLE "PointTransaction" ADD CONSTRAINT "PointTransaction_memberId_fkey"
FOREIGN KEY ("memberId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PointTransaction" ADD CONSTRAINT "PointTransaction_matchId_fkey"
FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PointTransaction" ADD CONSTRAINT "PointTransaction_reversesId_fkey"
FOREIGN KEY ("reversesId") REFERENCES "PointTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PointTransaction" ADD CONSTRAINT "PointTransaction_createdBy_fkey"
FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
