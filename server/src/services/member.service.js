// ============================================================
// Service anggota — data member, statistik
// ============================================================
const bcrypt = require('bcrypt');

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { writeAudit } = require('../utils/audit');
const { generateMemberNumber } = require('../utils/memberNumber');
const { saveImage, removeImage } = require('../lib/storage');
const { winnerSideOf } = require('../utils/matchRecord');

/** Bentuk aman untuk daftar/detail member (tanpa hash, tanpa internal) */
function toMemberItem(profile) {
  const u = profile.user;
  return {
    id: u.id,
    memberNumber: profile.memberNumber,
    fullName: u.fullName,
    alias: u.alias || null,
    email: u.email,
    role: u.role,
    status: u.status,
    photoUrl: profile.photoUrl,
    phone: profile.phone,
    dateJoined: profile.dateJoined,
    birthDate: u.birthDate,
    gender: u.gender,
    createdAt: u.createdAt,
  };
}

/** Statistik pertandingan seorang anggota */
async function computeStats(userId) {
  const parts = await prisma.matchParticipant.findMany({
    where: { memberId: userId, match: { status: 'COMPLETED' } },
    include: {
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
  });

  let wins = 0;
  let losses = 0;
  let totalScore = 0;
  const form = [];
  for (const p of parts) {
    const m = p.match;
    const myScore = p.team === 'A' ? m.teamAScore : m.teamBScore;
    totalScore += myScore == null ? 0 : myScore;
    const winner = winnerSideOf(m);
    if (!winner) continue; // skor belum ada / tidak valid
    const isWin = p.team === winner;
    if (isWin) wins++;
    else losses++;
    form.push({
      matchId: m.id,
      title: m.title,
      win: isWin,
      score: myScore == null ? 0 : myScore,
      playedAt: m.completedAt || m.scheduledAt || m.createdAt,
    });
  }
  form.sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));

  const total = wins + losses;

  // Streak terkini (dari pertandingan terbaru)
  let streakType = null;
  let streakCount = 0;
  for (const f of form) {
    const t = f.win ? 'win' : 'lose';
    if (streakType === null) {
      streakType = t;
      streakCount = 1;
    } else if (t === streakType) {
      streakCount++;
    } else {
      break;
    }
  }

  return {
    totalMatches: total,
    matchesPlayed: total,
    wins,
    losses,
    totalScore,
    winRate: total ? Math.round((wins / total) * 1000) / 10 : 0,
    recentForm: form.slice(0, 10).map((f) => (f.win ? 'W' : 'L')),
    currentStreak: streakType ? { type: streakType, count: streakCount } : null,
  };
}

// ---------- Daftar anggota (admin) ----------

async function list(query) {
  const { page, limit, search, status } = query;

  const or = search
    ? [
        { fullName: { contains: search, mode: 'insensitive' } },
        { alias: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { profile: { is: { memberNumber: { contains: search, mode: 'insensitive' } } } },
      ]
    : undefined;

  const rows = await prisma.user.findMany({
    where: {
      role: 'MEMBER',
      ...(status ? { status } : {}),
      ...(or ? { OR: or } : {}),
    },
    include: { profile: true },
    orderBy: { createdAt: 'asc' },
  });

  const items = rows
    .filter((u) => u.profile)
    .map((u) => {
      const p = u.profile;
      p.user = u;
      return toMemberItem(p);
    })
    .sort((a, b) => a.memberNumber.localeCompare(b.memberNumber));

  const total = items.length;
  const start = (page - 1) * limit;
  const pageItems = items.slice(start, start + limit);

  return {
    items: pageItems,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

// ---------- Detail anggota (admin) ----------

async function detail(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user || user.role !== 'MEMBER') throw ApiError.notFound('Anggota tidak ditemukan');
  if (!user.profile) throw ApiError.notFound('Profil anggota tidak ditemukan');

  const stats = await computeStats(userId);

  return {
    member: toMemberItem({ ...user.profile, user }),
    stats,
  };
}

// ---------- Buat anggota (admin) ----------

function profileDataFrom(input) {
  return {
    phone: input.phone ?? null,
  };
}

async function create(input, actor) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw ApiError.conflict('Email sudah terdaftar');

  const passwordHash = await bcrypt.hash(input.password, 10);

  const created = await prisma.$transaction(
    async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: input.fullName,
          alias: input.alias || null,
          email: input.email,
          passwordHash,
          role: 'MEMBER',
          status: 'ACTIVE',
          gender: input.gender ?? null,
          birthDate: input.birthDate ? new Date(input.birthDate) : null,
        },
      });
      const memberNumber = await generateMemberNumber(tx);
      const profile = await tx.memberProfile.create({
        data: {
          userId: user.id,
          memberNumber,
          ...profileDataFrom(input),
        },
      });

      await writeAudit(tx, {
        adminId: actor.id,
        action: 'MEMBER_CREATE',
        entity: 'User',
        entityId: user.id,
        after: {
          fullName: user.fullName,
          email: user.email,
          memberNumber,
        },
        note: 'Anggota dibuat oleh admin',
      });

      return { user, profile };
    },
    { timeout: 10000 }
  );

  const full = await prisma.user.findUnique({
    where: { id: created.user.id },
    include: { profile: true },
  });
  return toMemberItem({ ...full.profile, user: full });
}

