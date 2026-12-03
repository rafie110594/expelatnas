-- DropForeignKey
ALTER TABLE "MemberProfile" DROP CONSTRAINT "MemberProfile_rankId_fkey";

-- DropForeignKey
ALTER TABLE "PointTransaction" DROP CONSTRAINT "PointTransaction_createdBy_fkey";

-- DropForeignKey
ALTER TABLE "PointTransaction" DROP CONSTRAINT "PointTransaction_matchId_fkey";

-- DropForeignKey
ALTER TABLE "PointTransaction" DROP CONSTRAINT "PointTransaction_memberId_fkey";

-- DropForeignKey
ALTER TABLE "PointTransaction" DROP CONSTRAINT "PointTransaction_reversesId_fkey";

-- DropIndex
DROP INDEX "MemberProfile_currentPoints_idx";

-- DropIndex
DROP INDEX "MemberProfile_rankId_idx";

-- AlterTable
ALTER TABLE "ClubSettings" DROP COLUMN "pointsLoss",
DROP COLUMN "pointsWin",
DROP COLUMN "tieBreak";

-- AlterTable
ALTER TABLE "MemberProfile" DROP COLUMN "currentPoints",
DROP COLUMN "initialPoints",
DROP COLUMN "rankId";

-- DropTable
DROP TABLE "PointTransaction";

-- DropTable
DROP TABLE "RankSetting";

-- DropEnum
DROP TYPE "PointTxType";
