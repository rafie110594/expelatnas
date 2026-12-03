// ============================================================
// Skema validasi anggota (Zod)
// ============================================================
const { z } = require('zod');

// Data akun bersama (registrasi + edit)
const accountFields = {
  gender: z.enum(['LAKI_LAKI', 'PEREMPUAN']).optional(),
  phone: z.string().trim().max(20).optional(),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
    .optional(),
};

// Versi edit (admin/ member sendiri): boleh dihapus nilainya (null)
const accountFieldsNullable = {
  gender: z.enum(['LAKI_LAKI', 'PEREMPUAN']).nullish(),
  phone: z.string().trim().max(20).nullish(),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
    .nullish(),
};

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

const createMemberSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
  alias: z.string().trim().max(120).nullish(),
  email: z.string().trim().toLowerCase().email('Email tidak valid').max(160),
  password: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter')
    .max(72, 'Kata sandi maksimal 72 karakter'),
  ...accountFields,
});

const updateMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  alias: z.string().trim().max(120).nullish(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  ...accountFieldsNullable,
});

// Member mengedit profil sendiri (tanpa status/nomor anggota)
const myProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  ...accountFieldsNullable,
});

module.exports = {
  listQuerySchema,
  createMemberSchema,
  updateMemberSchema,
  myProfileSchema,
};
