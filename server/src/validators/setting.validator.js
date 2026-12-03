// ============================================================
// Skema validasi pengaturan klub (Zod)
// ============================================================
const { z } = require('zod');

const updateSettingsSchema = z
  .object({
    clubName: z.string().trim().min(1).max(80).optional(),
    logoUrl: z.string().trim().max(500).nullish(),
    description: z.string().trim().max(2000).nullish(),
    contactEmail: z.string().trim().toLowerCase().email().max(160).nullish(),
    contactPhone: z.string().trim().max(20).nullish(),
    whatsappLink: z.string().trim().max(300).nullish(),
    socialLinks: z.record(z.string().max(40), z.string().max(500)).nullish(),
    registrationOpen: z.boolean().optional(),
    // Jadwal latihan rutin
    trainingDays: z.string().trim().max(80).optional(),
    trainingStart: z.string().trim().regex(/^\d{2}:\d{2}$/, 'Format jam HH:MM').optional(),
    trainingEnd: z.string().trim().regex(/^\d{2}:\d{2}$/, 'Format jam HH:MM').optional(),
    trainingLocation: z.string().trim().min(1).max(160).optional(),
    trainingMapUrl: z.string().trim().max(500).nullish(),
  })
  .refine((obj) => Object.values(obj).some((v) => v !== undefined), {
    message: 'Tidak ada perubahan yang dikirim',
  });

module.exports = { updateSettingsSchema };
