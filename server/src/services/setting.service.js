// ============================================================
// Service pengaturan — ClubSettings (identitas, registrasi, jadwal)
// Tier/rank dan sistem poin tidak lagi dipakai.
// ============================================================
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { writeAudit } = require('../utils/audit');

const EDITABLE_KEYS = [
  'clubName',
  'logoUrl',
  'description',
  'contactEmail',
  'contactPhone',
  'whatsappLink',
  'socialLinks',
  'registrationOpen',
  'trainingDays',
  'trainingStart',
  'trainingEnd',
  'trainingLocation',
  'trainingMapUrl',
];

async function getPublic() {
  const [club, members, matches, events] = await Promise.all([
    prisma.clubSettings.findUnique({ where: { id: 1 } }),
    prisma.user.count({ where: { role: 'MEMBER', status: 'ACTIVE' } }),
    prisma.match.count({ where: { status: 'COMPLETED' } }),
    prisma.event.count({ where: { status: 'PUBLISHED' } }),
  ]);
  const { createdAt, updatedAt, ...clubPublic } = club || {};
  return {
    club: clubPublic,
    stats: { members, matches, events },
  };
}

async function updateSettings(input, actor) {
  return prisma.$transaction(
    async (tx) => {
      const before = await tx.clubSettings.findUnique({ where: { id: 1 } });
      if (!before) throw ApiError.notFound('Pengaturan klub tidak ditemukan');

      const patch = {};
      for (const k of EDITABLE_KEYS) {
        if (input[k] !== undefined) patch[k] = input[k];
      }

      const after = await tx.clubSettings.update({ where: { id: 1 }, data: patch });

      await writeAudit(tx, {
        adminId: actor.id,
        action: 'SETTINGS_UPDATE',
        entity: 'ClubSettings',
        entityId: '1',
        before: Object.fromEntries(EDITABLE_KEYS.map((k) => [k, before[k]])),
        after: Object.fromEntries(EDITABLE_KEYS.map((k) => [k, after[k]])),
        note: 'Pengaturan klub diperbarui',
      });

      return after;
    },
    { timeout: 10000 }
  );
}

module.exports = { getPublic, updateSettings };
