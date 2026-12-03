-- Hapus total sistem poin klub legacy (+3 menang / -2 kalah).
-- Klasmen kini murni jumlah menang/kalah, Ranking murni akumulasi skor laga.

DROP TABLE IF EXISTS "PointTransaction" CASCADE;

DROP TYPE IF EXISTS "PointTxType";

DROP INDEX IF EXISTS "MemberProfile_currentPoints_idx";

ALTER TABLE "MemberProfile"
  DROP COLUMN IF EXISTS "initialPoints",
  DROP COLUMN IF EXISTS "currentPoints";

ALTER TABLE "ClubSettings"
  DROP COLUMN IF EXISTS "pointsWin",
  DROP COLUMN IF EXISTS "pointsLoss",
  DROP COLUMN IF EXISTS "tieBreak";
