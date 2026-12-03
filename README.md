# PB EX PELATNAS — Website Klub Bulutangkis

Backend REST API (Node.js + Express + PostgreSQL + Prisma) dan frontend statis
(HTML + Tailwind + JavaScript murni) untuk klub **PB EX PELATNAS**.

Fitur utama:

- **Autentikasi JWT** — access token (15 menit) di memori + refresh token
  HttpOnly cookie (7 hari) dengan rotasi & pencabutan; bcrypt untuk sandi.
- **RBAC ketat** — `ADMIN` (kelola member, pertandingan, galeri, agenda, produk
  toko, pengaturan klub, log audit) vs `MEMBER` (profil sendiri, riwayat,
  statistik).
- **Rekor pertandingan** — menang/kalah dihitung langsung dari skor match
  `COMPLETED` untuk klasemen menang; seri/skor kosong tidak menambah menang.
- **Klasmen & Ranking** — **Klasmen** (`leaderboard.html`) memakai kemenangan
  terbanyak (tie-break win rate, jumlah main); **Ranking** (`ranking.html`)
  memakai akumulasi skor tim setiap laga, contoh main 21 lalu 17 = 38.
  Skor yang kalah tetap dihitung; tier/rank D–A sudah dihapus.
- **Statistik anggota** — total skor ranking, jumlah main, menang, kalah,
  win rate, 10 laga terakhir, streak berjalan, dan riwayat main yang
  dikelompokkan per tanggal.
- **Profil anggota** — alias/nama panggilan (diatur admin), gender, foto profil,
  dan data olahraga; alias dipakai di klasemen, riwayat, dan pilihan pemain.
- **Klasmen & ranking publik** — filter `sort=score|wins` (default `score`);
  posisi global sebelum paginasi, pencarian tanpa filter tier, field aman
  publik, member `INACTIVE` dikeluarkan.
- **Galeri & Agenda** — CRUD dengan upload gambar (multipart, maks. 3MB,
  jpeg/png/webp/gif), kategori galeri `MABAR`/`SPARING`/`UMUM`, status
  draf/terbit, agenda mendatang & selesai.
- **Toko (Shop)** — katalog merchandise dengan cover + maks. 5 foto tambahan
  dan varian harga bebas (mis. S/M/L atau 1 tube/1 slop), status draf/terbit,
  pencarian nama; pemesanan diarahkan ke WhatsApp admin. Nomor admin diatur di
  `js/config.js` (`WHATSAPP_NUMBER`), tanpa stok/cart/pembayaran otomatis.
- **Jadwal latihan** — hari, jam mulai/selesai, lokasi, dan tautan peta
  (default Jumat/Sabtu/Minggu 19:00–22:00 di GOR Tameklan), dapat diubah admin.
- **Keamanan** — Helmet, CORS terbatas, rate limiting, validasi Zod di semua
  input, parameterisasi query (Prisma), audit log untuk aksi admin,
  tanpa stack trace di production.

## Struktur proyek

```
expelatnas/
├── index.html, admin.html, leaderboard.html, ranking.html, events.html,
│   shop.html, member.html, login.html, member-login.html, member-register.html
│   serve.json (rewrite /admin → admin.html)              ← frontend statis
├── js/
│   ├── config.js     # base URL API + nomor WhatsApp toko
│   ├── api.js        # klien API terpusat (Bearer, refresh single-flight)
│   ├── session.js    # manajemen sesi (init/login/logout, guard halaman)
│   └── ui.js         # util UI (toast, loading, empty, error, format)
└── server/
    ├── prisma/
    │   ├── schema.prisma      # model User, MemberProfile, Match, dst.
    │   ├── migrations/
    │   └── seed.js            # data awal (admin + 5 member + match + konten)
    ├── src/
    │   ├── config/            # env.js (validasi .env), prisma.js
    │   ├── controllers/       # handler HTTP tipis
    │   ├── services/          # logika bisnis (auth, match, member, leaderboard, dll.)
    │   ├── routes/            # definisi rute + pemasangan middleware
    │   ├── middlewares/       # auth (JWT/RBAC), validate (Zod), upload, error
    │   ├── validators/        # skema Zod per domain
    │   ├── utils/             # jwt, matchRecord, audit, ApiError, memberNumber
    │   ├── lib/storage.js     # driver gambar: local | cloudinary
    │   ├── app.js             # aplikasi Express (diekspor untuk test)
    │   └── server.js          # bootstrap + listen
    ├── tests/
    │   ├── unit/              # rekor pertandingan & validator Zod
    │   └── integration/       # alur auth & RBAC via supertest
    ├── uploads/               # file gambar (driver local)
    ├── .env.example           # templat konfigurasi
    └── API.md                 # referensi endpoint API lengkap
```

## Prasyarat

- Node.js ≥ 20
- PostgreSQL ≥ 14 (uji dengan 17)

## Menjalankan secara lokal

