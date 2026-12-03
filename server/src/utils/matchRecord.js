function winnerSideOf({ teamAScore, teamBScore }) {
  if (teamAScore == null || teamBScore == null) return null;
  if (teamAScore === teamBScore) return null;
  return teamAScore > teamBScore ? 'A' : 'B';
}

function winRateOf(wins, matchesPlayed) {
  return matchesPlayed ? wins / matchesPlayed : 0;
}

function playedAtOf(match) {
  return match.completedAt || match.scheduledAt || match.createdAt;
}

/** Skor tim anggota pada satu laga (0 bila belum diisi) */
function scoreOf(match, team) {
  if (!match) return 0;
  const score = team === 'A' ? match.teamAScore : match.teamBScore;
  return score == null ? 0 : Number(score);
}

function buildRecord(parts) {
  let wins = 0;
  let losses = 0;
  let totalScore = 0;
  const form = [];

  for (const p of parts) {
    const winner = winnerSideOf(p.match);
    const isWin = winner ? p.team === winner : null;
    const myScore = scoreOf(p.match, p.team);
    totalScore += myScore;
    if (isWin === true) wins++;
    if (isWin === false) losses++;
    form.push({
      matchId: p.match.id,
      title: p.match.title,
      win: isWin,
      score: myScore,
      playedAt: playedAtOf(p.match),
    });
  }

  form.sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));

  let streakType = null;
  let streakCount = 0;
  for (const f of form) {
    if (f.win === null) break;
    const type = f.win ? 'win' : 'lose';
    if (streakType === null) {
      streakType = type;
      streakCount = 1;
    } else if (type === streakType) {
      streakCount++;
    } else {
      break;
    }
  }

  const matchesPlayed = parts.length;

  return {
    matchesPlayed,
    wins,
    losses,
    winRate: Math.round(winRateOf(wins, matchesPlayed) * 1000) / 10,
    totalScore,
    recentForm: form.slice(0, 10).map((f) => (f.win === null ? 'D' : f.win ? 'W' : 'L')),
    currentStreak: streakType ? { type: streakType, count: streakCount } : null,
  };
}

function compareStandings(a, b) {
  if (b.wins !== a.wins) return b.wins - a.wins;

  const rateDiff =
    winRateOf(b.wins, b.matchesPlayed) - winRateOf(a.wins, a.matchesPlayed);
  if (rateDiff !== 0) return rateDiff;

  if (b.matchesPlayed !== a.matchesPlayed) {
    return b.matchesPlayed - a.matchesPlayed;
  }

  return String(a.memberNumber).localeCompare(String(b.memberNumber));
}

/** Ranking skor: akumulasi skor tim tertinggi, lalu kemenangan, lalu nomor anggota */
function compareScore(a, b) {
  if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
  if (b.wins !== a.wins) return b.wins - a.wins;
  return String(a.memberNumber).localeCompare(String(b.memberNumber));
}

module.exports = {
  winnerSideOf,
  winRateOf,
  buildRecord,
  compareStandings,
  compareScore,
};
