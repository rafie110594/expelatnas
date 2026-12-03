// ============================================================
// Unit test rekor pertandingan — dasar klasemen & statistik
// ============================================================
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  winnerSideOf,
  winRateOf,
  buildRecord,
  compareStandings,
  compareScore,
} = require('../../src/utils/matchRecord');

function part(id, team, teamAScore, teamBScore, playedAt) {
  return {
    team,
    match: {
      id,
      title: `Laga ${id}`,
      teamAScore,
      teamBScore,
      completedAt: playedAt,
    },
  };
}

// ---------- winnerSideOf ----------

test('winnerSideOf: sisi dengan skor lebih tinggi menang', () => {
  assert.equal(winnerSideOf({ teamAScore: 21, teamBScore: 15 }), 'A');
  assert.equal(winnerSideOf({ teamAScore: 15, teamBScore: 21 }), 'B');
});

test('winnerSideOf: seri atau skor belum lengkap tidak punya pemenang', () => {
  assert.equal(winnerSideOf({ teamAScore: 21, teamBScore: 21 }), null);
  assert.equal(winnerSideOf({ teamAScore: null, teamBScore: 21 }), null);
  assert.equal(winnerSideOf({ teamAScore: 21, teamBScore: undefined }), null);
});

// ---------- winRateOf ----------

test('winRateOf: tanpa pertandingan bernilai 0', () => {
  assert.equal(winRateOf(0, 0), 0);
  assert.equal(winRateOf(3, 4), 0.75);
});

// ---------- buildRecord ----------

test('buildRecord: menghitung main, menang, kalah, dan win rate', () => {
  const record = buildRecord([
    part('m1', 'A', 21, 15, '2026-11-01T10:00:00.000Z'),
    part('m2', 'B', 21, 15, '2026-11-02T10:00:00.000Z'),
    part('m3', 'A', 21, 21, '2026-11-03T10:00:00.000Z'),
  ]);

  assert.equal(record.matchesPlayed, 3);
  assert.equal(record.wins, 1);
  assert.equal(record.losses, 1);
  assert.equal(record.winRate, 33.3);
  assert.equal(record.totalScore, 57); // 21 (menang) + 15 (kalah) + 21 (seri)
  assert.deepEqual(record.recentForm, ['D', 'L', 'W']);
});

test('buildRecord: totalScore menjumlahkan skor tim setiap laga (menang & kalah)', () => {
  const record = buildRecord([
    part('m1', 'A', 21, 15, '2026-11-13T10:00:00.000Z'),
    part('m2', 'A', 17, 21, '2026-11-13T12:00:00.000Z'),
    part('m3', 'A', 10, 21, '2026-11-13T14:00:00.000Z'),
  ]);

  assert.equal(record.totalScore, 48); // 21 + 17 + 10
  assert.equal(record.wins, 1);
  assert.equal(record.losses, 2);
});

test('buildRecord: streak terbaru berhenti saat hasil berbeda atau seri', () => {
  const streak = buildRecord([
    part('m1', 'A', 10, 21, '2026-11-01T10:00:00.000Z'),
    part('m2', 'A', 21, 10, '2026-11-02T10:00:00.000Z'),
    part('m3', 'A', 21, 12, '2026-11-03T10:00:00.000Z'),
    part('m4', 'A', 21, 13, '2026-11-04T10:00:00.000Z'),
  ]);
  assert.deepEqual(streak.currentStreak, { type: 'win', count: 3 });

  const draw = buildRecord([
    part('m1', 'A', 21, 13, '2026-11-01T10:00:00.000Z'),
    part('m2', 'A', 21, 21, '2026-11-02T10:00:00.000Z'),
  ]);
  assert.equal(draw.currentStreak, null);
});

test('buildRecord: form kosong tetap menghasilkan rekor nol', () => {
  assert.deepEqual(buildRecord([]), {
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    winRate: 0,
    totalScore: 0,
    recentForm: [],
    currentStreak: null,
  });
});

// ---------- compareStandings ----------

test('compareStandings: menang lebih banyak selalu di atas', () => {
  const a = { wins: 5, matchesPlayed: 20, memberNumber: 'PB-0002' };
  const b = { wins: 4, matchesPlayed: 5, memberNumber: 'PB-0001' };
  assert.ok(compareStandings(a, b) < 0);
});

test('compareStandings: win rate lalu jumlah main lalu nomor member', () => {
  const rate = { wins: 5, matchesPlayed: 10, memberNumber: 'PB-0002' };
  const lowerRate = { wins: 5, matchesPlayed: 20, memberNumber: 'PB-0001' };
  assert.ok(compareStandings(rate, lowerRate) < 0);

  const morePlayed = { wins: 0, matchesPlayed: 10, memberNumber: 'PB-0002' };
  const lessPlayed = { wins: 0, matchesPlayed: 5, memberNumber: 'PB-0001' };
  assert.ok(compareStandings(morePlayed, lessPlayed) < 0);

  const sameA = { wins: 5, matchesPlayed: 10, memberNumber: 'PB-0001' };
  const sameB = { wins: 5, matchesPlayed: 10, memberNumber: 'PB-0002' };
  assert.ok(compareStandings(sameA, sameB) < 0);
});

// ---------- compareScore ----------

test('compareScore: total skor tertinggi di atas, lalu menang, lalu nomor member', () => {
  const high = { totalScore: 80, wins: 1, memberNumber: 'PB-0002' };
  const low = { totalScore: 60, wins: 3, memberNumber: 'PB-0001' };
  assert.ok(compareScore(high, low) < 0);

  const moreWins = { totalScore: 60, wins: 3, memberNumber: 'PB-0002' };
  const fewerWins = { totalScore: 60, wins: 1, memberNumber: 'PB-0001' };
  assert.ok(compareScore(moreWins, fewerWins) < 0);

  const sameA = { totalScore: 60, wins: 3, memberNumber: 'PB-0001' };
  const sameB = { totalScore: 60, wins: 3, memberNumber: 'PB-0002' };
  assert.ok(compareScore(sameA, sameB) < 0);
});
