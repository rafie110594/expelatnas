// ============================================================
// Service leaderboard — dua kategori:
//   1. Ranking skor — akumulasi skor tim tiap laga (podium ranking)
//   2. Menang terbanyak — dasar klasmen (win rate → jumlah main)
// Posisi dihitung global sebelum filter/paginasi.
// ============================================================
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { buildRecord, compareScore, winRateOf } = require('../utils/matchRecord');

function compareWins(a, b) {
  if (b.wins !== a.wins) return b.wins - a.wins;
  const rateDiff =
    winRateOf(b.wins, b.matchesPlayed) - winRateOf(a.wins, a.matchesPlayed);
  if (rateDiff !== 0) return rateDiff;
  if (b.matchesPlayed !== a.matchesPlayed) return b.matchesPlayed - a.matchesPlayed;
  return String(a.memberNumber).localeCompare(String(b.memberNumber));
}

async function buildStandings() {
  const [users, parts] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'MEMBER', status: 'ACTIVE' },
      select: {
        id: true,
        fullName: true,
        alias: true,
        gender: true,
        profile: {
          select: {
            memberNumber: true,
            photoUrl: true,
            dateJoined: true,
          },
        },
      },
    }),
    prisma.matchParticipant.findMany({
      where: { match: { status: 'COMPLETED' } },
      select: {
        memberId: true,
        team: true,
        match: {
          select: {
            id: true,
            title: true,
            teamAScore: true,
            teamBScore: true,
            scheduledAt: true,
            completedAt: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  const byMember = new Map();
  for (const p of parts) {
    if (!byMember.has(p.memberId)) byMember.set(p.memberId, []);
    byMember.get(p.memberId).push(p);
  }

  const items = users
    .filter((u) => u.profile)
    .map((u) => ({
      id: u.id,
      memberNumber: u.profile.memberNumber,
      fullName: u.fullName,
      alias: u.alias || null,
      gender: u.gender,
      photoUrl: u.profile.photoUrl,
      dateJoined: u.profile.dateJoined,
      ...buildRecord(byMember.get(u.id) || []),
    }));

  const winItems = [...items].sort(compareWins);
  winItems.forEach((it, i) => {
    it.winPosition = i + 1;
  });

  const scoreItems = [...items].sort(compareScore);
  scoreItems.forEach((it, i) => {
    it.scorePosition = i + 1;
  });

  return { winItems, scoreItems };
}

async function list(query) {
  const { page, limit, search, sort = 'score' } = query;
  const { winItems, scoreItems } = await buildStandings();
  let items = sort === 'wins' ? winItems : scoreItems;

  if (search) {
    const s = search.toLowerCase();
    items = items.filter(
      (i) =>
        i.fullName.toLowerCase().includes(s) ||
        (i.alias || '').toLowerCase().includes(s) ||
        i.memberNumber.toLowerCase().includes(s)
    );
  }

  const total = items.length;
  const start = (page - 1) * limit;
  const pageItems = items.slice(start, start + limit).map(({ id, dateJoined, ...safe }) => ({
    ...safe,
    position: sort === 'wins' ? safe.winPosition : safe.scorePosition,
  }));

  return {
    items: pageItems,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    sort,
  };
}

async function myPosition(userId) {
  const { winItems, scoreItems } = await buildStandings();
  const winIdx = winItems.findIndex((i) => i.id === userId);
  const scoreIdx = scoreItems.findIndex((i) => i.id === userId);
  if (scoreIdx === -1) {
    throw ApiError.notFound('Anda tidak terdaftar di leaderboard');
  }

  return {
    score: {
      position: scoreIdx + 1,
      totalParticipants: scoreItems.length,
      member: scoreItems[scoreIdx],
    },
    wins: {
      position: winIdx + 1,
      totalParticipants: winItems.length,
      member: winItems[winIdx],
    },
  };
}

module.exports = { list, myPosition, buildStandings };