// ---------- Update anggota (admin) ----------

async function update(userId, input, actor) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user || user.role !== 'MEMBER') throw ApiError.notFound('Anggota tidak ditemukan');
  if (!user.profile) throw ApiError.notFound('Profil anggota tidak ditemukan');

  const userPatch = {};
  if (input.fullName !== undefined) userPatch.fullName = input.fullName;
  if (input.alias !== undefined) userPatch.alias = input.alias || null;
  if (input.status !== undefined) userPatch.status = input.status;
  if (input.gender !== undefined) userPatch.gender = input.gender;
  if (input.birthDate !== undefined) {
    userPatch.birthDate = input.birthDate ? new Date(input.birthDate) : null;
  }

  const profilePatch = {};
  if (input.phone !== undefined) profilePatch.phone = input.phone;

  const before = {
    fullName: user.fullName,
    alias: user.alias,
    status: user.status,
    gender: user.gender,
    phone: user.profile.phone,
    birthDate: user.birthDate,
  };

  await prisma.$transaction(
    async (tx) => {
      if (Object.keys(userPatch).length) {
        await tx.user.update({ where: { id: userId }, data: userPatch });
      }
      if (Object.keys(profilePatch).length) {
        await tx.memberProfile.update({ where: { userId }, data: profilePatch });
      }
      await writeAudit(tx, {
        adminId: actor.id,
        action: 'MEMBER_UPDATE',
        entity: 'User',
        entityId: userId,
        before,
        after: { ...before, ...userPatch, ...profilePatch },
        note: 'Data anggota diperbarui oleh admin',
      });
    },
    { timeout: 10000 }
  );

  const full = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  return toMemberItem({ ...full.profile, user: full });
}

// ---------- Profil sendiri ----------

async function getMyStats(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user || !user.profile) throw ApiError.notFound('Profil anggota tidak ditemukan');

  const stats = await computeStats(userId);

  return {
    id: user.id,
    fullName: user.fullName,
    alias: user.alias || null,
    memberNumber: user.profile.memberNumber,
    photoUrl: user.profile.photoUrl,
    gender: user.gender,
    ...stats,
  };
}

async function updateMyProfile(userId, input) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user || !user.profile) throw ApiError.notFound('Profil anggota tidak ditemukan');

  const userPatch = {};
  if (input.fullName !== undefined) userPatch.fullName = input.fullName;
  if (input.gender !== undefined) userPatch.gender = input.gender;
  if (input.birthDate !== undefined) {
    userPatch.birthDate = input.birthDate ? new Date(input.birthDate) : null;
  }

  const profilePatch = {};
  if (input.phone !== undefined) profilePatch.phone = input.phone;

  await prisma.$transaction(
    async (tx) => {
      if (Object.keys(userPatch).length) {
        await tx.user.update({ where: { id: userId }, data: userPatch });
      }
      if (Object.keys(profilePatch).length) {
        await tx.memberProfile.update({ where: { userId }, data: profilePatch });
      }
      await writeAudit(tx, {
        adminId: userId, // pencatat = pemilik profil
        action: 'PROFILE_SELF_UPDATE',
        entity: 'User',
        entityId: userId,
        after: { ...userPatch, ...profilePatch },
        note: 'Profil diperbarui oleh pemilik akun',
      });
    },
    { timeout: 10000 }
  );

  const full = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  return toMemberItem({ ...full.profile, user: full });
}

/** Ganti foto profil sendiri (upload gambar) — file lama dibersihkan */
async function changeMyPhoto(userId, file) {
  if (!file) throw ApiError.badRequest('Foto wajib di-upload');
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user || !user.profile) throw ApiError.notFound('Profil anggota tidak ditemukan');

  const saved = await saveImage(file.buffer, file.mimetype);
  const oldUrl = user.profile.photoUrl;

  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.memberProfile.update({
          where: { userId },
          data: { photoUrl: saved.url },
        });
        await writeAudit(tx, {
          adminId: userId, // pencatat = pemilik profil
          action: 'PROFILE_SELF_UPDATE',
          entity: 'MemberProfile',
          entityId: user.profile.id,
          before: { photoUrl: oldUrl },
          after: { photoUrl: saved.url },
          note: 'Foto profil diperbarui oleh pemilik akun',
        });
      },
      { timeout: 10000 }
    );
  } catch (err) {
    await removeImage(saved.publicId); // bersihkan file baru bila gagal
    throw err;
  }

  // File lama dihapus setelah transaksi sukses
  if (oldUrl && oldUrl.includes('/uploads/')) {
    await removeImage(oldUrl.split('/uploads/')[1]);
  }
  return { photoUrl: saved.url };
}

module.exports = {
  list,
  detail,
  create,
  update,
  getMyStats,
  updateMyProfile,
  changeMyPhoto,
  computeStats,
  toMemberItem,
};