```bash
# 1. Buat database
createdb pb_expelatnas          # atau via pgAdmin / psql -c 'CREATE DATABASE pb_expelatnas;'

# 2. Konfigurasi backend
cd server
cp .env.example .env            # lalu isi DATABASE_URL & secret JWT

# 3. Migrasi + seed data awal
npm install
npm run db:migrate
npm run db:seed

# 4. Jalankan backend (port 4000)
npm run dev                     # atau: npm start

# 5. Jalankan frontend statis (port 4173) dari ROOT proyek
cd ..
npx --yes serve -l 4173 .
```

Buka <http://localhost:4173>; admin: <http://localhost:4173/admin>.

Dashboard admin dan member memakai panel berbasis hash: admin
(`#overview`, `#scores`, `#matches`, `#members`, `#schedule`, `#events`,
`#gallery`, `#shop`) dan member (`#overview`, `#stats`, `#history`, `#profile`).

### Akun hasil seed

| Peran   | Email                     | Kata sandi      | Catatan                       |
|---------|---------------------------|-----------------|-------------------------------|
| ADMIN   | admin@pbexpelatnas.id     | Admin12345!     | Head Official                 |
| MEMBER  | anthony@pbexpelatnas.id   | Member12345!    | PB-0001                       |

Seed membuat pengaturan klub, 1 admin, dan 1 member demo. Database lokal lama
atau production dapat berisi lebih banyak member, pertandingan, agenda, dan
galeri; skema baru tanpa tier/rank D–A maupun sistem poin klub.

> Masuk sebagai member melalui `member-login.html`; khusus admin melalui
> `login.html` atau langsung ke `/admin`. Kredensial di atas juga berlaku untuk
> akun production; reset kredensial mencabut seluruh sesi lama akun tersebut.

## Variabel environment (server/.env)

| Variabel | Wajib | Keterangan |
|---|---|---|
| `NODE_ENV` | – | `development` / `production` / `test` |
| `PORT` | – | Port API, default `4000` |
| `DATABASE_URL` | ✅ | Koneksi PostgreSQL |
| `JWT_ACCESS_SECRET` | ✅ | Secret access token (acak, ≥48 char) |
| `JWT_REFRESH_SECRET` | ✅ | Secret refresh token (berbeda!) |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | – | default `15m` / `7d` |
| `CORS_ORIGIN` | – | Origin frontend (pisahkan dengan koma) |
| `STORAGE_DRIVER` | – | `local` (default) atau `cloudinary` |
| `UPLOAD_DIR` / `MAX_UPLOAD_MB` | – | Lokasi & batas upload (default 3MB) |
| `PUBLIC_BASE_URL` | – | Asal server untuk URL gambar absolut |
| `CLOUDINARY_URL` | – | Wajib bila `STORAGE_DRIVER=cloudinary` |
| `SEED_*` | – | Akun yang dibuat `npm run db:seed` |

## Pengujian

```bash
cd server
npm test                 # unit + integrasi
npm run test:unit        # hanya unit (rekor & validator)
npm run test:integration # hanya integrasi auth & RBAC (butuh DB aktif)
```

- **Unit** (`node:test`): winner/tie, rekor menang-kalah, total skor, win rate,
  form, streak, tie-break klasemen, dan skema Zod (seri, pemain ganda, batas
  skor, alasan koreksi, pengaturan klub, sort leaderboard, varian & harga
  produk).
- **Integrasi** (supertest → Express): login/me, rotasi & pencabutan refresh
  token, RBAC (member ditolak di endpoint admin), endpoint publik, gerbang
  registrasi mengikuti `registrationOpen`, siklus katalog produk (data uji
  dibersihkan otomatis).

## Aturan bisnis penting

1. **Koreksi skor** (`PATCH /api/matches/:id/correct`) — wajib alasan; skor
   baru langsung menjadi acuan Klasmen & Ranking. Skor asli tetap tersimpan di
   `originalTeamAScore/B`.
2. **Ranking skor** — total skor tim dari semua laga `COMPLETED` dijumlahkan
   (menang maupun kalah); urut total skor desc, lalu menang, lalu nomor member.
3. **Klasmen menang** — urut jumlah menang, win rate, jumlah main, lalu nomor
   member.
4. **Tanpa tier D–A & tanpa poin klub** — tidak ada RankSetting, peringkat
   huruf, `PointTransaction`, atau poin `+3/-2`; statistik form/streak tetap
   tersedia.

## Menuju produksi

- **Database**: ganti `DATABASE_URL` ke Neon/Postgres managed, jalankan
  `npm run db:deploy`.
- **Gambar**: isi `CLOUDINARY_URL` + `STORAGE_DRIVER=cloudinary`, sesuaikan
  `PUBLIC_BASE_URL` dengan domain API.
- **CORS**: set `CORS_ORIGIN` ke domain frontend, ganti semua secret JWT,
  `NODE_ENV=production` (menonaktifkan stack trace & pesan verbose).
- Jalankan backend di belakang reverse proxy (HTTPS) — cookie refresh
  HttpOnly membutuhkan HTTPS di production.

Dokumentasi endpoint lengkap: [`server/API.md`](server/API.md).
