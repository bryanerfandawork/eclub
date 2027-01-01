# EClub: Handoff Document

This document is self-contained, so a new Claude session (or a developer) can pick up the work without reading the earlier conversations. Last updated: 14 December 2026 (handover to a new Claude account). Start with section 0.

> **Important:** this repository is **public**. Never commit secrets (API keys, tokens, passwords, service role key) or personal data such as emails. Secrets belong only in Vercel > Settings > Environment Variables.

---

## 0. Current status (14 Dec 2026), read this first

This section is the up-to-date summary. Sections 1-10 below were written on 21 Nov and some lines there are older; where they disagree, **this section and the dated feature sections at the end win**.

**Who you work with.** The account and repo belong to Bryan (founder, GitHub `bryanerfandawork`). His wife **Ridha** usually writes the messages (display name "Ridha"). If a message is signed "Bryan", talk to Bryan. Both are beginners: reply in **very simple Indonesian**, step by step, with exact clicks and direct links (they often work from a phone: give a raw GitHub link for each SQL file plus the Supabase SQL editor link `https://supabase.com/dashboard/project/uvkqbwtlnbdcpbreijwr/sql/new`). Do not react with the 👀 emoji (it felt sarcastic); use 👍.

**Standing rules from Ridha (apply to every change):**
1. Every feature update or change: also check and update the **landing page** (`src/app/page.tsx`, `src/lib/all-in-one.ts`) so it stays a high-conversion sales page with flagship features up front. Landing = sales page for newcomers: no member jargon ("kredit AI", "khusus member"), no links to guides. New feature = 1 chip in `all-in-one.ts` (+ maybe 1 bullet in a flagship), never a new long section or FAQ.
2. Sync every related place so nothing overlaps or contradicts: Paket (`/paket`, `/fitur-plus`, Admin > Paket `plan_features`), FAQ, **Pusat Informasi** (`src/lib/guide.ts`), welcome tour, user guide PDF, marketing brief.
3. Every feature decision: Claude **decides the Gratis / Plus / Pro AI split itself** and tells Ridha what was chosen. Principle: Gratis = simple and limited; Plus = amazing; free members can always **see** what Plus offers (locked with 🔒 / "Lihat fitur Plus").
4. Focus on ease of use and making people want to open the app every day (praise and empathy everywhere, varied wording via `src/lib/praise.ts`; greet with the member's first name, never "Sahabat"; time greetings only via `greetOf(hourWib())`).
5. No overlapping or standalone features: everything must connect (dreams, Hari ini, Keuangan, Aktivitas, Taman Tumbuh).
6. Claude decides the build order and keeps going; stop only for steps that need Ridha's hands (merge PR, run SQL, set Vercel env, sign up to a service). Save credits.
7. Points and collectibles are never money: never use "jual/beli/Rp" for them (use "tawarkan/tukar + poin").

**Versi & cadangan (19 Des 2026):** every PR that changes features bumps the version in **3 places with the same number**: `src/lib/version.ts` (`APP_VERSION` + a new entry at the top of `RELEASES`, simple member wording, shown at `/pembaruan`), `CHANGELOG.md`, and `package.json` (+ `package-lock.json` top). Semver: PATCH = small fix, MINOR = new feature, MAJOR = official launch / big change. Several PRs on the same day may share one MINOR. Daily encrypted DB backup: `.github/workflows/backup-db.yml` (secrets `SUPABASE_DB_URL` Session pooler + `BACKUP_PASSPHRASE`), restore steps in `docs/BACKUP.md`. New public form = add `allowRequest()` (`src/lib/rate-limit.ts`) + Turnstile; server-side fetch of a member-given URL = validate every redirect hop + reject private IPs (see `fetchSafe` in `src/lib/calendar.ts`).

**How work flows now (since early Dec):** each change goes on a branch → **pull request** → Ridha merges on GitHub → Vercel deploys → if the PR has a SQL file, Ridha runs it in Supabase **after merging** (SQL files only exist on `main` after the merge). Always give: PR link, raw link of the SQL file on `main`, and the SQL editor link. Pages that need an unrun SQL show a notice "jalankan SQL xxx"; that is the easiest way to spot a missing migration.

**Paket (tiers), prices are editable in Admin > Paket:** list price Plus Rp158.000/month or Rp1.380.000/year, Pro AI Rp298.000/month or Rp2.780.000/year, shown struck through with a general 50% coupon (Plus yearly ≈ Rp690.000). Pro AI is a standalone tier that includes all of Plus + 750 AI credits/month (top-up packs). Trial Plus 7 days is offered once to active free accounts. Birthday: stacked 50% + 40% on yearly (3 days). Payments: **Mutasiku QRIS automatic** (live, webhook verified), manual transfer hidden behind a toggle.

**Gratis vs Plus vs Pro AI (summary of decisions):**
- **Gratis:** Tampilan Sederhana (few menus + gold "Lihat fitur Plus"), 1 mimpi, Hari ini 3 rencana + 2 kebiasaan, Laporan Harian, syukur, 2 kantong, 1 usaha, 2 tagihan, Catat banyak sekaligus (typed), Cek Posisi + Wheel of Life, free classes, Aktivitas **sendiri** (solo), joining any Aktivitas when invited (full participation, incl. uploading task proof), Taman Tumbuh basic (avatar, mood, growth stages, style unlocks with points, receiving gifts, free season track, first map region), Cerita ke Tumbu (empathy + syukur), Target Harian (target bar).
- **Plus:** everything else in daily life & teams: creating Aktivitas with a team (Pengelola, checklist bergrup, bukti per poin, ACC atasan, Tugas Rutin, Laporan PDF/PPT, Induk, Rapat, timer/presensi, uang dari tugas), Acara + Google Calendar, kas bersama, kekayaan bersih, Tes Gaya Diri (DISC) + 8 Wheel, CV Saya, Etalase Bisnis + Bisnisku (kasir), affiliate, Layar Mulai Hari, Toko Avatar accessories, sending gifts, Tukar Koleksi, gold season track, full map, Cerita ke Tumbu smart reports, auto daily target task.
- **Pro AI:** all Plus + AI (chat coach, Foto nota per item, Rapor AI, Asisten WhatsApp + morning summary, CV polish, AI action plan from meetings, Tantangan AI). Credits: 1 chat/photo = 1, coach/Rapor = 25, rapat = 10.

**Lapor pekerjaan belum selesai (23 Des, v0.38.0, SQL 124):** `ws_task_reports`, ditulis hanya lewat `ws_unfinished_report` / `ws_unfinished_decide`. Laporan baru mengganti yang belum diputuskan (`decision = 'replaced'`). Hanya `not_done` / `blocked` / `other` yang menunggu atasan (`ws_unfinished_waiting`: gugur bila tugas selesai, dijadwal ulang, atau diminta lengkapi). Tugas rutin tidak dipindah tanggal. Untuk tugas yang punya checklist, isian ini diganti status per poin (SQL 125). Teks & aturan "sudah dilaporkan" di `src/lib/unfinished.ts` (`covered`), data `src/lib/unfinished-server.ts`, tampilan `components/team/unfinished*.tsx`. Hak pakai `ws_unfinished_ok` (pemilik Plus, bukan aktivitas sendiri).

**Tindak lanjut di laporan tugas (23 Des, v0.34.0, SQL 120):** `ws_followups` (satu baris per poin, `task_id` set null bila tugas dihapus). Isian `FollowupFields` di `components/team/finish.tsx`, simpan lewat `saveFollowups` (`src/lib/followup-server.ts`), aksi `src/app/actions/followup.ts`. Tujuan notifikasi `/tim/<ws>/tugas/<id>#tindak-lanjut`: `ws_task_done_clear` sengaja melewatinya, `ws_followups_clear` menandai terbaca setelah semua poin orang itu beres. Hak pakai `ws_followup_ok` (pemilik Plus, bukan aktivitas sendiri).

**Multi-bisnis & operator (20 Des, v0.7.0, SQL 098):** shops no longer 1 per owner (limit = plan_features `shop_multi`, trigger `shops_limit_guard`). Active shop = cookie `eclub_shop` (set via `/api/bisnis/pilih?id=`), all data in `src/lib/shop-server.ts` filters by active `shop_id`; `getMyShop()` returns `access {owner, perms}` + `shops`. Operators: table `shop_operators` (roles kasir/stok/laporan), helpers `shop_can`/`shop_work_ok`; owner must be Plus, operator may be free. RPCs `pos_checkout`/`pos_member`/`shop_stock_in` now take `p_shop`. Operator money goes only to a pocket in a book owned by the shop owner (`shops.pocket_id`) via `shop_fin_record`. Products, toko settings, Tim, void/delete = owner only. Next SQL = 099.

**Penggajian (20 Des, v0.8.0, SQL 099):** `/bisnis/gaji` (karyawan + bulan), `/bisnis/gaji/[period]` (edit slip, bayar), `/profile/slip-gaji` (karyawan, semua paket), PDF `src/lib/slip-pdf.tsx` + `/api/gaji/slip/[id]`, AI `/api/ai/gaji`. Tables `payroll_staff/runs/slips`; totals computed by trigger from `lines`; paid runs immutable; `payroll_pay` owner-only (tx category `gaji_karyawan`, notifications). Operator role `gaji` prepares drafts. Salary data never sent to AI per person (only monthly totals). Feature key `payroll` (Plus 10, Pro unlimited). Next SQL = 100.

**Agama & afirmasi (26 Des, v0.56.0, SQL 142; Ridha):** kata yang berbeda per agama wajib lewat `WORDS` di `src/lib/ikhtiar.ts`, jangan menulis istilah Islam langsung di komponen umum. Izin: `ikhtiar_prefs.faith_share` (null belum ditanya, true boleh, false tidak). Data agama untuk admin hanya lewat `src/lib/member-faith.ts`, khusus Super Admin; jangan membaca `ikhtiar_prefs.faith` langsung untuk admin. Unduhan data member tidak memuat isi pribadi (mimpi, diary, keuangan, jawaban tes). Afirmasi di `src/lib/afirmasi.ts`, kunci tidak boleh diubah. Next SQL = 143.

**Ikhtiar Langit (26 Des, v0.55.0, SQL 141):** `/amalan` = `components/ikhtiar/hub.tsx` dengan empat bagian: Dzikir & doa, Al-Qur'an, Main (`AmalanPlay`), Pengingat. Isi bacaan: `src/lib/ikhtiar-islam.ts` dan `src/lib/ikhtiar-lain.ts` (setiap bacaan wajib punya `src` dan `kind`; `bebas` = sumber tidak menentukan jumlah). Dzikir sesudah sholat hanya Singkat (`bakda`) dan Lengkap (`bakda_tarjih`), tuntunan Tarjih Muhammadiyah tetapi namanya tidak ditulis di aplikasi (Ridha, v0.55.1). Penghitung: ketuk tengah tasbih, atau suara lewat `useSpeech` (mikrofon hanya menyala kalau ditekan, mati saat pindah aplikasi); bunyi `tick.ts` bawaan mati. iPhone tidak mendukung getar dari web. Layar penuh memakai `useBackGuard` (tombol kembali = tanya, lalu balik ke daftar). Ayat dicocokkan dengan paket npm quran-json, hadis dengan @guidelightid/doa dan Hisnul Muslim. Kunci set: `c:` rangkaian, `r:` bacaan, `i:` bacaan sendiri. Hitungan `use-counts.ts`: localStorage tiap ketukan, lalu `saveCount` 2,5 detik setelah ketukan terakhir; satu set satu hitungan terbuka. Selesai = satu baris `amalan_logs` dengan `game = 'ikhtiar'` (tidak dihitung ke batas main Gratis) dan mengisi Tantangan dzikir. Tautan: `?sholat=ashar`, `?buka=c:dzikir_pagi`, `?baca=nariyah`, `?tab=pengingat`. Pengiriman `src/lib/ikhtiar-remind.ts` di `/api/cron/acara`; pengingat sholat dilewati bila Tantangan sholat sudah mengingatkan. **Agama** hanya di `ikhtiar_prefs` (RLS pemilik saja): jangan tampilkan ke anggota lain, tim, laporan, atau Linimasa. Untuk admin, lihat catatan v0.56.0 di atas. `getFaith()` = null berarti belum memilih, tampil sebagai Islam. Ijazah Abuya al-Maliki untuk shalawat 1.000x, Nariyah, dan Munjiyat tidak ditemukan, jadi ditulis sebagai amalan ulama.

**Amalanku (27 Des, v0.66.0, SQL 149):** bagian pertama `/amalan` (`components/ikhtiar/amalanku.tsx`; `?tab=amalanku&hajat=kendaraan&mimpi=<id>`). `src/lib/hajat.ts` = 20 hajat, `matchHajat` (aturan kata, bisa di klien), `saranFor(agama, hajat)`; tiga butir pertama yang disarankan. `src/lib/deeds.ts` = amalan perbuatan (`a:`), wajib punya `src`; `tpl` = Tantangan yang sama, `hijri` lewat Intl islamic-umalqura, puasa sunnah tidak muncul di Ramadhan, hari raya, dan tasyrik. Lafaz baru di `ikhtiar-islam-hajat.ts` wajib dicocokkan dengan teks kitab. Kartu saran `hajat-card.tsx` dipakai semua halaman lewat `recommend-card.tsx`. `getSources()` (`amalanku-server.ts`) menentukan sumber centang: Tantangan, Kebiasaan, atau Al-Qur'an; `tickAmalan` menulis ke keduanya. **Diary:** `components/diary/ikhtiar.tsx` menghitung di HP; jangan kirim isi Diary dan jangan simpan hajatnya. `butuhTolong()` menampilkan 119 ext 8. AI (`/api/ai/ikhtiar`) hanya memilih kunci, tidak menulis doa. Tidak ada poin baru; centang = camilan ibadah. Next SQL = 150.

**Game Doa & Afirmasi (20 Des, v0.9.0, SQL 100):** `/amalan` (kartu emas di Taman Tumbuh). Isi bacaan `src/lib/amalan.ts` (DZIKIR, DOA, afirmasiList(gender), personalAfirmasi(tugas, mimpi), CLOSING ayat, countUtterances). Mesin `src/components/amalan/engine.ts` (canvas, rAF, tanpa kalah: dunia menunggu saat diam; game lompat/buah/panah; gerak per tahap tumbuh via moveOf). Suara `use-speech.ts` (Web Speech id-ID, audio tidak ke server kita) + tombol tahan (≥300 ms = 1). Simpan `saveAmalan` (cek paket lagi di server) → `amalan_logs` + `game_claims` amalan_1..3 (5 poin). `amalan_logs` ikut hari terisi di getConsistency (bukan makanan ke-5). Fitur `amalan_game` (Gratis 0 = lihat saja, terkunci; bila admin isi >0: item `free` + Lompat level 1 sebanyak itu/hari; Plus semua + Laporan Amalan 7 hari; Pro AI `/api/ai/afirmasi` 1 kredit ai_messages). Varian baru: tambah di GAMES + cabang di engine (`one`, `update`, `draw`). Next SQL = 101.

**Linimasa ala Path (20 Des, v0.11.0, SQL 102):** `/tim/linimasa` (tab atas Aktivitas: `components/linimasa/tabs.tsx`). Loader `src/lib/linimasa-server.ts` (getLinimasa 2 gelombang paralel, foto lewat createSignedUrls 1 jam; getFlashback untuk Hari ini). Aksi `src/app/actions/linimasa.ts`. Check-in: `/api/linimasa/tempat` (Overpass, `src/lib/overpass.ts`) lalu `checkIn` memverifikasi ulang ref OSM dekat GPS (≤CHECKIN_RADIUS 1000 m +100 / di dalam wilayah; pencarian `?q=` Overpass name~ + Nominatim bounded) dan menyimpan via service role; RLS melarang insert check-in/otomatis dari aplikasi. Teman hanya lewat RPC (`tl_request` Plus, `tl_respond` semua, `tl_unfriend`), nama orang lain hanya lewat `tl_people` (diri + teman + ajakan). Momen otomatis = trigger di dreams/certificates/workspaces → `tl_auto` (cek `tl_settings.auto_kinds` + Plus, tidak pernah menggagalkan fitur utama). Paket `linimasa` (Gratis 0 = lihat+reaksi+terima; Plus 150 teman). Pro AI `/api/ai/linimasa` (ai_coach). 0.11.1 (SQL 103): menu Aktivitas → /tim/linimasa, foto profil `avatar_path`, momen otomatis syukur/kebiasaan, Overpass 3 mirror + Nominatim. 0.11.3 (tanpa SQL): /lengkapi wajib pilih username (RPC set_my_username); ajakan teman → push HP lewat `pushTlFriend` (cek baris tl_friends dulu) + kartu Terima/Tolak di Hari ini (`getTlInvites`). Next SQL = 104. 0.15.3 (tanpa SQL): saran Catat juga setelah posting (`linimasa-suggest.ts`, `SuggestSheet`, `momentToCv`, `momentToAcara`, `/keuangan?catat=` via `AutoCatat`); semua butuh klik konfirmasi.
**Diary (20 Des, v0.12.0, SQL 104):** `/diary` (menu 5 · Evaluasi + Tampilan Sederhana; kartu di Hari ini & Jurnal Syukur). Shared `src/lib/diary.ts` (PAPERS, MOODS), loader `src/lib/diary-server.ts`, aksi `src/app/actions/diary.ts`, UI `src/components/diary/diary-app.tsx`. Kunci PIN di DB: RLS `diary_entries` = pemilik AND `diary_open()` (PIN null atau `unlocked_until > now()`); semua tulis ke `diary_settings` hanya lewat RPC security definer (PIN bcrypt). Lupa PIN = login ulang ≤10 menit (`auth.jwt().amr`). `diary_active_days` (tanggal saja) untuk hari terisi; poin `game_claims` kind `diary` +2/hari. Paket `diary` Gratis 20/bulan, kertas non-`free` = Plus. Jangan pernah membuat momen Linimasa otomatis dari Diary. Next SQL = 105.

**Halaman Kreatif di Diary (21 Des, v0.22.0, SQL 113):** jurnal kanvas di `diary_entries` (`kind='kreatif'`, `page` jsonb, `thumb`), jadi ikut kunci PIN tanpa aturan baru. Model + aturan paket `src/lib/jurnal.ts` (server selalu `sanitizePage` + `plusOnlyIn` untuk Gratis), penggambar `components/diary/jurnal-render.ts`, editor/pembaca `kreatif-editor.tsx`/`kreatif-reader.tsx`. Paket `diary_kreatif` (Gratis 3/bulan, hitung terpisah `diary_kreatif_count`). Bagikan hanya salinan gambar saat ditekan (Plus): Linimasa via `uploadTlPhoto`, Komunitas via `postImageToKomunitas` (`community_posts.image_path`, folder privat `komunitas`). Pro AI `/api/diary/kreatif-ai` (ai_journal). Backup Excel tidak menyimpan `page`/`thumb` (`omit`). Next SQL = 114.
**Mimpi Bersama (20 Des, v0.15.0, SQL 106):** pemilik mimpi mengajak teman via username (`dream_members` pending/accepted), setoran per orang di `dream_contribs` (ikut mengubah `dreams.saved_amount`; opsional `fin_dream_funds` di kantong sendiri). RLS `dreams`/`dream_actions` sengaja TIDAK diperluas (agar batas mimpi, Keuangan, dsb. teman tidak berubah): teman baca/tulis hanya lewat RPC (`dream_shared_view`, `dreams_shared_with_me`, `dream_share_*`). Loader `src/lib/shared-dreams.ts`, aksi `src/app/actions/shared-dreams.ts`, UI `src/components/dreams/`. Teman membuka `/goals/[id]` yang sama (fallback ke SharedDreamPage bila bukan pemilik). Paket `dream_share` Gratis 0 (diajak & ikut), Plus 10, Pro tanpa batas + Saran patungan AI (AskAi). Next SQL = 107.
**Bisnis terhubung penuh (21 Des, v0.16.0, SQL 107_bisnis_terhubung):** satu bisnis ↔ banyak Aktivitas & buku (`shop_links`, peran produksi/marketing/…; `/bisnis/terhubung`). "Saya hanya mengelola" = `shops.managed_only` + menandai buku usaha milik sendiri yang terhubung `fin_books.managed_only` (tidak masuk kekayaan bersih). Bahan `shop_materials` + resep `shop_products.recipe` → HPP (`recipeHpp` di `src/lib/biz-connect.ts`). Produksi `shop_productions`: trigger stok ≤ `min_stock` → usulan (bila `produced`) + lonceng tim produksi; `shop_production_to_task` (pemilik/operator stok/pengelola Aktivitas) membuat ws_task; `shop_production_finish` (pemilik/operator stok/penanggung jawab/pengelola) menambah stok + HPP rata-rata, mengurangi bahan, menyelesaikan tugas. Kartu produksi di `/tim/[id]#produksi` dan halaman tugas. Pajak `estimateTax` (PP 55/2022 + PP 20/2026 0,5% perorangan/PT perorangan/koperasi, PTKP omzet 500 jt perorangan; CV/firma/PT 22% dengan 31E), izin `permitsFor(category)`, bagi laba `SplitCard`/`applySplit` (transfer `gaji_diri`, pengeluaran `donasi`, `fin_dream_funds`). Semua berlabel usulan, bukan konsultan. Pemberitahuan: `biz_alert` → lonceng + `biz_outbox`, dikirim `/api/cron/acara` (`flushBizOutbox`: push/WA/email sesuai `shops.alert_channels`), pengingat berjenjang `biz_daily_reminders` dari `/api/cron/daily`. Pro AI `/api/ai/legal` (ai_coach). Paket: fitur `shop` (Plus), Gratis hanya `/bisnis/alur`. Next SQL = 108 (backup thread memakai 108).

**Revisi game + poin/tumbuh (20 Des, v0.10.0, SQL 101_poin_tumbuh):** mode `profiles.amalan_mode` (islam = dzikir/doa/afirmasi, umum = afirmasi saja; null = tanya sekali, `getAmalanMode`, `setAmalanMode`). Doa harian = doa kebaikan (bukan doa aktivitas). Penutup `finish(kind)`: dzikir senja, doa piala, afirmasi/umum bintang. Poin: tarif baru dari 21 Des (4/8/5/10, hadiah pagi 2-10, amalan 2); `game_base_points` mengembalikan `base` berbobot tanggal (saldo lama aman). Tumbuh: `growth_score(p_since = tanggal lahir avatar WIB)`, ambang STAGES dalam gizi (bayi 8 … sesepuh 3000); sebelum SQL 101 cadangan poin/20. Next SQL = 102.

**Grup WA khusus (25 Des, v0.44.0, SQL 129):** nama sebutan hanya di `src/lib/sebutan.ts` (jangan tulis langsung; "Teman Tumbuh" = member berbayar dan juga nama avatar, "Sobat Tumbuh" = affiliate). Teks `src/lib/wa-group.ts`, server `wa-group-server.ts`, aksi `actions/wa-group.ts`, UI `components/wa-group.tsx` + `wa-group-slot.tsx`, admin `/admin/grup-wa`. Link di `wa_groups` tidak boleh dipindah ke `app_settings` (tabel itu bisa dibaca umum). Next SQL = 130 (halaman ajakan affiliate), lalu 131.

**Latest work:** PR #152 (14 Dec) is the newest merged PR; no PR was open on 14 Dec. Highest SQL file = `095_perhatian_selesai.sql`. **Next SQL number = 096.** Before picking a number, check `ls supabase/` and open branches, because parallel threads may have taken one.

**SQL status (best knowledge, 14 Dec):** Confirmed run by Ridha: up to 039, 041-044, 046-050, 052-061, 065, 068-070, 072, 074, 080-090. Probably run but **not confirmed**: 045 (optional), 051, 062, 063, 066, 067, 071, 073, 075-079, 091-095. Never run / not needed: 008 (old AI Companion, replaced by Pro AI), 040 (superseded by 041), 064 (number unused). When in doubt, ask Ridha to open the related page and look for a "jalankan SQL" notice; most migrations are written to be safe to run again.

**Still waiting on Ridha (before real launch):** real end-to-end purchase with a new account (incl. NEWECLUB coupon and birthday code); Vercel **Pro** (Hobby is non-commercial); Cloudflare Turnstile keys (order: Vercel env + Redeploy first, then Supabase captcha); Google login provider; review legal pages; course videos (a course only shows when every lesson has a video); confirm untested flows (Google iCal import, Foto nota with a real receipt, AI credit top-up purchase, CV with a real Plus account).

**Other documents (they live in the old Claude account, not in this repo):** marketing brief (Claude Doc), update narrative docs, user guide PDF v4 (71 pages, 14 Dec) and its generator, pitch decks, course slide generator, avatar image prompts. Ridha keeps a downloaded copy (zip "paket-pindah-akun"). If the new account needs them, ask Ridha to upload the zip.

---

## 1. Working with the owner (Ridha)

- Ridha (the founder, called "Bryan" in the brief) is a **complete beginner**. They only know what "domain" and "hosting" mean.
- Always reply in **simple Indonesian**, **one step at a time**, with exact clicks ("klik Settings > Domains > Add").
- Explain each technical piece with a shop analogy:
  - domain = the shop's address (alamat toko)
  - Vercel = the shop building (bangunan toko)
  - GitHub = the filing cabinet for recipes, i.e. the code (lemari arsip resep)
  - Supabase = the warehouse plus guest book, i.e. data and accounts (gudang + buku tamu)
  - RLS = a locker key for each person (kunci loker per orang)
  - Claude = the builder (tukang)
- Standing mandate: Claude decides the build order and keeps going until the app is done. Only stop for steps that need Ridha's own hands, such as running SQL, signing up for services, or filling in keys.
- Save credits and money: use free tiers and cheap models.
- The UI/UX must feel **premium**.
- Never ask Ridha to paste secrets into the chat. Guide them to paste secrets straight into Vercel.

## 2. Product vision and positioning

**EClub, a Personal Growth Companion.** Tagline: *Find Your Path. Build Your Success.* Philosophy: *"Entrepreneurnya dulu, bisnis hanya kendaraan."* (The entrepreneur first; the business is only the vehicle.)

**The core story ("spark"):** research shows many business owners are stuck or declining. The cause is usually not access to capital or difficulty with marketing. It is that they have lost their **spark**, their passion for life. EClub helps them light that spark again by **bringing their dreams (cita-cita) back to the surface**.

**The method: Sustainable Entrepreneur Framework (SEF).** It must be prominent everywhere. Every class and tool follows these steps, in order and level by level:

| Start | Phase | Learning step |
|---|---|---|
| **Spark** (dreams, definition of success, values) | | |
| | Survive | 1. Personal Mapping · 2. Acquisition |
| | Sustain | 3. Systemation |
| | Scale Up | 4. Transformation |
| | Spread Up | 5. Investation |

Source of truth in code: `src/lib/sef.ts` (SPARK, SEF_PHASES, SEF_STEPS). The journey in `src/lib/journey.ts` is built from it.

**Onboarding "Cek Posisi"** (`/posisi`, logic in `src/lib/placement.ts`):
- New members are sent straight to `/posisi` after signing up, to answer 10 questions.
- Low spark score (average < 3.5): placed at **Spark**, then pointed to My Life, Dream Planner, and Personal Mapping classes.
- Otherwise: placed at the earliest of three signals: current situation, biggest challenge, and the first SEF step that is still weak. Each placement recommends a matching class, tool, or mentoring session.
- Results are stored in `assessment_results` with key `cek-posisi`. The dashboard shows the member's current stage.

**Honest conversion (an agreed principle):**
- No fake scarcity, no countdown timers, no made-up testimonials.
- Testimonials are entered by the admin and only appear once real ones exist.
- Pricing is anchored to the annual plan, with the savings shown.
- Upgrade prompts appear at natural limits (when a member hits a quota or after a result).
- Habit loops: streak milestones at 3/7/14/21/30 days.
- The free tier must be genuinely useful.
- The AI Companion helps fully and never holds back an answer to upsell mentoring.

## 3. Brand

- Logo: white "EClub" wordmark on deep maroon. Ridha uploads the real logos in Admin > Pengaturan > Logo EClub (done); fallback file `public/brand/eclub-logo-original.png`, component `src/components/logo.tsx`.
- Primary colour **#8B2220** (maroon / brick red). Accent: gold #C6A15B. Background: paper #FAF7F5. Tokens live in `src/app/globals.css` (`@theme`).
- Font: Plus Jakarta Sans.

## 4. Stack, accounts and where each thing is configured (no secrets)

All accounts below belong to Ridha (GitHub account `bryanerfandawork`). The old Claude account was Ridha's spouse's; work continues in Ridha's own Claude account (see section 10).

| Piece | Details | Where to configure |
|---|---|---|
| Code | Next.js 15.5 (App Router, server actions), TypeScript, Tailwind v4 | this repo |
| Repo | github.com/bryanerfandawork/eclub (**public**). Every push to `main` auto-deploys to Vercel. | GitHub |
| Hosting | Vercel **Hobby** (free, non-commercial only: must move to **Pro** before selling). Live: https://www.eclub.co.id and https://eclub-five.vercel.app. Two daily crons (`vercel.json`): `0 0 * * *` = 07:00 WIB `/api/cron/daily`, and `0 12 * * *` = 19:00 WIB `/api/cron/evening` (Hobby runs each once a day, at some minute within that hour). | vercel.com > project eclub > Settings |
| Database / auth / storage | Supabase project `uvkqbwtlnbdcpbreijwr` (Tokyo, free). Storage bucket `assets` (QRIS, logos). | supabase.com > SQL Editor, Authentication, Storage |
| Auth URLs | Site URL `https://www.eclub.co.id`; Redirect URLs `https://www.eclub.co.id/**`, `https://eclub.co.id/**`, plus the vercel.app entry. Done. | Supabase > Authentication > URL Configuration |
| Email (SMTP) | **Resend** as custom SMTP, sender "EClub Indonesia" `noreply@eclub.co.id`. 5 Indonesian templates in `supabase/email-templates/` (confirm signup, reset password, magic link, change email, invite) pasted into Supabase. Header logo uses `https://www.eclub.co.id/api/brand/logo?v=dark`. Done and tested. | resend.com (domain eclub.co.id verified) + Supabase > Authentication > SMTP Settings / Email Templates |
| Domain + DNS | `eclub.co.id` at **Rumahweb**; the cPanel DNS zone is authoritative. Records: `A @ 216.198.79.1` (Vercel), `CNAME www` to Vercel's `...vercel-dns.com` target, `A mail 202.10.43.163`, `MX` to `mail.eclub.co.id` (business email), the records Resend asked for (`resend._domainkey` TXT and the `send` records). **Do not touch other mail records or nameservers.** | Rumahweb client area > cPanel > Zone Editor |
| WhatsApp | **Fonnte**, live. Transactional only (orders, birthday, renewal, mentoring/event, affiliate). Admin WA number is stored in `app_settings.admin_whatsapp`. | fonnte.com (device token) + Admin > Pengaturan ("Kirim pesan uji") |
| Phone push | Web Push (`web-push`). VAPID keys auto-generated on first use and stored in table `push_secrets` (service role only). No env var needed. Live. | Admin > Notifikasi |
| Payments | **Mutasiku QRIS automatic** (live since 8 Dec, webhook `https://www.eclub.co.id/api/payments/mutasiku`). Manual transfer hidden (toggle `pay_manual_fallback` in Admin > Paket). Moota paused. Interface: `src/lib/payments/types.ts`. | Admin > Paket (payment mode, test QR Rp1.000) |
| AI | Anthropic API (Pro AI tier, credits). **Active**: key set in Vercel, `AI_FEATURES=on`; prepaid console credit, auto-reload off (Ridha tops up). Persona in Admin > Pengaturan. | console.anthropic.com + Vercel env |

**Vercel environment variables (names only, never put values in the repo or chat):**

| Name | Status | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | set | app connects to Supabase (missing = demo mode) |
| `SUPABASE_SERVICE_ROLE_KEY` | set | cron, push, webhooks (server only) |
| `FONNTE_TOKEN` | set | WhatsApp |
| `CRON_SECRET` | set | protects `/api/cron/daily` (Vercel Cron sends it) |
| `RESEND_API_KEY` | **not set yet** (added 22 Nov) | order emails (created / paid / cancelled) via Resend API, `src/lib/email.ts`; skipped silently if missing |
| `ANTHROPIC_API_KEY` + `AI_FEATURES` | set (Dec 2026) | Pro AI |
| `MOOTA_WEBHOOK_SECRET` | not set (Moota paused) | Moota webhook |
| `MUTASIKU_API_KEY` | set by Ridha (Dec 2026) | Mutasiku QRIS: create payments + status check |
| `MUTASIKU_WEBHOOK_SECRET` | set by Ridha | Mutasiku webhook signature (X-Webhook-Signature) |
| `MUTASIKU_ACCOUNT_ID` / `MUTASIKU_TYPE` | optional | empty = first QRIS merchant account (ShopeePay Merchant), type QRIS-DYNAMIC; `GATEWAY` = Mutasiku Payment Gateway |
| `NEXT_PUBLIC_SITE_URL` | optional | defaults to https://www.eclub.co.id |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` | not set yet (13 Dec) | Cloudflare Turnstile anti robot on /daftar, /masuk, /lupa-sandi, kolaborasi form, toko checkout (`src/components/turnstile.tsx`, `src/lib/turnstile.ts`). Empty = widget hidden, nothing checked. ORDER: set both in Vercel + Redeploy FIRST, then Supabase > Authentication > Attack Protection > Captcha (Turnstile + same secret). Captcha on in Supabase without the site key in Vercel = email login/signup/reset fail. Google login is not affected. |

After changing env variables, **Redeploy** in Vercel.

**Prices and business rules (21 Nov 2026, editable in Admin > Pengaturan):** Plus Rp79.000/month or Rp690.000/year; Laporan Lengkap DISC Rp49.000 (included in Plus); mentoring 1-on-1 Rp750.000, intro Rp499.000 through 31 Jan 2027, Plus and Pro AI Rp399.000 (since v0.94.0, editable in Admin > Mentoring & Event); affiliate commission 20% of product price, coupon discount 10%, commission hold 7 days, referral window 12 months, payout in multiples of Rp100.000. Free plan limits live in `plan_features` (Admin > Pengaturan).

**People and contacts:** super admin is Ridha's own account (role set in `profiles`). Business email and admin WhatsApp are stored in `app_settings` / known to Ridha; they are intentionally not written in this public repo.

**Content seeded:** event "Gathering Member EClub Indonesia" Yogyakarta, 1 Des 2026, Gade Space Lempuyangan, Rp50.000 (time 13:00 WIB is a guess, confirm with Ridha); 8 SEF courses / 44 reading lessons with literature (videos still to be added by Ridha); 12 articles (8 free, 4 Plus); 365 morning push messages.

## 5. Features built

- Auth: sign up, sign in, email confirmation (`/auth/callback`). Mobile shell with bottom navigation, desktop sidebar. PWA (manifest, service worker, offline page) plus a mobile "add to home screen" prompt (`src/components/install-prompt.tsx`).
- Dashboard: greeting with the morning motivation, journey card, "Cek Posisi" call to action, push reminder card, 8 Wheel retest reminder after 3 months.
- **My Journey**: map of Spark plus the 5 SEF steps.
- **Cek Posisi** onboarding (see section 2).
- **My Life**: definition of success, values, vision, priorities, plus a printable document.
- **DISC personality test** (replaced Wheel of Life on 21 Nov 2026 at Ridha's request; the old `/wheel-of-life` page and data still exist, just unlinked):
  - Source: Ridha's Excel `Tes_DISC.xlsx`, a 24-item forced choice (most / least).
  - `src/lib/disc/data.ts` is auto-generated from the Excel: statements, answer key, conversion tables, 55 graph codes, 24 type descriptions.
  - Scoring is in `src/lib/disc/score.ts`. Graph I = Most (Adapted), Graph II = Least (Natural).
  - Verified identical to the Excel via LibreOffice recalculation. Where the Excel returns #N/A for a graph code, the app falls back to the closest code (matching the top 2 factors, then the top 1).
  - DISC statements, the 24 type names (EClub names such as "Sang Penjamin Mutu" with a tagline) and all type descriptions were rewritten by EClub (21 Nov 2026) with the same meaning. Internal type keys (e.g. "Analyzer #7"), scoring keys, conversion tables, and option order are unchanged, so old results still resolve.
  - Free: both graphs, dominant style, meaning of each letter, key strengths.
  - Paid "Laporan Lengkap DISC" (price set in `app_settings.disc_report_price`, now Rp49.000 one-time, included in Plus; unlocks live in `report_unlocks`):
    - from the Excel: ways to be more effective, tendencies, stress triggers, fears
    - written by EClub in `src/lib/disc/insights.ts`: career recommendations, business ideas, motivators, communication tips, blind spots, growth steps, SEF tie-in
  - Results are stored in `assessment_results` with key `disc` and are fed into the AI context.
- **8 Wheel Entrepreneur**: 40-statement Likert questionnaire covering 8 dimensions (vision, mindset, resilience, opportunity, market, money, systems, networks). Scored on the server. Retest every 90 days. This is an EClub draft and has not been validated. Content is in `src/lib/assessments/eight-wheel.ts`.
- **Dream Planner**: dreams become a target amount and date, with action steps (the free plan allows 1 dream).
- **Daily Action** and **My Progress**: daily actions, streak with milestones, 7-day chart.
- **Learning Center (LMS)**:
  - Courses and lessons use unlisted YouTube embeds (youtube-nocookie).
  - Access is set per course or lesson: public, member, Plus, or paid.
  - Access is checked in the database by the `can_watch` function, and video IDs are kept in the `lesson_videos` table, which only returns a video the member may watch.
  - Classes are grouped by SEF step and **unlock level by level**: a step opens only after every class in the previous step is finished. This lock is enforced in the app only, not in the database. Admins bypass it.
- **Plans**: Free vs EClub Plus.
  - Limits come from the `plan_features` table (null = unlimited, 0 = locked) and are edited in Admin.
  - Prices are set in `app_settings`.
  - Purchase pages are `/paket` and `/beli/*`. `/pesanan/[id]` shows the unique transfer amount for an order.
- **Mutasiku QRIS** (PR Dec 2026, SQL 058): Admin > Paket > Cara konfirmasi bayar = "Otomatis: QRIS Mutasiku". `/pesanan/[id]` creates a dynamic QRIS per order (amount = base_amount after coupon; recreated when coupon changes it; "Buat QR baru" after expiry), polls status every 10 s, webhook `/api/payments/mutasiku` (`payment.completed`, re-checked via GET /payments/status) → RPC `apply_gateway_payment` → `fulfill_order` (commission/coupon/trial logic unchanged). Manual bank transfer stays as fallback inside the page. Status card + test QR Rp1.000 in Admin > Paket. Copy (landing FAQ/pricing strip, /beli, WA/email/cron reminders) switches via `payAuto`/`payAutoFor`.
- **Admin > Keuangan** (Dec 2026, SQL 062, Super Admin only): RPC `admin_finance(p_months)` (members total/new/ever paid, active Plus/Pro AI monthly/yearly/admin-granted, trial, MRR from last paid sub order, unpaid commission, per-month revenue by group plus/pro/credit/other, coupon discount, commission, payouts, AI tokens by model). Table `admin_costs` (name, amount, per month/year/percent, active; RLS super_admin only, NOT app_settings because that is public). Net profit = revenue − commission − AI cost (tokens × `aiPrice`, setting `usd_idr_rate`) − fixed costs − percent costs. Code: `src/lib/admin-finance.ts`, `src/app/(app)/admin/keuangan`, `src/app/actions/admin-finance.ts`.
- **Laporan Aktivitas siap unduh** (Dec 2026, SQL 067): `/tim/[id]/laporan` (period chips minggu lalu/ini, bulan lalu/ini, custom dates; preview KPIs + highlights; checkboxes to drop sections) → `/api/tim/[id]/laporan?f=pdf|pptx&p=&dari=&sampai=&tanpa=`. Data `src/lib/team-report.ts` (`buildActivityReport`, read with user session: per person/area, done/late/open, checklist points, Tugas Rutin consistency, goals, proofs, Acara, linked book finance via `cashFlowRange` + `pl` for managers, project deal for owner, child teams via `ws_child_tasks`; ACC fields from SQL 066 read optionally: status `review`, `reviewed_by`, `review_count`). PDF `src/lib/report-pdf.tsx` (@react-pdf/renderer, Helvetica, emoji stripped), PPT `src/lib/report-pptx.ts` (pptxgenjs, native charts). Gating: plan_features `ws_report` (Gratis 0 = Plus) OR workspace owner Plus. `workspaces.report_every` off/weekly/monthly (owner sets on report page); daily cron `src/lib/team-report-cron.ts` sends bell + push with link on Monday (minggu lalu) / 1st (bulan lalu) to owner + Pengelola. Entry: Progres tab "Unduh laporan", Arsip note.
- **Bukti wajib per poin checklist** (Dec 2026, SQL 068): `ws_task_items.proof_kind` (foto/video/dokumen/link/catatan/angka/lokasi) + `proof_value/proof_at/proof_by`. Guard trigger blocks ticking without proof (template/rutin insert → starts unticked), parses text suffix `(bukti: foto)` used in templates & Tugas Rutin (`withProof` in `src/lib/proof.ts`, `toLine` adds it). Set via "Atur" (`ccItem`) or `ItemForm` select; fill via `?bukti=<itemId>` → `ItemProofForm` (`proveItem` action ticks it). Item proofs count as task proof for `require_proof`. Shown in ACC queue (`ws_acc_queue.item_proofs`), reports (`proofs` list), WA "selesai" sends link instead of ticking. Drive: folders `EClub > Bukti Tugas > <aktivitas>` / `Bukti Keuangan` / `Bukti Lainnya` (old "EClub Bukti" renamed), file name `YYYY-MM-DD HH.mm - <tempat> - <nama asli>`, maroon folder color + description; resumable upload >5 MB (max 100 MB).
- **Semua pengaturan poin ikut ke Tugas Rutin & template** (Dec 2026, SQL 069): teks poin bisa berakhiran `(bukti: x) (cc: @username|uuid) (deadline: +N hari|hari itu)`; `parseLine`/`formatLine` di `src/lib/proof.ts`, `toLine(i, lineCtx(...))` menulisnya (CC = @username dari `ws_people`, deadline relatif tanggal tugas). Trigger `ws_items_guard` (069) mengurai saat insert/ubah judul: CC hanya anggota aktif, deadline = plan_date tugas + N. Form Tugas Rutin punya `PointPicker` (bukti, CC, deadline per poin).
- **Uang dari tugas** (Dec 2026, SQL 070): `ws_fin_links` (1 aktivitas → 1 buku; 1 buku → banyak aktivitas; `ask` must/ask/off; `pocket_ids` batasan kantong). `ws_fin_info` memberi nama buku + NAMA kantong saja (tanpa saldo) ke anggota. `ws_task_fin_record` (security definer) mencatat `fin_transactions` atas nama pencatat lewat flag `eclub.ws_fin_pocket` di `fin_tx_guard`, plus salinan ringan di `ws_task_fin`; `ws_tasks.fin_state` none/recorded. `setTaskStatus`: mode must → redirect `?uang=1#uang` sebelum selesai; mode ask → selesai lalu ditanya; checklist auto-done (`afterTick`) juga diarahkan ke pertanyaan. UI: `src/components/team/task-money.tsx` (kartu tugas, `WsMoneyForm` di Pengaturan, `BookLinksForm` di Keuangan › Buku), `src/lib/ws-money.ts`. Selesai lewat WA tidak ditanya (kartu tetap muncul di tugas). Kartu "tabung untuk mimpi" pemilik disembunyikan bila pertanyaan uang aktif. Fitur `ws_money` (Gratis 0 = Plus pemilik buku).
- **Aktivitas Induk** (Dec 2026, SQL 059): table `ws_links` (child_id pk → parent_id, pending/active). Child owner: Pengaturan › "Laporkan ke aktivitas induk" (pick from own activities or paste parent invite link) → RPC `ws_link_request`; parent owner approves in tab "Tim di bawah" (`ws_link_decide`; auto-active when same owner). Leaders = parent owner/Pengelola, parent owner Plus (`ws_is_leader`, plan_features `ws_parent`). `ws_children` = cards (progress %, late, done this week, busiest); `/tim/[id]/bawah/[child]` read-only tasks (`ws_child_tasks`). `ws_goals.parent_goal_id`: `ws_goal_split` (leader) / `ws_goal_attach` (child manager); trigger sums child current_value into parent goal. Monday 07.00 WIB weekly summary in daily cron (`src/lib/team-weekly.ts`): bell + push to leaders; Pro AI leaders with WA opt-in get WA + short AI advice (not charged). On-demand "Saran AI untuk pimpinan" `/api/ai/tim` (ai_coach credits). Code: `src/lib/team-induk.ts`, `src/components/team/induk*.tsx`, `src/app/actions/team-induk.ts`.
- **ACC atasan** (Dec 2026, SQL 066): `workspaces.approval` off|all|some, `approvers uuid[]` (empty = owner + Pengelola), `approval_parent` (parent leaders may ACC); `ws_sections.approver_id` overrides per tahapan; `ws_tasks.need_approval` / `ws_repeats.need_approval` for mode "some". New status `review` (= Menunggu ACC) on ws_tasks + columns `review_at, submitted_by, reviewed_by, reviewed_at, review_note, review_count, review_reminded_at`. Trigger `ws_tasks_acc` (runs before ws_tasks_guard) turns done→review unless the actor is owner or an approver who isn't the assignee; service-role/WA completions also go to review. RPCs: `ws_acc_decide` (approve / return with note, notifies assignee), `ws_acc_notify` (bell to approvers, returns ids for push), `ws_acc_queue` (my "Perlu ACC" list: /today#acc + activity page), `ws_acc_remind` (daily cron, >2 days). Enabling needs owner Plus (plan_features `ws_approval`, Gratis 0). Routine streak ignores review until approved. Code: `src/app/actions/team-acc.ts`, `src/components/team/acc*.tsx`, `notifyAcc` in `src/lib/team-notify.ts`.
- **Moota payments** (code ready, paused):
  - Each order gets a unique code (+1 to 499 added to the price).
  - Webhook: `/api/payments/moota` checks an HMAC of the request, then calls `apply_bank_mutation`, which calls `fulfill_order`.
  - The signature header format has not been verified against Moota yet, so it needs a real test.
- **Super Admin** (`/admin`):
  - Ringkasan: stats and AI cost estimate.
  - Pengguna: change plan and role.
  - Course: CRUD, lessons, SEF step, grant access.
  - Pesanan: mark as paid or cancel.
  - Mentoring & Event: open slots, create events, see bookings/attendees.
  - Affiliate: payout requests and top affiliates.
  - Pengaturan (was Paket & Fitur): WhatsApp key status + test, QRIS upload, prices, payment mode, admin WA, bank accounts, affiliate rate / coupon % / hold days / months, renewal reminder days, daily WA cap, motivation toggle, plan limits.
  - Testimoni.
- **AI Companion** (gold ✨ button):
  - Streams replies through `/api/ai/chat`.
  - Remembers the last 10 messages.
  - With the member's consent (checkbox), it reads their profile, My Life, dreams, Wheel of Life, 8 Wheel results, and SEF position.
  - Daily quota from `plan_features.ai_messages` (Free 5, Plus 50).
  - Logs tokens in `ai_messages`.
  - The system prompt is in `src/lib/ai.ts`.
- **Manual payment** (current mode, `app_settings.payment_mode = manual`; Moota is on hold):
  - The order page shows QRIS (uploaded in Admin > Paket & Fitur, stored in the Supabase `assets` bucket), the bank accounts, and a green "Konfirmasi via WhatsApp" button. The button opens wa.me to `admin_whatsapp` with the order code, product, and amount.
  - The admin then clicks "Tandai lunas" in Admin > Pesanan.
  - WhatsApp messages at each transaction step (`src/lib/whatsapp.ts`):
    - order created: sent to the buyer and the admin
    - unpaid for more than 3 hours: reminder via the daily cron
    - paid: sent to the buyer
    - cancelled: sent to the buyer
  - Transaction messages only need a saved WhatsApp number; the daily-reminder opt-in is not required. The order page asks for the number if it is missing.
  - The bank accounts and admin WhatsApp number are stored in `app_settings`, never in the repo.
- **Keuangan (finance)** — `/keuangan`, migration 012 + 013:
  - Two wallets, Pribadi and Usaha (`fin_transactions`, balances via `fin_balances()`), so personal and business money never mix.
  - Floating "Catat" bottom sheet (`src/components/finance/quick-add.tsx`): Pengeluaran / Pemasukan / Pindah dana, emoji categories (`src/lib/finance.ts`), Hari ini / Kemarin / date, optional note.
  - Transfers: "Gaji diri sendiri" (business→personal) and "Tambah modal" (personal→business). A hint nudges owners who have not paid themselves this month.
  - Month summary, "Ke mana uang pergi?" top categories, history with two-tap delete, dashboard card.
  - Stage 2: `/keuangan/hpp` HPP calculator (free to use; saving products in `fin_products` is Plus-only, enforced by RLS) and `/keuangan/laba-rugi` profit & loss (Plus; free users see a blurred preview). P&L rules: revenue = penjualan/jasa/lain, HPP = bahan, cicilan and owner draws are shown "di luar laba rugi".
  - Not built yet (stage 3): balance sheet, cash-flow statement, budgets, AI reading the finances.
- **Affiliate + kupon** — `/affiliate`, `/admin/affiliate`, migration 013:
  - Only active Plus members (or staff) earn. Each gets `profiles.ref_code`, used both as the link `/?ref=CODE` and as a personal coupon code.
  - Link: middleware stores `eclub_ref` cookie (30 days); `signUp` puts it in user metadata; trigger `capture_referral` on `auth.users` fills `referrals`.
  - Coupon: on `/pesanan/[id]` the buyer enters a code (prefilled from the cookie); `apply_coupon` gives `coupon_discount`% off (default 10) and sets `orders.coupon_referrer`.
  - Commission: trigger `affiliate_on_paid` on orders → `affiliate_commissions` at `affiliate_rate`% (default 20) of the product price, coupon owner first, else the referrer (within `affiliate_months`, default 12). Withdrawable after `affiliate_hold_days` (default 7). No self-referral.
  - Payouts: `request_payout` in multiples of Rp100.000; admin transfers manually and clicks "Sudah ditransfer"/"Tolak". WhatsApp notices for new commission, payout request (admin) and result (member).
- **Mentoring 1-on-1** — `/mentoring`, admin `/admin/jadwal`: admin opens slots (several times per date, normal price + Plus price, meet link). Members pick a day/time and write what to discuss. Free slots confirm instantly; paid ones create an order (`orders.product='mentoring'`, `ref_id`=slot) and confirm when paid (trigger `orders_fulfill_items`). Meet link only visible to the confirmed booker.
- **Event & webinar** — `/event`: price + Plus price, capacity, meet link, recording link (visible to registrants and Plus). Same order flow (`product='event'`).
- **Kebiasaan & Syukur** — `/kebiasaan`: habit tracker with streaks and 7-day dots (`habits`, `habit_logs`; free 3 habits via `plan_features.habits`), gratitude journal with mood (`gratitude_entries`).
- **Sertifikat SEF** — `/sertifikat`: when every lesson of a SEF step is done, `claim_certificate` issues a certificate (`EC-XXXXXXXX`), printable landscape. Public check page `/cek-sertifikat`.
- **Komunitas** — `/komunitas`: circles Semua/Survive/Sustain/Scale Up/Spread Up, post types (Cerita, Kemenangan, Tanya, Insight), comments, "🔥 Semangat" likes, admin pin/delete, author name + Plus badge stamped by trigger, 10 posts/day limit.
- **UX**: mobile "Menu" button opens a grid of every page; thin top progress bar on link clicks (`nav-progress.tsx`) and an instant skeleton (`(app)/loading.tsx`); habit/like buttons react on press (`pending-button.tsx`).
- **Customer journey (migration 014)**: Cek Posisi (`/posisi`) -> Target Harian (`/target`: dream amount + years -> savings per day -> units per day per product from HPP/price, compared to 30-day business profit, add to Daily Action, course/mentoring recommendation for the SEF step). Free users can save 3 HPP products. Goal detail shows per-day amount with a link to `/target`.
- **Profile bio (014)**: WhatsApp, birth date, province + regency selects (`src/lib/regions.ts`, 38 provinces / 514 regencies from idn-area-data). Cron sends a birthday WhatsApp with the `birthday_promo` text (Admin > Pengaturan). Events have `regency` + `location`; ticking "kabari kota" in Admin > Mentoring & Event sends WhatsApp to members in that regency (`notifyEventCity`).
- **Onboarding `/lengkapi`**: right after signup (and after email confirmation) users fill WhatsApp, birth date, province, regency in one step, then go to Cek Posisi. Existing users with missing data are redirected there on any app page: the `(app)` layout redirects every non-admin with missing WA/birth date/regency to `/lengkapi` (mandatory, no skip; page lives outside the `(app)` group).
- **Kolaborasi (014)**: public in-house training / workshop / speaker / partner form on the landing page (`submit_inquiry`, anon, rate-limited) -> Admin > Kolaborasi, admin gets a WhatsApp.
- **Artikel (015)**: public `/artikel` + `/artikel/[slug]` (SEO, funnel CTA). Plus articles show a paywall; body only returned by `get_article()` to Plus/staff. Admin > Artikel for CRUD (simple text format: `## ` headings, `- ` bullets, `1. ` numbers).
- **Motivasi pagi**: `src/lib/motivation.ts` holds 365 lines, one per day of year (29 Feb repeats 28 Feb), looping yearly; sent as a phone push notification (Web Push) by the 07:00 cron and shown on the dashboard. The morning WA reminder was removed; WA is now transactional only (orders, birthday, renewal, mentoring/event).
- **Notifikasi HP (016)**: `src/lib/push.ts` (web-push). VAPID keys are generated on first use and stored in `push_secrets` (service role only), so no env var is needed. Mandatory onboarding step `/aktifkan-notifikasi` after `/lengkapi` (layout redirects non-admins with zero push_subscriptions; unsupported/denied/iPhone-not-installed may continue via cookie `eclub_push_skip`, 30 days, and get a dashboard reminder). Toggle also in Profile. iPhone needs Add to Home Screen + iOS 16.4+. Admin > Notifikasi: morning on/off + title, send now or schedule for a date's 07:00 run (audience all/Plus/free, province/regency), optional replace-morning. Send time is fixed at 07:00 WIB because Vercel Hobby allows one daily cron.
- **Logo dari admin**: Admin > Pengaturan > Logo EClub uploads `logo_url` (light bg), `logo_dark_url` (maroon bg), `icon_url` (square, favicon/PWA/manifest) to the `assets` bucket. `BrandProvider` in the root layout feeds `Logo`/`LogoMark`. Stable URL for emails: `/api/brand/logo?v=dark|light|icon` (302 to the uploaded file or the default).
- **Legal & SEO**: `/kebijakan-privasi`, `/syarat-ketentuan` (contact from admin_whatsapp setting), consent line on signup, `robots.ts`, `sitemap.ts` (includes articles).
- AI Companion button is hidden from members while ANTHROPIC_API_KEY is missing (admins still see it).
- **Landing page** (`src/app/page.tsx`, reordered 8 Dec 2026 "semua dalam satu genggaman"): hero (all-in-one + Plus per day) -> untuk siapa (6 personas, not only business) -> masalah (too many separate apps) -> #semua WOW grid from `src/lib/all-in-one.ts` (also feeds feature count; details toggle holds FEATURE_GROUPS) -> #terhubung personal-growth differentiation + dream chain -> #hemat price anchor (public price ranges + `perDayPrice(yearly)` vs `PARKIR_MOTOR`; uses after-coupon price when general coupon active, always says "dengan kupon") -> Pro AI -> harian highlights (`landing_highlights`) -> betah -> keuangan (+ Asisten Catat demo) -> Aktivitas -> karier (CV, Gaya Diri, 8 Wheel) -> Bisnisku/Etalase -> perangkat -> DreamCalc -> SEF -> 5 langkah -> kelas/mentoring -> events -> testimonials (real only) -> affiliate -> pricing + table -> FAQ -> CTA -> kolaborasi form. /paket Plus card shows the same per-day line.

- **WhatsApp (Fonnte), transactional only**: order created (buyer + admin), unpaid > 3 hours reminder, paid, cancelled, birthday promo, Plus renewal (`renewal_days`, default 7,3,1, plus day after expiry), mentoring/event reminders within 24h, affiliate notices, event city announcements. Sent by actions and the 07:00 cron (`/api/cron/daily`, cap `wa_daily_max`), logged in `notification_log`.
- **Order page (22 Nov)**: QRIS download button; bank accounts parsed from `app_settings.bank_accounts` (one per line "BANK number a.n. holder", `src/lib/banks.ts`) and shown per bank with a coloured bank badge and a copy button. Buyer always gets WA + email info on "Beli" (also when an unpaid order is reused); admin WA only for new orders.
- **Blasting (22 Nov, SQL 018)**: Admin > Blasting sends email (Resend batch API) or WhatsApp (Fonnte queue: many targets per request, `delay` "8-20" random, max 300 per blast) to a filtered audience. Filters: plan, age range, province/regency, joined within N days, inactive N days (auth last_sign_in_at), each test sudah/belum (from `assessment_results`, new test keys appear automatically), any course / a specific course started-completed-not, and "sudah/belum" for **every public table with a `user_id` column** (auto-discovered by `admin_blast_features`, labels in `FEATURE_LABELS` in `src/lib/blast.ts`, unknown tables fall back to the table name), plus "pending order". Consent: WA only to `wa_opt_in`, email skips `email_opt_out`; emails carry an HMAC unsubscribe link to `/berhenti-email`. `{nama}` personalises. Preview count, test send, history in `blasts`.
- **Asisten harian (22 Nov, SQL 021)**: Step 4 = Rencana income, Target (optional), `/rutinitas` (works + habits linked to dreams, required), Rekap. Step 5 is all optional/info: `/evaluasi` explains the daily/weekly/monthly rhythm, then the weekly form (`#mingguan`). `/today` = Laporan Harian (habit checklist, plans grouped by work with ✓ / Lanjut besok / Tutup, overdue list, tomorrow list, free limit 3 new plans/day counted by `created_at`). `/kebiasaan` = Jurnal Syukur only. Stats in `src/lib/assistant.ts` (`getAssistantStats`, closed items are not counted as failures), shown on Home (`AssistantHome`) and `/today`. Evening cron: personal reminder of unfinished plans/habits; on Sundays a Rapor Mingguan (% done + most-advanced dream). Affiliate page: one-time code change form.
- **Kantong keuangan (23 Nov, SQL 022)**: `/keuangan/kantong` manage pockets (bank/e-wallet shown as coloured initial badges from `src/lib/pockets.ts`, not official logos). Quick-add sheet picks pocket; "Pindah antar kantong" is Plus. Plus also gets 6-month chart + CSV export (`/api/keuangan/export?m=`). New users get 2 default pockets automatically (`getPockets`). Laporan Harian has a daily finance card (saldo pribadi/usaha, Catat, "Tidak ada transaksi"); Home AssistantHome shows both balances; evening cron also reminds unreported finance.
- **Tabungan mimpi (23 Nov, SQL 023)**: Catat sheet always shows a pocket row under Dompet; free users see locked BCA/BRI/Mandiri/DANA/ShopeePay chips (tap = Plus pop-up), Plus sees own pockets + "Tambahkan kantong lain". Pindah dana › "Tabung untuk mimpi" earmarks money in a pocket and adds to `dreams.saved_amount` (free: same pocket only). Spending beyond a pocket's free balance asks: for that dream (kind use) or other need → sacrificed dream's `saved_amount` drops (kind sacrifice). Transfers move earmarks along (release). Earmarks shown on Keuangan, Kantong, and dream detail.
- **Speed pass (23 Nov)**: `vercel.json` `regions: ["hnd1"]` (Tokyo, same as Supabase; default was US iad1, so every query crossed the Pacific). `src/lib/me.ts` `getMe()` = one auth check + one profile read per request (getProfile/getAccount/layout use it). Data loaders wrapped in React `cache()` (data.ts, finance-server, assistant, steps-server, income-server, disc/server). Dashboard and getDoneMap fetch everything in one `Promise.all`. Layout runs touch_last_seen + push check in parallel.
- **Admin > Pengaturan › Asisten harian (23 Nov)**: settings `pocket_teaser`, `work_ideas`, `habit_ideas`, `landing_highlights` (`src/lib/assistant-config.ts` has defaults). Checkout shows a big "Semua rekening atas nama …" banner when all bank lines share one holder.
- **Admin > Pengguna (22 Nov)**: search (name/email/WA), sort (newest, oldest, recently active, longest inactive, name, email, Plus first), pages of 50, "last active" (greatest of `last_seen_at` and last sign-in) with a green/gold/grey dot, Excel export (`/api/admin/users-export`, exceljs, follows search + sort), and **delete account** (super admin only, type the email to confirm, cannot delete self or another super admin; uses `auth.admin.deleteUser`, which cascades all the member's data including orders). Falls back to the old list until SQL 018 is run.
- **Evening pushes (22 Nov)**: `/api/cron/evening` at 19:00 WIB. Active 0-2 days and no daily action done today: rotating line from `EVENING` in `src/lib/nudges.ts` (50 lines). Inactive exactly 3, 5, 7, 14, 21, 30 days (then every 30 days up to 180): `WINBACK` lines. Max one evening push per person. Toggles `push_evening`, `push_winback` in Admin > Notifikasi.
- **Learn + Home (22 Nov)**: `/learn` opens with jump chips and swipeable rails (`src/components/rail.tsx`): Kelas SEF (sorted by step, locked ones greyed), Artikel, Event & webinar, Mentoring slots, then the full SEF course map below (`#peta`). Dashboard shows the nearest upcoming event card right under the greeting.
- **Affiliate journey (22 Nov)**: public preview pages `/kelas`, `/kelas/[slug]`, `/acara`, `/mentoring-1on1` (PublicShell, `JoinCta` with sticky mobile bar; events/slots read via service role with safe columns only). Middleware: guests on `/learn*`, `/event`, `/mentoring` are redirected to the preview twin, members on a preview URL go to the app twin; other protected pages go to `/masuk?next=`; `?next=` on `/masuk` or `/daftar` is stored in cookie `eclub_next` (1 day) and used after sign-in and at the end of onboarding (`/lengkapi`, `/aktifkan-notifikasi`); `?ref=` cookie is now also kept on redirects. Sharing: `ShareEarn` box (Plus: copy/WA link with `?ref=`, free: CTA) on course, event, article pages; "Link siap bagikan" picker on `/affiliate`; dashboard affiliate card; Plus purchase success CTA; nav label "Ajak Teman · Komisi". Terms at `/syarat-affiliate` (numbers from settings).
- **Auth extras**: forgot password (`/lupa-sandi`) and set new password (`/atur-sandi`).

## 6. Database migrations (run by Ridha in Supabase > SQL Editor)

All files are in `supabase/`. **Everything is run except `008_ai_companion.sql` and `018_blasting_users.sql`, `019_lesson_content_lock.sql`, `020_income_promo.sql`.**

| File | Content | Status |
|---|---|---|
| `schema.sql` | base tables, profiles, RLS | ✅ |
| `002_wheel_daily.sql` | wheel of life (legacy), daily actions | ✅ |
| `003_my_life.sql` | My Life | ✅ |
| `004_assessments_admin.sql` | assessments, admin RPCs (+ super admin SQL) | ✅ |
| `005_lms.sql` | courses, lessons, `can_watch`, `lesson_videos` | ✅ |
| `006_payments.sql` | orders, products, `fulfill_order`, `payment_events` | ✅ |
| `007_testimonials_sef.sql` | testimonials, `courses.sef_step` | ✅ |
| `008_ai_companion.sql` | AI chat log + quota | ⏳ **not run** (run together with setting `ANTHROPIC_API_KEY`) |
| `009_whatsapp.sql` | WA columns on profiles, `notification_log` | ✅ |
| `010_disc.sql` | DISC report unlocks | ✅ |
| `011_manual_payment.sql` | manual payment settings | ✅ |
| `012_finance.sql` | Keuangan wallets | ✅ |
| `013_growth_pack.sql` | HPP products, affiliate/coupons, mentoring, events, habits, gratitude, certificates, community, prices | ✅ |
| `014_journey_profile.sql` | profile bio, birthday promo, event city, kolaborasi form | ✅ |
| `015_event_courses_articles.sql` | Gathering event, 8 courses/44 lessons, articles | ✅ |
| `016_push.sql` | push subscriptions/secrets/broadcasts | ✅ |
| `017_service_role_grants.sql` | grants for service_role + default privileges | ✅ |
| `019_lesson_content_lock.sql` | locks `lessons.content` (paid reading material was readable via the public API); content now only via `lesson_content(lid)` RPC (staff or `can_watch`). App falls back to the old direct read until it is run. | ⏳ **not run yet** (added 22 Nov) |
| `020_income_promo.sql` | Peta Income table `income_profiles`, plan feature `income_reco` (Plus), 5 free "Bingung?" articles, RPC `promo_paid_count(since)` for honest promo quota. Without it: /income can't save, promo quota falls back to the "harga spesial" line. | ⏳ **not run yet** (added 22 Nov) |
| `023_dream_funds.sql` | `fin_dream_funds` ledger: money in a pocket earmarked for a dream (save +, use/sacrifice/release −). Needs 022. | ⏳ **not run yet** (added 23 Nov) |
| `024_workspaces.sql` | Ruang Kerja Tim stage 1: `profiles.username` (+ auto-generate trigger, `set_my_username`), `profiles.signup_source` ('invite'), `workspaces`, `workspace_members` (owner/admin/member, invited/active), `ws_tasks`, `ws_comments`, `notifications`, plus `ws_goals`/`ws_sprints` (stage 2, no UI yet). RPCs `ws_create`, `ws_invite`, `ws_respond`, `ws_join`, `ws_invite_info` (anon), `ws_people`, `my_ws_invites`, `ws_set_role`, `ws_remove`, `ws_notify`, `ws_member_cap`. Settings `team_max_monthly`/`team_max_yearly`. | ⏳ **not run yet** (added 26 Nov) |
| `025_workspace_pm.sql` | Ruang Kerja round 2: `ws_sections` (bagian/divisi), `ws_tasks` + `section_id`, `important`, `archived`, `result_state`/`result_amount`; tasks may go to invited (pending) members; declining an invite unassigns open tasks; new guard rules (only owner records results). Needs 024. | ✅ run (26 Nov) |
| `026_workspace_board.sql` | Ruang Kerja round 3: `ws_tasks.started_at` (papan "Dikerjakan"), `ws_tasks.repeat` (daily/weekly/monthly + trigger `ws_tasks_repeat` membuat tugas berikutnya saat selesai), `ws_task_items` (checklist; diubah pemilik/admin atau penanggung jawab via `ws_can_edit_task`), `ws_messages` (Diskusi tim). Needs 024+025. | ✅ run (26 Nov) |
| `027_workspace_editor.sql` | Peran **Editor** tim (nilai DB tetap `admin`): hanya pemilik yang mengangkat, target harus Plus aktif (`ws_user_plus`); `ws_is_manager` = pemilik atau Editor yang masih Plus (Plus habis → hak seperti anggota); `ws_people` + kolom `plus`. Needs 024-026. | ✅ run (27 Nov) |
| `028_workspace_collab.sql` | Ruang Kerja putaran 4: `ws_tasks.helpers uuid[]` (lebih dari 1 orang mengerjakan; boleh ubah status), `proof_link`/`proof_note` (bukti selesai), `workspaces.require_proof`, `ws_task_items.assignee_id/plan_date/done_at` (CC checklist ke Laporan Harian orang lain; yang di-CC hanya boleh mencentang), trigger pembersih saat anggota keluar, tugas berulang membawa rekan & CC. Needs 024-027. | ⏳ **not run yet** (added 27 Nov) |
| `029_fin_books.sql` | Keuangan bersama + catat pintar: `fin_books` (business/family), `fin_book_members` (owner/manager/recorder, `pocket_ids` null = semua kantong), `book_id` di `fin_pockets` & `fin_transactions` (diisi otomatis dari kantong oleh trigger `fin_tx_guard`), `fin_transactions.source` (manual/scan/chat), `fin_ai_usage` (kuota), RLS baru (`fin_can_pocket`, `fin_book_role`), `fin_pocket_balances()` dihitung dari semua pencatat, notifikasi lonceng saat anggota mencatat, RPC `fin_book_create/invite/respond/set_member/remove`, `fin_my_books`, `fin_book_people`. Usaha lama dipindah ke buku "Usaha saya". Plan features `fin_books` (gratis 1) & `fin_smart` (3/50 per hari). Nomor 028 dipakai fitur tim. Needs 022-024. | ⏳ **not run yet** (added 27 Nov) |
| `022_fin_pockets.sql` | Kantong keuangan: `fin_pockets` (wallet personal/business, type cash/bank/ewallet/other, provider key), `fin_transactions.pocket_id/to_pocket_id` (transfer within one wallet allowed between different pockets), default pockets + backfill for existing users, RPC `fin_pocket_balances()`, `fin_checks` ("tidak ada transaksi hari ini"), plan feature `fin_pockets` free 2. App falls back to old 2-wallet mode until run. | ⏳ **not run yet** (added 23 Nov) |
| `021_daily_assistant.sql` | Asisten harian: table `works` (pekerjaan/aktivitas → dream), `habits.dream_id`, `daily_actions` status open/done/closed + `work_id`, `origin_date`, `followups`, `closed_at`; plan feature `daily_action` free 3/day; `profiles.ref_code_changed` + RPC `set_my_ref_code` (Plus, once, only if unused, unique). App falls back gracefully until run. | ⏳ **not run yet** (added 22 Nov) |
| `018_blasting_users.sql` | `blasts` history, `profiles.email_opt_out`, RPCs `admin_blast_features/feature_users/tests/courses`; `profiles.last_seen_at` + `touch_last_seen()` (called by the app layout), `admin_users(search, sort, dir, lim, off)` | ⏳ **not run yet** (added 22 Nov) |
| `052_ws_pengelola.sql` | Peran **Pengelola** Aktivitas (dulu Editor, DB tetap `admin`): `ws_admin_ok` = Plus sendiri ATAU pemilik Plus, jadi pemilik Plus bisa mengangkat akun gratis (asisten); `ws_people.plus` = bisa jadi Pengelola. `delete_requested_by/at` di ws_tasks, ws_sections, ws_goals; hapus tugas/tahapan + batalkan target hanya pemilik (policy + trigger `ws_goals_drop_guard`), Pengelola minta izin (actions `deleteOrAsk`/`decideDelete`). | ⏳ belum |

New migrations go in `supabase/018_*.sql` and onward. Every migration must include explicit `GRANT` statements (to `authenticated`, `anon` where needed, and `service_role`), because "Grant API access" was unchecked when the project was created. Seed inserts should be idempotent (`on conflict do nothing`).

**Security model:**
- RLS is enabled on every table.
- Column-level grants on `profiles`, so users cannot change their own role or plan.
- Admin operations go through `SECURITY DEFINER` RPCs that check `is_staff()` (`require_admin`, `admin_*`).
- Orders cannot be marked paid by the buyer; only admin or webhook.
- `is_staff()` and `has_plus()` helpers.

## 7. Status before launch

See **section 0** ("Still waiting on Ridha"). Already done: domain + DNS, Supabase URLs, Resend SMTP + templates, Fonnte WhatsApp, phone push, Mutasiku QRIS automatic payment (test paid 8 Dec), Pro AI with Anthropic key (`AI_FEATURES=on`), logos, legal pages, DISC rewritten in EClub wording.

## 8. Known limits and backlog

**Known limits:**
- Morning push is fixed at 07:00 WIB (Vercel Hobby allows one daily cron; Pro allows more).
- iPhone push only works after "Add to Home Screen" on iOS 16.4+. Incognito and some browsers cannot receive push; those users may skip the step (cookie, 30 days).
- The SEF level lock for courses is enforced in the app only, not the database.
- The 8 Wheel Entrepreneur and Cek Posisi are EClub drafts, not validated instruments.
- Unlisted YouTube videos can be shared by anyone who has the link.
- Supabase free tier pauses after ~7 days with no activity (not an issue once live) and has no daily backups (covered by our own nightly encrypted backup, `docs/BACKUP.md`); consider Supabase Pro once revenue starts.

**Backlog ideas:** payment gateway; AI Companion activation; finance stage 3 (balance sheet, cash flow, budget, AI reading finances); show the member's Cek Posisi result to the mentor; Revenue Streams tool; DB-level SEF lock; Bunny Stream if videos leak.

## 9. Developer conventions

- `npm run dev` / `npm run build` / `npx eslint src` / `npx tsc --noEmit`. Make sure the build passes before pushing. If TypeScript complains about missing routes after moving pages, `rm -rf .next/types`.
- Copy `.env.example` to `.env.local`. Without it, the app runs in demo mode (sample data, writes blocked), which is useful for screenshots.
- Since December every change goes through a **pull request** that Ridha merges; Vercel deploys `main` automatically. Run `npx tsc --noEmit` and `npm run build` before opening the PR.
- All UI text is in Indonesian, addressing the user as "Anda".
- Never commit secrets or personal data. Never invent testimonials or other content Ridha has not approved.
- Settings live in `app_settings` (read with `getSettings()`, saved via `admin_set_setting` RPC).
- Commit messages end with the session's attribution lines.

## 10. Continuing in a new Claude account

**What Ridha does (one time), click by click:**
1. Open https://claude.ai, sign in to the new account, subscribe to **Pro or Max** (Claude Code needs a paid plan).
2. Open https://claude.ai/code. When asked, click **Connect GitHub** and sign in as `bryanerfandawork` (the repo owner). Click **Install** for the Claude GitHub App and choose the repo `eclub` (or "All repositories").
3. If the new Claude account uses a **different GitHub login**, first add it as a collaborator: on GitHub open `github.com/bryanerfandawork/eclub` > **Settings** > **Collaborators** > **Add people** > type the new username > **Write** access. The new GitHub user accepts the email invitation.
4. Create a new **project** (or session) and pick the repo `bryanerfandawork/eclub`.
5. In the project settings, paste the **project instructions** below into the "instructions" box.
6. Start the first chat by pasting the **starter prompt** below.
7. Optional: upload the zip "paket-pindah-akun" (marketing, user guide, pitch deck sources) to the project files when you want those updated.

Nothing else moves: Vercel, Supabase, Rumahweb, Resend, Fonnte, Mutasiku, Google Cloud and Anthropic Console stay on the existing accounts. Claude only needs the GitHub repo; Ridha keeps doing the clicks inside Vercel/Supabase (merge PR, run SQL, env vars) when asked.

**Project instructions (paste as is):**

```
Aturan tetap dari Ridha:
1. Setiap ada update fitur atau perubahan apa pun, selalu cek dan perbarui juga halaman depan (landing) supaya tetap high-conversion sales, dengan fitur unggulan ditonjolkan. Sinkronkan perubahan ke semua fitur lain yang terkait (Paket, FAQ, Pusat Informasi, panduan, tur, dll) supaya tidak ada yang tumpang tindih. Fokus pada kemudahan pengguna dan membuat pengguna ketagihan membuka aplikasi.
2. Setiap diskusi yang menghasilkan keputusan fitur, langsung tentukan dan atur pembagiannya untuk Gratis, Plus, dan Pro AI (prinsip: Gratis simpel dan terbatas, Plus luar biasa, member Gratis tetap melihat apa yang ditawarkan Plus).
3. Balas dalam bahasa Indonesia yang sangat sederhana, langkah demi langkah, sebutkan tombol yang diklik dan beri link langsung (saya sering pakai HP).
4. Kamu yang menentukan urutan kerja dan lanjut sendiri. Berhenti hanya kalau butuh tangan saya: merge PR, menjalankan SQL di Supabase, isi kunci di Vercel, daftar layanan.
5. Jangan pernah minta kunci rahasia di chat. Repo publik: jangan commit kunci, email, nomor rekening, atau data pribadi.
6. Semua fitur harus saling terhubung, tidak boleh ada fitur yang berdiri sendiri atau tumpang tindih.
7. Hemat kredit.
```

**Starter prompt (paste as is):**

```
Halo Claude. Saya Ridha, pemilik EClub (www.eclub.co.id), platform "Personal Growth Companion". Aplikasinya sudah live. Kodenya di repo GitHub bryanerfandawork/eclub.

Sebelum mengerjakan apa pun, baca dulu docs/HANDOFF.md di repo itu, mulai dari bagian 0 (Current status), lalu bagian fitur bertanggal di akhir dokumen. Itu rangkuman lengkap: produk, aturan saya, pembagian Gratis/Plus/Pro AI, akun, SQL yang sudah dijalankan, dan yang masih tertunda.

Cara kerja kita: setiap perubahan lewat Pull Request, saya yang merge, lalu kalau ada file SQL saya jalankan di Supabase setelah merge. Berikan link PR, link raw file SQL, dan link SQL editor Supabase.

Setelah membaca, simpan hal penting ke memori proyek, lalu ringkas dalam 5 poin apa yang kamu pahami dan apa langkah berikutnya yang kamu sarankan.
```

## Peta Income & promo harga (22 Nov)
- `/income` (src/lib/income.ts, income-server.ts, app/(app)/income): minat/hobi/bakat/passion chips, sumber income (active/massive/passive), pengeluaran (default + petunjuk dari Keuangan 30 hari), rencana massive income, ringkasan langsung (posisi SEF: active=Survive·Sustain, massive=Sustain·Scale Up, passive=Spread Up), sinkron mimpi (kebutuhan/bln, selisih, berapa bulan lebih cepat). Rekomendasi rule-based (DISC + tag) khusus Plus (`income_reco`), free melihat teaser blur. Artikel "Bingung?" -> CTA "Isi sekarang" ke `/income#bagian`.
- Promo harga Plus: Admin > Paket > "Promo harga Plus". Mode none (kalimat harga spesial), date (hitung mundur sampai 23.59 WIB), quota (X pembeli pertama, dihitung dari order Plus lunas sejak tanggal mulai). Komponen `PromoBadge` di /paket, /beli/plus, landing, halaman pesanan Plus. Hilang otomatis saat habis.

## Perjalanan 5 Langkah (22 Nov)
- Urutan: 1 Mimpi → 2 Kondisi Saat Ini → 3 Potensi Diri → 4 Action Plan → 5 Evaluasi Berkala (berulang). Definisi di `src/lib/steps.ts`, status dihitung di `src/lib/steps-server.ts` (`getJourney`).
- Home: `JourneyCard` (5 langkah + progres + tombol "langkah berikutnya") menggantikan kartu "Mulai di sini" dan kartu SEF lama. Kartu "Uang & rencana" menyatukan Peta Income, Keuangan, Target Harian.
- `/journey` = hub 5 langkah. `StepBar` (di app-shell) menampilkan "Langkah X dari 5" + pintasan di setiap fitur. Menu samping & menu HP dikelompokkan per langkah.
- `/potensi` baru: minat-bakat-passion-hobi (dipindah dari Peta Income), Personal SWOT (pilihan cepat + strategi otomatis), Peta Aset (finansial, sosial, diri, fisik). Disimpan di `income_profiles` (kolom swot, assets, situation di SQL 020). Peta Income kini punya "Kesibukan Anda sekarang".
- Tes DISC tampil sebagai "Tes Gaya Diri" (route `/gaya-diri`, `/disc` redirect). Faktor tampil sebagai Daya Dorong/Pikat/Tahan/Cermat (`FACTOR_LABEL`). Kunci internal & tabel tetap `disc`.

## Perbaikan alur setelah uji coba Ridha (22 Nov malam)
- Tombol Lanjut (`StepNext` di `src/components/step-bar.tsx`, logika `nextFrom` di `src/lib/steps.ts`): terkunci sampai isian wajib di halaman itu selesai (status dari `/api/journey`), isian yang terlewat diselesaikan dulu, lalu maju; setelah langkah 4 → `/rekap` → `/evaluasi`.
- Simpan otomatis (`src/components/autosave.tsx`) di Peta Income & Potensi Diri; pesan merah bila gagal (mis. SQL 020 belum dijalankan).
- Langkah 4 punya halaman sendiri `/rencana` (mode "rencana" dari Peta Income). `/income` = langkah 2 saja; hasil muncul setelah 3 isian lengkap.
- Rekomendasi (kelas, ide income Plus, bacaan, mentoring) hanya di `/rekap`. Rekomendasi di Peta Income & Target Harian dihapus.
- `/evaluasi`: evaluasi mingguan (disimpan di `assessment_results` key `weekly_review`, tanpa SQL baru).
- Mimpi pertama → `?pertama=1` menampilkan ajakan tambah mimpi / Plus. Mimpi tanpa angka bisa diberi target belakangan (`setDreamTarget`).
- WA sapaan sekali setelah nomor WA disimpan (`notifyWelcome`, dicatat di `notification_log` kind `wa_welcome`).
- Member baru setelah /lengkapi diarahkan ke /dashboard (kartu 5 langkah), bukan langsung /posisi.

## Ruang Kerja Tim, Tahap 1 (26 Nov, SQL 024)

- `/tim`: undangan masuk (terima/tolak), daftar ruang kerja, buat baru (Plus/admin saja), username saya, pemberitahuan. `/tim/[id]`: tab Tugas (semua/saya, hari ini & tertunda, akan datang, selesai; status tim per orang), Anggota (undang via username, link undangan `/gabung/[code]` + WA, ubah peran, keluarkan, keluar), Pengaturan (pemilik: nama, jenis Perusahaan/Project + tanggal selesai, arsip). `/tim/[id]/tugas/[taskId]`: detail, selesai/lanjut besok/tutup, komentar, edit (pemilik/admin).
- Peran: Pemilik (semua), Admin (buat & bagi tugas, undang), Anggota (kerjakan tugas sendiri + komentar). Dijaga di database (RLS + trigger `ws_tasks_guard`). Pemilik tim tidak bisa melihat data pribadi anggota.
- Batas anggota per ruang kerja (selain pemilik): Plus bulanan 5, tahunan 15 (Admin > Paket). "Tahunan" = plan berakhir > 45 hari lagi / tanpa tanggal / admin. Kalau Plus pemilik habis: ruang kerja hanya bisa dilihat (tidak bisa tambah tugas/undang).
- Tugas tim muncul di `/today` sebagai grup "Pekerjaan Tim" (tabel terpisah `ws_tasks`, jadi tidak dihitung di batas 3 rencana/hari) dan kartu kecil di Home. "Lanjut besok" menggeser `plan_date`.
- Pemberitahuan: lonceng di aplikasi (`notifications`, badge di menu "Ruang Kerja Tim" / ikon lonceng di header HP) + web push (`src/lib/team-notify.ts`, dikirim via `after()`). Untuk: undangan, undangan diterima/gabung via link, tugas baru/dipindah, selesai, lanjut besok, komentar.
- Daftar dari link undangan: `signUp` menambah metadata `via_invite` bila cookie `eclub_next` = `/gabung/...`; `ws_join` lalu mengisi `profiles.signup_source='invite'`. Onboarding tetap /lengkapi + notifikasi (teks khusus tim), lalu kembali ke `/gabung`. Selama `signup_source='invite'` dan belum punya mimpi: menu sederhana (`simpleSidebarNav`), Home = `WorkHome` (target harian & ruang kerja + kartu "Di sini juga bisa bantu Anda menyusun masa depan lho" ke /journey), `/today` tanpa kebiasaan/keuangan. Setelah menulis mimpi pertama, semua kembali normal.
- Menu "Ruang Kerja Tim" hanya tampil bila punya/diundang ke ruang kerja, atau Plus/admin.
- Tahap 2 (belum): goal ruang kerja + sprint harian/mingguan/bulanan + progres %. Tahap 3: rapor tim otomatis, tugas berulang, lampiran.

### Putaran 2 (26 Nov, SQL 025), dari uji coba Ridha
- Susunan: Ruang kerja (opsional dikaitkan ke mimpi pemilik, hanya pemilik yang melihat) → Bagian/divisi (saran Marketing, Produksi, …; boleh tanpa bagian = "Umum") → Tugas (penanggung jawab, mulai, deadline, Penting, target).
- Tab: Anggota → Tugas → Progres → Pengaturan. Ruang kerja baru langsung ke Anggota dengan kartu "Langkah awal" (undang, buat bagian, bagi tugas). Anggota yang belum menerima undangan tetap tampil & bisa diberi tugas (tugas muncul setelah ia menerima; ditolak = tugas terbuka jadi tanpa penanggung jawab).
- Terlambat (jadwal/tenggat lewat, belum selesai) ditandai merah. Pemilik/admin dapat daftar "Perlu tindakan" (Selesai / Jadwal ulang ke tanggal / Batal) di tab Progres, di Laporan Harian (`#tim-tindakan`, lintas ruang kerja via `getManagedAlerts`) dan peringatan di kartu Home.
- Progres: rapor Minggu ini / Bulan ini / Semua (% selesai, berjalan, terlambat, batal), per bagian, per orang, Target tim (`ws_goals`: angka capaian manual atau % tugas terkait), dan "Hasil kerja untuk mimpi".
- Arsip tugas: per tugas atau "Arsipkan semua yang selesai & batal"; status tetap, tetap dihitung di Progres, filter "Arsip".
- Hasil tugas (pemilik): setelah selesai, "Hasil pekerjaan ini menambah tabungan mimpi?" → nominal, kantong, mimpi, opsional dicatat sebagai uang masuk; memakai `fin_dream_funds` (kind save) + `dreams.saved_amount`. Atau "Tidak, lewati".
- Mudah ditemukan: `TeamCard` di Home & /rutinitas (ringkasan tugas hari ini, terlambat, chip ruang kerja; ajakan untuk Plus yang belum punya), menu bawah HP "Learn" diganti "Tim" bila sudah tergabung, menu kiri "Ruang Kerja Tim", lonceng.
- **Revisi 26 Nov (tanpa SQL baru):** level 2 bukan "bagian/divisi" tapi **Tahapan** (milestone ala WBS: Project → Tahapan → Tugas → Checklist; mis. "Melengkapi dokumen", "Pengerjaan orderan"), tetap tabel `ws_sections`. Tugas wajib punya tahapan, penanggung jawab, dan deadline (dicek di `needed()` di actions/team.ts; tugas lama tampil di "Tanpa tahapan"). Form tambah tugas ada di dalam setiap kartu tahapan; kartu "+ Tahapan" di bawah dengan contoh sesuai jenis (project/perusahaan).

### Putaran 3 (26 Nov, SQL 026): ala papan tugas + obrolan tim, tetap sederhana
- Level 2 namanya ikut jenis: Project → **Tahapan**, Perusahaan → **Area kerja** (`levelName()` di lib/team.ts). Saran area kerja: Pengerjaan orderan, Promosi & konten, Pengadaan bahan, Pengiriman, Administrasi & keuangan, Rutin harian.
- Tab Tugas punya 2 tampilan: "Daftar per Tahapan/Area" dan **Papan** (`?v=papan`: Belum mulai / Dikerjakan / Selesai, tombol Mulai kerjakan & Selesai, filter Tugas saya).
- **Checklist** di halaman tugas (tambah banyak sekaligus per baris, centang, hapus; x/y tampil di baris tugas).
- **Tugas berulang** (Sekali saja / Setiap hari / minggu / bulan, hanya pemilik/admin): saat ditandai selesai, database otomatis membuat tugas berikutnya + menyalin checklist (belum dicentang).
- Tab **Diskusi**: obrolan satu ruang kerja, anggota aktif dapat notifikasi; pesan bisa dihapus penulisnya atau pemilik/admin.
- Semua fitur tersembunyi/aman bila SQL 026 belum dijalankan.

### Putaran 4 (27 Nov, SQL 028): kolaborasi
- **Lebih dari 1 orang per tugas**: penanggung jawab utama + "Ikut mengerjakan" (checkbox). Tugas muncul di Laporan Harian semua orang itu; mereka bisa mulai/selesai/lanjut besok. Label "Budi +2".
- **Bukti selesai**: form "Bukti pekerjaan selesai" (link + rangkuman) di halaman tugas. Pemilik bisa mewajibkan di Pengaturan ("Wajib isi bukti"); centang cepat dari daftar/papan/Laporan Harian lalu diarahkan ke halaman tugas untuk isi bukti. Bukti ikut di notifikasi.
- **@mention** di komentar tugas dan Diskusi: chip "Sebut: @nama", orang yang disebut dapat notifikasi khusus "🔔 … menyebut Anda" (web push). Notifikasi selesai → pembuat tugas, pemilik, dan rekan kerja.
- **CC checklist**: tiap langkah checklist bisa di-CC ke anggota + tanggal → tampil di Laporan Harian orang itu ("📋 Langkah yang di-CC ke Anda"), bisa dicentang di sana. Tetap bagian Pekerjaan Tim (tidak masuk rencana pribadi / batas gratis).
- **Kalender** (`?v=kalender&cal=minggu|bulan|tahun&d=`): warna = jumlah tugas berjalan (mulai→deadline), ⏰ = deadline, merah = ada yang terlambat; filter Tugas saya.

## Keuangan pintar & bersama (27 Nov, SQL 029)
- **Buku keuangan** (`/keuangan/buku`): Pribadi tetap rahasia (bukan buku, `book_id` null). Usaha bisa lebih dari 1 (gratis 1, Plus tanpa batas), buku Keluarga (Plus). Pemilik Plus mengajak lewat username: **Pengelola** (pasangan/partner: lihat & catat semua, tambah kantong) atau **Pencatat** (staf keuangan: hanya kantong yang diizinkan atau semua). Yang diajak boleh akun gratis, maks 10 per buku. Catatan anggota masuk lonceng pemilik/pengelola. Buku usaha bisa dihubungkan ke Ruang Kerja perusahaan (chip di halaman tim → keuangan usaha).
- `/keuangan?b=<id>` membuka satu buku (riwayat "oleh <nama>", 📸/💬 untuk sumber). `w=business` lama → buku usaha pertama. Ringkasan pakai `setSummary/setEffect` (berbasis kumpulan kantong). Laba rugi & ekspor per buku (`?b=`). Kantong dikelompokkan per buku. Home/Hari ini/dashboard = Pribadi + usaha milik sendiri (`ownIds`); buku keluarga & buku orang lain tampil sebagai chip di Laporan Harian.
- Kantong di buku selalu atas nama pemilik (dihitung ke batas kantong pemilik). Tabungan mimpi hanya di kantong milik sendiri. Pindah antar buku hanya pemilik/pengelola.
- **Catat pintar** (lembar Catat): "Foto nota" (foto diperkecil di HP, dibaca Claude `AI_MODEL` dengan structured output, `/api/keuangan/pintar`) dan "Ketik saja" (pembaca kalimat tanpa AI `src/lib/fin-parse.ts`, gratis tanpa batas; AI dipakai hanya bila kalimat belum terbaca). Hasil mengisi lembar Catat, pengguna cek lalu Simpan; beberapa transaksi diantre. Kuota AI `fin_smart` per hari (gratis 3, Plus 50). Foto nota butuh `ANTHROPIC_API_KEY` di Vercel; tanpa itu tombolnya tampil "segera aktif" dan "Ketik saja" tetap jalan.
- Kategori baru: pribadi (pakaian, perawatan diri, perlengkapan rumah, kebutuhan anak, langganan, servis kendaraan, asuransi, hadiah & kondangan), usaha (kemasan, perbaikan, ATK, konsumsi, aplikasi, komisi, biaya bank). "Listrik & air" usaha kini "Listrik, air & internet".

### Keuangan project (29 Nov, SQL 033) — hanya pemilik
- Ruang kerja jenis **Project** punya tab **Keuangan** (hanya pemilik; anggota tidak melihat angka). Tabel `ws_deals` (klien: instansi/klien/kolaborator, PIC, WA `62…`, nilai, perkiraan dibayar, template pengingat, `work_done_at`, `closed_at`, `dreams_saved_at`), `ws_deal_costs` (biaya; bila dipilih kantong → `fin_transactions` out), `ws_deal_payments` (DP/pelunasan → `fin_transactions` in ke kantong), `ws_deal_dreams` (pembagian laba ke >1 mimpi, total = laba bersih). RLS: `ws_is_owner(workspace_id)`.
- Laba bersih = nilai − biaya. Status: belum / sebagian / lunas. Project tetap "berjalan" sampai pemilik klik **Konfirmasi selesai** (setelah lunas). Semua tugas selesai tapi belum lunas → banner + tombol pengingat.
- Saran pembagian mimpi (`suggestSplit` di lib/project-money.ts): dana darurat > tenggat terdekat > pengembangan diri (Pendidikan/Karier/Bisnis), dibatasi kekurangan dana tiap mimpi. Setelah lunas: "Sisihkan ke mimpi" → `fin_dream_funds` (save) + `dreams.saved_amount`.
- **Ingatkan pembayaran**: pesan sopan otomatis (atau template sendiri dengan {pic} {klien} {project} {sisa} {total} {jatuh_tempo} {nama}) → `wa.me/62…?text=`; `reminded_at` dicatat.
- Chip status bayar di kepala halaman & kartu di /tim.
- **Satu sumber data (29 Nov):** project = Ruang Kerja jenis Project. Bisa dibuat/dilihat dari **Keuangan › Project & piutang** (`/keuangan/project`, satu form `CreateWorkspaceForm` + action `createWorkspace` yang juga dipakai di menu Tim; untuk Project ikut menyimpan nilai & klien ke `ws_deals`), dari Ruang Kerja (tab Keuangan), dan dihubungkan dari **Kesibukan** di Kondisi (`Source.ws` di Peta Income, tampil ringkasan nilai/laba/status atau buku usaha). Piutang project (`getProjectDue`) masuk Kekayaan Bersih & laporan; project yang lewat perkiraan bayar/tanggal selesai muncul di Laporan Harian pemilik. Tumpang tindih dihapus: untuk Project, "hasil tugas → mimpi" & "kaitkan ke mimpi" diganti pembagian laba di tab Keuangan (fitur lama tetap untuk Perusahaan).

## Aktivitas (1 Des, SQL 038)
- Menu "Tim" diganti **Aktivitas** (URL tetap `/tim`). Ruang kerja bisa berjenis `company`, `project`, atau `activity` (kolom baru `icon`, `act_type`, `kind_label`, `level_label`).
- Jenis siap pakai di `src/lib/activity.ts` (`ACT_PRESETS`): Kuliah (Mata kuliah), Komunitas (Program), Pengajian (Agenda), Organisasi (Divisi), Keluarga (Urusan), plus **Buat sendiri** (nama jenis, nama bagian, ikon pilihan). Tiap jenis punya contoh bagian, bagian awal opsional, dan saran fitur.
- Satu form: `CreateWorkspaceForm` + action `createWorkspace` (RPC `ws_create` dengan parameter baru; bila 038 belum jalan, Perusahaan/Project tetap dibuat lewat fungsi lama). `activitiesReady()` menyembunyikan jenis baru sebelum SQL 038.
- Terhubung: aktivitas bisa dikaitkan ke mimpi (seperti Perusahaan), dihubungkan ke buku keuangan/uang titipan (kas, iuran, infaq) lewat `WsFinanceLink` & Keuangan › Buku, dan ke baris Kesibukan di Kondisi (mahasiswa → Kuliah, rumah tangga → Keluarga). Tugasnya tetap muncul di Laporan Harian (grup "Tugas Aktivitas"). Keuangan project tetap khusus Project.
- Helper tampilan: `wsIcon`, `wsKindLabel`, `levelName(ws)`, `levelEx`, `taskEx`, `levelIdeas`, `hasEnd/hasDream/hasBook`.
- **Project gratis (SQL 040):** akun gratis boleh membuat Project sebanyak kolom Gratis fitur `team_workspace` di Admin > Paket (default 1, dihitung dari aktivitas milik sendiri yang belum diarsipkan). Jenis lain tetap Plus. `workspaces.free_slot` menandai jatah gratis; `ws_owner_active` menganggapnya aktif (tugas & undangan jalan), `ws_member_cap` memakai `team_max_free` (default 1), trigger `ws_free_guard` mencegah ganti jenis / buka arsip melebihi batas. App: `getCreateAllowance()`; form menampilkan jenis Plus dengan 🔒 dan ajakan upgrade.
- **Course hanya tampil bila siap (SQL 043):** course boleh Terbit hanya jika punya lesson dan semua lesson sudah ada video (`missingVideos()` di `actions/lms.ts`). Simpan Terbit saat belum lengkap → tersimpan Draf + pesan; lesson tanpa video di course Terbit (baru/hapus video) → course otomatis kembali Draf. Semua tampilan member memakai `listCourses()` (status published, plus RLS), jadi Learn, /kelas, Cek Posisi, Home, rekap, sitemap ikut. Admin > Course menampilkan "Video x/y lesson". SQL 043 menjadikan Draf semua course yang belum lengkap videonya.

## Tampilan Sederhana akun Gratis (11 Des, tanpa SQL)
- Ridha: orang awam merasa aplikasi rumit. Akun Gratis (bukan admin, bukan member undangan "simple") kini melihat menu dasar saja: `liteSidebarNav` / `liteMobileNav(member)` di `src/components/nav-config.ts`. HP: Mimpi, Keuangan, Hari ini, Belajar, Profil (Belajar diganti Aktivitas bila tergabung/diundang ke Aktivitas).
- `isLite()` di `src/lib/lite.ts` (plan free & bukan admin & bukan team.simple). Trial Plus = plan "plus" → otomatis tampilan lengkap.
- Disembunyikan untuk lite: tombol AI melayang, ikon Bisnisku, kartu Bisnisku/Rapor/WA/ProTeaser di Hari ini (diganti 1 kartu kecil "Mau lebih lengkap?" bila kartu Trial tidak tampil), kartu Bisnisku/Tes Gaya Diri/8 Wheel/ajakan affiliate di Home. Halaman tetap bisa dibuka lewat URL / 5 Langkah.
- Pintu upsell tunggal: `/fitur-plus` (tombol emas "Lihat fitur Plus" di sidebar + kartu atas Menu HP). Jaga sinkron dengan sidebarNav, landing, Paket.
- Landing (hero, Langkah 1, kartu Free/Plus, FAQ "Kenapa menu di akun gratis lebih sedikit?") + Paket ikut diperbarui.

## Bukti ke Google Drive (11 Des, SQL 063)
- File disimpan di **Google Drive member sendiri** (folder "EClub Bukti"), EClub hanya menyimpan link. Scope OAuth hanya `drive.file` (EClub hanya melihat file yang diupload lewat EClub). Token Google Identity Services di memori browser saja, tidak disimpan di server.
- Komponen `DriveField` (`src/components/drive-field.tsx`) + `src/lib/drive.ts`: tombol "Upload ke Google Drive" (multipart upload ke Drive API, foto besar diperkecil, izin "siapa pun yang punya link bisa melihat" supaya tim/pengelola buku bisa membuka) + selalu bisa tempel link manual. Config dari `/api/drive/config`.
- Client ID: Admin > Paket > Pengaturan `google_drive_client_id` (atau env `NEXT_PUBLIC_GOOGLE_CLIENT_ID`). Kosong = hanya tempel link. Google Cloud: OAuth client Web, Authorized JavaScript origins `https://www.eclub.co.id` (+ `https://eclub-five.vercel.app`), Google Drive API Enabled, scope drive.file di consent screen.
- Gating: fitur `drive_upload` di tabel Paket (default Gratis & Plus tanpa batas; Gratis 0 = khusus Plus). Tempel link selalu gratis.
- Keuangan: kolom `fin_transactions.proof_url` (SQL 063). Lembar Catat (+ Lampirkan bukti), Simpan semua (bukti ikut ke semua baris), Riwayat 📎 (`TxProof`, action `setTxProof`, juga untuk talangan). Foto nota AI: foto terakhir (`setLastReceipt`, 15 menit) bisa langsung "Simpan foto nota ini ke Drive".
- Aktivitas: memakai kolom lama `ws_tasks.proof_link` (SQL 028) di `DoneForm`; daftar tugas menampilkan 📎 untuk tugas selesai yang ada buktinya.

### Checklist bergrup di tugas (11 Des, SQL 065)
- `ws_task_items.is_heading` = judul grup (poin sesudahnya ikut grup itu sampai judul berikutnya). Helper `src/lib/checklist.ts` (`isHead`, `groupItems`, `checkable`, `toLine`). Teks `# Judul` (pagar + spasi) di template & Tugas Rutin otomatis jadi judul grup lewat trigger `ws_items_guard` saat insert; sebelum SQL 065, teks `# ...` tetap tampil sebagai judul (fallback).
- Halaman tugas: "+ Poin" / "+ Judul grup", "+ Poin di <grup>" (disisipkan di akhir grup, urutan dirapikan), progres per grup, tombol "Atur" per poin = CC ke anggota + deadline (`plan_date`, kini boleh tanpa CC).
- Selesai otomatis: trigger `ws_items_autodone` menandai tugas selesai saat poin terakhir dicentang (kecuali aktivitas wajib bukti & bukti kosong → diarahkan ke isian bukti). `setTaskStatus` menolak "selesai" bila masih ada poin belum dicentang (redirect `?belum=N#checklist`); WA "selesai" juga.
- Poin ber-CC tampil di Hari ini orangnya (deadline ≤ 3 hari lagi atau tanpa deadline; terlambat merah), ikut di ringkasan pagi WA (bisa "selesai N"), dan cron harian mengirim lonceng + push "⏰ N poin checklist deadline hari ini".
## Akun baru dari link undangan otomatis jadi anggota (11 Des, tanpa SQL)
- Undang lewat username tetap menunggu diterima (keputusan Ridha).
- Daftar akun baru dari link `/gabung/<kode>`: kode disimpan di `user_metadata.invite_code` saat daftar (email & Google), lalu `autoJoinInvite` (src/lib/invite-join.ts) memanggil `ws_join` setelah sesi ada (signUp dgn sesi, callback verifikasi email, signIn, Google akun baru) dan menghapus kodenya. Tetap jalan walau verifikasi email dibuka di browser lain.

## Tur sambutan, Pusat Informasi & Salsa (11 Des, tanpa SQL)

Keputusan Ridha: bantuan untuk pengguna baru (terutama Gratis), **tanpa AI**.
- **Tur sambutan** `src/components/help/welcome-tour.tsx` (dipasang di AppShell): bubble chat dari Salsa, Lanjut/Kembali/Lewati, menyorot menu asli lewat atribut `data-tour` (href menu, `menu`, `help`, `plus`). Langkah yang menunya tidak terlihat dilewati otomatis, jadi Tampilan Sederhana (Gratis) dan menu lengkap (Plus) mendapat tur sendiri. Otomatis sekali untuk akun ≤ 14 hari (bukan admin), hanya di /today atau /dashboard (setelah lengkapi → notifikasi → Cek Posisi); selesai/lewati disimpan di localStorage `eclub_tour_v1`. Putar ulang: tombol di Pusat Informasi (event `eclub:tour`) atau link `?tur=1`. Berakhir dengan mengenalkan Pusat Informasi di Profil. Saat menu berubah, cek STEPS.
- **Pusat Informasi** `/pusat-informasi` (+ `/pusat-informasi/[id]`): kartu di Profil, ikon ? di header HP, link di bawah sidebar laptop, tombol di Menu HP. Isi = `src/lib/guide.ts` (10 bagian, ±50 artikel, kata kunci & sinonim). **Perbarui artikel di sini setiap fitur berubah.** Video per bagian: tempat sudah ada (`app_settings.guide_videos` = `{ bagian: link YouTube }`), kosong = tidak tampil apa pun; belum ada form Admin (Ridha belum pasti membuat video).
- **Salsa** `src/components/help/salsa-chat.tsx`: chatbot kata kunci (searchGuide/confidentHit), tanpa AI dan tanpa biaya. Yakin → kartu artikel + Buka fitur; ragu → 3 saran; tidak ketemu → tombol WhatsApp admin (`admin_whatsapp`, cadangan 6289623552030) berisi pertanyaannya. Beda dengan Asisten Pro AI (/asisten) yang membantu hidup & usaha secara pribadi.

## Uang usaha diterima di kantong pribadi (SQL 071)
Kebalikan talangan. Catat pemasukan di buku usaha/keluarga → "Diterima di: <kantong pribadi>" (hanya pemilik/pengelola buku).
- RPC `fin_hold_receive` = pasangan catatan: `in` di kantong buku + `transfer` kategori `titipan` buku → pribadi (link_id, dihapus bersamaan). Ledger `fin_holds` (hold/deposit/draw), `fin_hold_left`.
- Selesaikan: `fin_hold_deposit` ("Setor ke usaha", transfer `titipan_setor`) atau `fin_hold_draw` ("Anggap sudah saya ambil", khusus pemilik buku, tanpa uang berpindah).
- `isHold()` di `src/lib/finance.ts`: tidak dihitung pemasukan pribadi / gaji diri. Laba rugi: `holdOut`/`holdIn` di "Di luar laba rugi".
- Kekayaan bersih: `getHolds()` → `nw.held` dikurangkan dari net (uangnya sudah ada di saldo pribadi), `total` menambah kembali bagian buku milik sendiri. Neraca buku: "Uang usaha di kantong pribadi" menambah modal bersih.
- Catat, Catat banyak (`parseMany`: "omzet toko 500rb masuk rekening pribadi" / "jualan 350rb masuk BCA" bila BCA kantong pribadi), Asisten AI. WA: dilewati, catat di aplikasi. Uang dari tugas: tidak (anggota tidak boleh pakai kantong pribadi).

## Catatan rapat di Aktivitas (12 Des, SQL 072)
- Tab **Rapat** di setiap Aktivitas (`/tim/[id]?tab=rapat`): Riwayat rapat sebagai garis waktu per bulan, rapat yang saling menyambung (`prev_id`) diberi warna garis sama, statistik (rapat bulan ini, rata-rata durasi, % tindak lanjut selesai), pencarian judul/isi.
- `/tim/[id]/rapat/baru` (template, peserta + tamu, rahasia, lanjutan dari, "Jadikan Acara juga") dan `/tim/[id]/rapat/[mid]`: timer Mulai/Selesai, kehadiran Hadir/Izin/Tidak hadir, 4 kotak Agenda/Dibahas/Diputuskan/Tindak lanjut (simpan otomatis selama belum ditutup), diskusi dengan @sebut, Hasil rapat (status tugas langsung), Tindak lanjut rapat lalu, Rangkaian rapat, Riwayat perubahan (diff kata per kata).
- Hak: menulis = pemilik (Plus), Pengelola (`ws_admin_ok`), atau anggota Plus yang ditunjuk (`workspaces.meet_writers`, tombol di tab Anggota). Membaca + diskusi = semua anggota; Rahasia = pembuat + peserta. Ubah setelah ditutup = pembuat/pemilik/Pengelola; trigger mencatat `ws_meeting_revisions`.
- Tutup rapat → bell + push "Hasil rapat" ke peserta → `?usulan=1` membuka `ProposalSheet`. Usulan dari `parseFollowups` (src/lib/meeting-parse.ts, tanpa AI) atau `/api/ai/rapat` (Pro AI, fitur `ai_rapat`, kredit `ai_rapat_credits` default 10 di Admin > Paket). Jenis: tugas (semua isian + checklist bertag + tugas rutin + ACC), tambah poin ke tugas yang ada, tahapan baru, acara. Penulis bukan pengelola → `ws_meeting_actions.status='proposed'`, pemilik/Pengelola "Periksa usulan".
- Acara: tombol "Catat rapat ini" di detail acara (`?acara=`), dan "Jadikan acara" dari rapat.
- Induk: `ws_meet_child_stats` (kartu tim + panel "Rapat tim 30 hari"), `ws_child_meetings` (daftar keputusan di `/tim/[id]/bawah/[child]#rapat`), jumlah rapat di ringkasan Senin (team-weekly). Laporan PDF/PPT punya bagian "Catatan rapat".
- Fitur Admin > Paket: `ws_meeting` (Gratis 0 = Plus), `ai_rapat` (Pro 10/hari).

## Status "Sedang dikerjakan" jujur di semua akun (12 Des, SQL 073)
- Tugas dianggap sedang dikerjakan bila `started_at` terisi ATAU ada poin checklist tercentang.
- Poin pertama dicentang → `started_at` diisi (app `markStarted` + trigger `ws_items_autostart`). `ws_tasks.started_by` diisi trigger dari `auth.uid()`.
- Tombol "Mulai kerjakan" hanya untuk yang mengerjakan (assignee/helper) atau bila belum ada penanggung jawab. Pemilik/Pengelola melihat "Sedang dikerjakan · dimulai oleh … · jam" atau "Belum mulai dikerjakan oleh …".
- Kartu Tugas rutin: hari pertama tampil "Jadwal pertama hari ini" (bukan 0/0).

## Aktivitas sendiri: "Pekerjaan" digabung ke Aktivitas (12 Des, SQL 074)
- Masalah: Langkah 4 punya "Pekerjaan & aktivitas" (tabel `works`, hanya nama + mimpi, dipilih sebagai "Bagian dari" rencana harian), sedangkan menu Aktivitas (`workspaces`) adalah ruang kerja tim. Kata sama, dua hal. Keputusan Ridha: gabung jadi satu Aktivitas.
- `workspaces.solo = true` = **Aktivitas sendiri**: gratis untuk semua (maks. 12 berjalan), tidak dihitung batas `team_workspace` maupun batas 20 aktivitas tim. Dibuat lewat RPC `ws_create_solo(p_name, p_dream, p_icon)` (kind `activity`, act_type `custom`, kind_label `Pribadi`, ikon default 💼).
- `/tim/[id]` untuk solo merender `SoloActivity` (components/team/solo-activity.tsx): rencana harian 30 hari, ubah nama/ikon/mimpi, arsip, tombol **Ajak tim** (Plus; `makeTeam` set `solo=false`, lalu tab Anggota). Free melihat tombol ke /fitur-plus.
- Trigger `ws_solo_guard`: tim tidak bisa diubah jadi solo, solo→tim hanya Plus/staf, buka arsip dibatasi 12. Trigger `ws_solo_member_guard`: tidak ada anggota selain pemilik selama masih solo.
- `daily_actions.workspace_id` menggantikan `work_id`. Form Hari ini mengirim `workspace_id`; pilihan "Bagian dari" = Aktivitas sendiri + aktivitas tim yang saya ikuti (`getWorks()` di lib/assistant.ts kini dari `getMyWorkspaces`).
- Migrasi: semua baris `works` (termasuk arsip) → workspace solo + member pemilik; `works.workspace_id` menyimpan pasangannya (idempoten); `daily_actions.workspace_id` diisi dari `work_id`. Tabel `works` tidak dihapus (cadangan), app tidak memakainya lagi.
- /rutinitas: kartu "Aktivitas Anda" (sendiri + tim) menggantikan "Pekerjaan & aktivitas" dan kartu TeamCard kecil. /tim: kartu solo berlabel "Sendiri", kotak "Aktivitas sendiri (Gratis)" + "Aktivitas bersama tim".
- Sinkron: landing (kartu fitur Gratis + Plus, section #tim, daftar Gratis, FAQ), plan_features `team_workspace` label "Aktivitas bersama tim", /fitur-plus, guide.ts (rutinitas, buat-aktivitas), DreamLinks (baris Pekerjaan digabung ke baris Aktivitas), cron evening (mimpi dari workspaces).

## Tombol "Pekerjaan Selesai" sebelum ACC (13 Des, SQL 075)
- Checklist dicentang semua TIDAK lagi otomatis selesai (trigger `ws_items_autodone_trg` di-drop). Poin terakhir dicentang → yang mengerjakan/pengelola dibawa ke `?selesai=1#selesai`; kalau yang mencentang orang lain (CC), penanggung jawab dapat lonceng.
- Isian `FinishTask` (`components/team/finish.tsx`, action `finishTask` di `actions/team.ts`): catatan pengerjaan (`proof_note`), bukti (`proof_link`, DriveField), dan uang masuk/keluar (`ws_task_fin_record` / `ws_task_fin_none`) dalam satu kirim → `setTaskStatus(finish=1)` → selesai atau `review`.
- Semua tombol cepat "Selesai" (daftar, papan, perlu tindakan) untuk aktivitas bersama tim diarahkan ke isian itu. Aktivitas sendiri (`workspaces.solo`) tetap satu ketukan. WA: tugas tim → link isian; poin terakhir via WA → pesan "tekan Pekerjaan Selesai".
- Atasan: `ws_acc_edit` (ubah catatan/link, kolom `acc_edited_by/at`), boleh tambah/hapus catatan uang saat `review` (`ws_fin_can_record`, `ws_task_fin_delete` diperluas). `ws_acc_queue` kini membawa `money`, `fin_state`, `money_on`, `edited`. ACC beberapa sekaligus: `AccBulkBar` + action `accDecideMany` (loop `ws_acc_decide`).
- ACC per tugas: kotak "Perlu ACC atasan" juga tampil saat ACC aktivitas masih "Tidak perlu" (`accPerTask` di `lib/team.ts`); mencentangnya menyalakan mode `some` lewat trigger `ws_need_acc_autoset` (hanya bila pemilik Plus). Label mode `some` = "Pilih per tugas".

## Arsip otomatis, urutan area kerja, timer kerja (13 Des, SQL 076)
- **Arsip otomatis**: `workspaces.auto_archive` = `next` (bawaan, tengah malam WIB) / `now` (langsung) / `off`. Fungsi `ws_tidy(p_ws)` mengarsip tugas `done`/`closed` (review tidak, jadi menunggu ACC dulu) dan menutup timer >12 jam; dipanggil di `runRepeats()` (`lib/team.ts`) + pg_cron `eclub-rapikan-tugas` 00.03 WIB. Trigger `zz_ws_tasks_archive_trg` (nama zz supaya jalan setelah trigger ACC): status berubah → `archive_hold=false`, open/review → keluar arsip, mode `now` → langsung arsip. "↩ Ke aktif" di tab Arsip (`archiveTask restore=1`) set `archive_hold=true` supaya tidak diarsip lagi sampai statusnya berubah. Pengaturan › kartu "Arsip otomatis" (`setAutoArchive`).
- `getWorkspace` sekarang memuat semua tugas aktif (maks 1500) + 600 arsip terbaru (sebelumnya 1000 tugas urut plan_date naik, tugas terbaru bisa terpotong). Kalender memakai semua tugas (arsip tetap terlihat). Tab Arsip menampilkan 100 dulu (`?n=`).
- **Urutan area kerja/tahapan**: tombol ▲▼ di judul bagian + "Jadikan paling atas" (`moveSection`, menulis ulang `ws_sections.sort` 0..n). Tidak perlu SQL.
- **Timer kerja**: tabel `ws_time_logs` (satu baris = satu sesi orang×tugas; satu timer berjalan per orang, unique index). Tulis hanya lewat RPC `ws_time_start` (assignee/helper/tugas tanpa PJ; menjeda timer saya di tugas lain = `switch`; mengisi `started_at`) dan `ws_time_pause`. Trigger `ws_tasks_time_stop_trg`: status open → done/review/closed menutup semua timer tugas itu. `ws_tasks.work_seconds` = cache total (trigger `ws_time_sync_trg`). RLS baca: diri sendiri, Pengelola/pemilik, atau orang di tugas itu.
- UI: `components/team/work-timer.tsx` (`TimerControls` di kartu tugas, `TaskTimerCard` #waktu = per orang + riwayat sesi + rangkuman setelah `finishTask` redirect `?rangkuman=1`, `RunningBar` di Hari ini & tab Tugas), `live-clock.tsx`, helper `lib/worktime.ts` (fmtDur, attendance) + `lib/worktime-server.ts`. Tombol Mulai = `btn-start` (hijau, globals.css); `TaskRow start` menampilkan "▶ Mulai" (ke halaman tugas `go=1`). Centang poin pertama oleh yang mengerjakan juga menyalakan timer (`markStarted`).
- Laporan: Progres › "Jam kerja & presensi" (anggota biasa hanya miliknya), `REPORT_PARTS` "jam" di PDF/PPT (per orang + presensi harian), waktu per tugas selesai, sorotan total jam.

## Tugas rutin yang terlewat / kurang poin (13 Des, SQL 077)
- Sebelumnya `ws_repeat_run` menutup tugas rutin kemarin jadi `closed` begitu jadwal baru dibuat. Sekarang `ws_repeat_run` memanggil `ws_repeat_late(p_ws)` dulu dan **tidak** menutup apa pun sendiri.
- Tenggat: `workspaces.late_days` (bawaan 1) dan `ws_repeats.late_days` (null = ikut aktivitas). 0 = hari itu saja, -1 = tanpa batas. Diatur pemilik/Pengelola: kartu Tugas rutin (`LateDaysForm`, RPC `ws_set_late_days`) dan form aturan rutin (`late_field`/`late_days` di `saveRepeat`).
- `ws_tasks.late_state`: `ontime` / `late` (selesai terlambat) / `accepted` (Terima saja) / `missed` (terlewat). Diisi trigger `ws_tasks_late_trg` (berjalan setelah `ws_tasks_acc_trg`) saat open/closed → done/review; dibatalkan manual = null ("batal", bukan terlewat). Kolom `late_*` hanya bisa diubah sistem (flag `eclub.ws_late`). Anggota biasa tidak bisa menandai selesai tugas yang sudah `missed` (harus "Minta lengkapi" dulu).
- `ws_repeat_late`: tugas rutin open dengan `repeat_date < hari ini` → hitung `late_until = repeat_date + tenggat` (atau `late_extend` dari atasan bila lebih lama). Lewat → `closed` + `missed` (ikut Arsip otomatis SQL 076). Sekali per tugas: lonceng ke atasan (`ws_task_approvers`, kecuali orangnya) "Nia: X (12/12) kurang 1 poin (Upload TikTok)" + ke orangnya "masih bisa sampai …" (`late_notified_at`). Cron harian (`/api/cron/daily`) mengirim lonceng itu juga sebagai push HP.
- Atasan: `ws_late_queue()` → kartu "⚠️ Tugas rutin belum lengkap" (`components/team/late-queue.tsx`) di Hari ini (#rutin-kurang) dan halaman aktivitas; `ws_late_decide(task, ok, note)` = Terima saja (done + accepted) atau Minta lengkapi (dibuka lagi, `late_extend` = hari ini + max(tenggat,1), `review_note`, review_count+1). Juga di halaman tugas (`LateDecideForm`). Dikembalikan saat ACC / dibuka lagi juga dapat perpanjangan otomatis.
- Tampilan: `TaskRow` "Kemarin kurang 1 poin · selesaikan sampai …" (`items_left` dari `getMyTeamTasks`), "⏰ Selesai terlambat" / "✅ Diterima atasan". Riwayat rutin: hijau tepat, kuning terlambat, merah terlewat (`runInfo`). `repeatStats` → `ontime/late/missed`; terlambat tetap menyambung rantai 🔥.
- Laporan: `routines` per tugas (tepat/telat/lewat) + `routinePeople` per orang (PDF & PPT bagian "rutin").
- Data lama: SQL 077 mengisi `late_state` riwayat (closed rutin = missed) dan membuka lagi tugas rutin kemarin yang baru ditutup otomatis hari ini.

## Teman Tumbuh (avatar) + Home = Peta Perjalanan (13 Des, SQL 081) — gamifikasi tahap 1
- `profiles.gender` ('L'/'P') + `profiles.avatar` jsonb (gender, style pendek/jambul/panjang/kuncir/hijab, skin, hair, outfit, name, born_at). Dibaca terpisah lewat `getAvatarState()` (src/lib/avatar-server.ts) supaya aplikasi jalan sebelum SQL 081.
- Fitur paket `avatar_game` (Gratis 0): Gratis = warna bawaan + peta wilayah sampai posisi Cek Posisi (min. Spark + Personal Mapping); Plus/Pro/Trial = warna + seluruh peta. Admin > Paket.
- Mood (src/lib/avatar.ts `moodOf`): "makan" = 4 jenis laporan hari ini (rencana selesai, kebiasaan, syukur, lapor uang/tanpa transaksi), dihitung di `getConsistency().feed` tanpa query tambahan. 3+ = girang, 1-2 = senang, 0: pagi ceria, siang lapar, sore sedih, malam lesu; 3+ hari absen = kangen.
- Home (/dashboard): avatar + Peta Mimpi (langkah mimpi = titik) + Wilayah SEF + papan pengumuman event + kartu affiliate. Sebelum setup selesai: avatar tidur + peta berkabut. Setelah setup: `BirthOverlay` sekali (born_at + localStorage eclub_avatar_born). Langkah 5 "Saya paham" kini ke /dashboard.
- Pindahan dari Home: kekayaan bersih + tren → Keuangan (`NetWorthTrend`), Rapor terakhir → Evaluasi, Perbarui perjalanan → Profil (link ke /journey), statistik 30 hari → My Progress (13 Des: sekarang Evaluasi › Progres 30 hari).
- Member lama tanpa gender ditanya sekali di Home (`GenderAsk`); member baru di /lengkapi. Edit: /avatar, Profil › Data diri.
- Tahap berikut: poin/level/misi + Layar Mulai Hari + ulang tahun (2), Toko Avatar + affiliate (3), lencana/Wrapped/papan juara (4).

## Playground + game tahap 2: poin, level, misi, perisai, Layar Mulai Hari (13 Des, SQL 082)
- Home bernama **Playground** (ikon Gamepad2), atas merah penuh. Bar menu mini di BAWAH isi Hari ini & Playground. Info opsional dilipat (`<details>`) di Hari ini ("Pengumuman & info lainnya"), Aktivitas, Belajar (Peta kelas), Profil. `src/components/hash-open.tsx` membuka lipatan bila URL punya `#id` di dalamnya.
- `src/lib/game.ts` (murni): poin (10/jenis laporan/hari, +20 lengkap, misi 15, peti 25, hadiah pagi 5–30 deterministik per user+hari), level `50*n*(n-1)`, judul Tunas..Pohon Berbuah, pola misi tetap per hari, tema Layar Mulai Hari per hari (Jumat disiapkan untuk kartu emas afiliasi, tahap 3).
- `src/lib/game-server.ts` `getGame()`: HANYA membaca (RPC `game_base_points` + `game_claims` hari ini). Sebelum SQL 082: `ready=false`, tampilan game tahap 2 disembunyikan.
- `src/app/actions/game.ts` `claimGame(kind)`: poin dihitung di server, syarat dicek ulang; `setStartScreen`.
- Perisai api di `computeConsistency` (dihitung maju): +1 per minggu yang mencapai 5/7 (maks 3), terpakai otomatis saat bolos > 2 hari seminggu. Tanpa SQL.
- UI: `MissionCard` (Hari ini #misi, setelah setup selesai), `StartDay` (Plus, sekali/hari via localStorage `eclub_start_day`, tidak muncul sebelum avatar lahir atau saat sambutan kembali), `StartToggle` (Profil), level/XP/perisai/misi di `AvatarStage`.
- Fitur paket `start_screen` (Gratis 0). Sinkron: landing #teman-tumbuh + FAQ + PLUS_PERKS, all-in-one, fitur-plus, guide `misi-poin`.
- Catatan keamanan: RLS game_claims hanya untuk hari ini & maks 50 poin/baris; member yang memanggil API langsung bisa mengambil hadiah tanpa syarat, dampaknya kecil (poin kosmetik). Kalau poin nanti bernilai uang, pindahkan cek ke RPC security definer.
- **Hadiah ulang tahun (SQL 083_ulang_tahun)**: tabel `birthday_codes`, RPC `birthday_code_for(p_user)` (member hanya untuk diri sendiri; cron service role untuk siapa saja), `apply_coupon` versi 060 + kode ULTAH: hanya pemilik, belum lewat masa berlaku, hanya `plus_yearly`/`plus_pro_yearly`, sekali lunas; diskon = 100 − (100−kupon)(100−ulang tahun)/100 (50% + 40% = 70%, Plus 1,38jt → 414rb). Setting Admin > Paket: `birthday_discount` (bawaan 40), `birthday_days` (bawaan 3). `getBirthday()` hanya memanggil RPC saat masa ulang tahun (dicek di JS dari profiles.birth_date). Kartu `BirthdayCard` di Hari ini, topi pesta `hat` di TemanTumbuh (Playground + Layar Mulai Hari), kode masuk ucapan WA 07.00 di cron daily.

## Hari ini ditata ulang + menu bawah bahasa Indonesia (13 Des, tanpa SQL)
- Menu bawah: Taman (dulu Playground/Home, judul halaman "Taman Tumbuh"), Aktivitas, Hari ini, Belajar, Profil.
- Hari ini: wajah (avatar + sapaan + api) → `StatusBox` "Ada kabar apa hari ini?" (`src/lib/status-suggest.ts`, aturan kata kunci tanpa AI: syukur / kebiasaan yang namanya cocok / rencana hari ini atau besok / uang → lembar Catat via parseMany; simpan lewat `src/app/actions/status.ts`) → pintasan → `ServiceGrid` 7 ikon + Semua → ulang tahun → lipatan "N hal butuh perhatianmu" (setup, ACC, terlambat, tugas tim, rapor Minggu, pesanan, stok, tagihan, project ditagih, event) → misi → Yang dikerjakan → acara → Kebiasaan (chip) · Syukur · Keuangan ringkas → lainnya (trial, Bisnisku, kelas, Pro AI, WA, ruang diskusi, grup WA). Bar menu mini kini hanya di Taman Tumbuh.
- Slider mimpi pindah ke Peta Mimpi: kartu digeser, grafik Dana & Langkah + persen (`DreamPath.fundPct/stepPct`).
- `main` pb-44 di HP supaya isi terakhir tidak tertutup tombol AI melayang.
- Pembagian paket: semua perubahan ini Gratis (tidak ada fitur paket baru).

## 13 Des 2026 · Kartu Karakter, My Progress → Evaluasi, Target Harian tersambung, pengingat acara (SQL 084)
- **Kartu Karakter** (`src/components/avatar/character-card.tsx`, Taman Tumbuh `#karakter`): Tes Gaya Diri (Plus), 8 Wheel (Plus), Wheel of Life (Gratis), Cek Posisi (Gratis). Slot terkunci → /fitur-plus. Badge "Waktunya tes ulang" setelah 90 hari.
- **My Progress** digabung ke Evaluasi (`/evaluasi#progres`, "Progres 30 hari"). `/progress` sekarang redirect. Menu dihapus.
- **Target Harian** (SQL `084_target_harian.sql`, tabel `daily_targets`, satu per member): Gratis = simpan target + kartu `TargetBar` di Hari ini (omzet = uang masuk usaha hari ini dari Kasir & Catat, tanpa modal/saldo awal). Plus (fitur `target_auto`) = juga jadi `ws_repeats` harian di Aktivitas pilihan (atau buat "Usaha saya" solo). Actions `src/app/actions/target.ts`, loader `src/lib/target-server.ts`.
- **Pengingat acara**: pilihan 3 hari & 1 minggu (`REMIND_OPTS`), cron acara melihat 8 hari ke depan. Event EClub: cron harian kirim H-3, H-1, hari H (push + WA, dedupe `notification_log` kind `event_<id>_h<n>`). Acara 3 hari ke depan tampil terbuka di Hari ini.

## 13 Des 2026 · Game tahap 3: Toko Avatar + kartu emas Jumat (SQL 085)
- SQL `085_toko_avatar.sql`: `avatar_catalog` (harga resmi), `avatar_items` (milik, tanpa insert langsung), RPC `avatar_buy(key)` (Plus/staff, saldo = poin dari `game_base_points` − terpakai, advisory lock). Fitur paket `avatar_shop` (Gratis 0).
- Katalog & gambar di kode: `SHOP_ITEMS` di `src/lib/avatar.ts` (slot head/face/item), digambar di `teman-tumbuh.tsx` (HeadItem/FaceItem/HeldItem). `profiles.avatar.wear` = barang yang dipakai; topi ulang tahun didahulukan.
- `/avatar/toko`: coba (semua akun), beli/pakai/lepas (`buyAvatarItem`, `wearAvatarItem` di `actions/avatar.ts`). Loader `getAvatarShop()` di `game-server.ts`. Level tetap dari poin terkumpul.
- Jumat: `GoldInvite` (`components/game/gold-invite.tsx`) di Hari ini (semua) + di Layar Mulai Hari. Plus = link afiliasi (`myShare`), Gratis = link biasa.

## 13 Des 2026 · Game tahap 4: Lencana, Kartu Pekan Ini, Papan Juara (SQL 086)
- **Lencana** (`src/lib/badges.ts`, `BadgeShelf` di Taman Tumbuh `#lencana`): 13 lencana dihitung dari data yang ada (laporan, hari lengkap, api, perisai, level, mimpi tercapai, Kartu Karakter, Toko Avatar, ajak teman). Tanpa tabel baru. Gratis.
- **Kartu Pekan Ini** (`WeekCard` `#pekan`): `Consistency.week7` dihitung di `getConsistency` tanpa query tambahan. Gambar 1080x1350 di `/api/kartu-pekan` (next/og, emoji twemoji), dibagikan via Web Share API atau diunduh. Minggu: link di Hari ini.
- **Papan Juara** (SQL `086_papan_juara.sql`): `profiles.leaderboard` (bawaan false), RPC `leaderboard_week()` 20 besar + peringkat sendiri, nama depan + inisial. Halaman `/juara` dengan tombol ikut/keluar (`setLeaderboard`).

## 13 Des 2026 · Avatar tumbuh 12 tahap + buka gaya pakai poin (SQL 087)
- `src/lib/growth.ts`: 12 tahap (Baru lahir … Sesepuh bijak), naik tahap = poin terkumpul + syarat mimpi mulai Remaja awal (langkah mimpi, dana 25/50%, mimpi tercapai). `getGrowth()` di `game-server.ts`; `getAvatarState` mengisi `avatar.stage` sehingga semua TemanTumbuh milik sendiri ikut tahapnya (bayi = jambul kecil + empeng, madya = uban, sesepuh = rambut perak). Ukuran avatar di Taman ikut `growth.scale`; tinggi badan (cm) naik pelan. Perayaan naik tahap: `GrowUp` (localStorage `eclub_stage`).
- Buka gaya pakai poin (semua paket): kunci `style_*`, `skin_i`, `hair_i`, `hijab_i`, `outfit_i` di `avatar_catalog` (free_buy) → `avatar_buy` (diperbarui di 087). Bawaan gratis (`FREE_UNLOCKS`). Pilihan yang sudah tersimpan tetap boleh (grandfather). Perempuan baru mulai tanpa hijab; perempuan lama tanpa gaya tersimpan dikunci berhijab oleh SQL 087. `avatar_game` sekarang hanya peta penuh (Plus).

## 13 Des 2026 · Koleksi + kirim hadiah (SQL 088)
- Katalog: `rarity`, `max_supply`, `sell_from/sell_until`; `avatar_items.edition` + `active` (barang yang dihadiahkan tetap tercatat untuk hitungan poin terpakai). `avatar_buy` versi 088: cek masa jual & stok, nomor edisi. `avatar_supply()` = sisa edisi.
- Item baru di `SHOP_ITEMS`: bunga_mawar, bintang_perdana (Edisi Perdana s.d. 31 Jan 2027, 1000), ketupat (Lebaran 2027), bendera (Agustus 2027). Album `SETS` (bonus 50 poin sekali, game_claims `set_<key>`, `claimSet`).
- Hadiah: `avatar_gifts`, RPC `gift_send(key, username, note)` (Plus, maks 10/hari, notifikasi lonceng) dan `gift_answer(id, accept)` (penerima terima/tolak, pengirim batalkan). Barang pindah + dilepas dari avatar pengirim.

## Pasar, Musim & Tantangan Tahunan (PR #128, SQL 089_pasar_musim)
- `point_moves` = poin belanja tambahan (hasil jual Pasar, hadiah Musim). Tidak menaikkan level/tahap tumbuh. Saldo = `point_balance()` (terkumpul - terpakai + point_moves); `avatar_buy` memakainya. TS: `getAvatarShop().balance` ikut menjumlah point_moves (fallback 0 sebelum SQL).
- Pasar `/avatar/pasar`: tabel `avatar_market`; RPC `market_list` (Plus, 10–5.000 poin, gaya/warna tidak bisa), `market_cancel`, `market_buy` (penjual +90% lewat point_moves `pasar_<id>`, 10% hangus, notifikasi). Trigger `gift_market_guard` mencegah hadiah untuk barang yang sedang dijual. Actions `marketList/marketCancel/marketBuy` di actions/avatar.ts.
- Musim: `src/lib/season.ts` (kunci `YYYY-Qn`, Tanam/Tumbuh/Berbunga/Panen), RPC `season_progress` (45 hari terisi, 15 hari lengkap, 20 peti) + `season_claim` (100 semua / 150 emas Plus, sekali per musim). Kartu `components/game/season-card.tsx` di Taman Tumbuh `#musim`.
- Tantangan Tahunan: DIHAPUS di v0.27.0. `profiles.year_challenge` tetap ada, hanya dibaca oleh `lib/dream-pace-server.ts`.
- Paket: semua di bawah feature `avatar_shop` (Gratis 0 = lihat/coba/terima/jalur biasa; Plus = beli, kirim, Pasar, jalur emas). Next SQL = 090.

## Taman Tumbuh dirapikan (14 Des 2026, Ridha)
- Kartu avatar: baris atas = nama + 2 tombol (toko, palet); level, api, perisai di baris sendiri (flex-wrap) supaya tidak menabrak tepi.
- `components/avatar/avatar-play.tsx`: gerakan (CSS `tr-*` di globals.css). Gratis Lompat/Putar/Goyang; Plus (`avatar_game`, `av.full`) Salto/Joget/Terbang. Otomatis tiap 10 detik sesuai mood (lesu/sedih/lapar = menguap), hormati prefers-reduced-motion.
- `components/avatar/flip-stage.tsx`: depan AvatarStage, belakang CharacterCard. Ketuk avatar / tulisan "Karaktermu: <tagline DISC>" untuk membalik; `#karakter` membuka sisi belakang.
- `components/game/adventure-tabs.tsx`: Lencana, Musim, Tantangan, Pekan ini dalam tab + tombol "?" penjelasan; `#lencana/#musim/#tahunan/#pekan` membuka tab.

## Taman Tumbuh tahap 2 (14 Des 2026, Ridha)
- FlipStage: geser kiri/kanan (pointer, |dx|>50) membalik depan/belakang; klik setelah geser diabaikan. Contoh gerakan (kartu bergoyang + 👆) sampai pertama kali dibalik, maks 3 kali buka (localStorage `eclub_flip_seen`, `eclub_flip_hint`).
- Tab Taman: Tantangan, Lencana (+ Kartu Pekan Ini; `#pekan` alias), Musim. Ruang diskusi member (`CommunityCard`, `latestPosts`, `#komunitas`) berdiri sendiri di bawah tab, tepat di atas ajakan affiliate. Kartu diskusi di Hari ini dihapus (tinggal link kecil ke `/dashboard#komunitas`).

## Toko: baju, gerakan, perbesar gambar (14 Des 2026, Ridha; SQL 090_baju_gerakan)
- Slot baru `body` (WEAR_SLOTS head/face/body/item, satu per slot = tidak tumpang tindih). Baju digambar `BodyDetail` di teman-tumbuh.tsx (warna kain menggantikan outfit). Tanpa logo/merek klub.
- Slot toko `move` (kunci `gerak_*`, tidak dipakai): pemilik mendapat tombol gerakan di AvatarPlay (kelas `tr-<nama>` di globals.css).
- Toko: ketuk gambar → Zoom (gambar besar; gerakan diputar berulang). Album set: pratinjau avatar memakai set + ikon tiap barang.
- FlipStage: tinggi kotak mengikuti sisi yang tampil (ResizeObserver); teks "Geser kartu untuk kembali" di bawah kartu belakang.
- Next SQL = 091.

## Keterangan "untuk apa" + catatan panjang di Catat (14 Des, SQL 092)
- `fin_transactions.note` = keterangan singkat (maks 200), sekarang selalu tampil tepat di bawah Nominal ("Uangnya untuk apa?"). Riwayat menampilkan `note` sebagai nama transaksi (fallback label kategori), kategori pindah ke baris kecil.
- Kolom baru `detail` (maks 1000) = Catatan / deskripsi, lewat "+ Tambah catatan (deskripsi)". Tampil miring di Riwayat, ikut ekspor CSV dan Excel laporan.
- Sebelum SQL 092: simpan tetap jalan, `detail` dibuang diam-diam (retry tanpa kolom).
- Catat banyak, Foto nota, Asisten Catat, WA, uang dari tugas tetap mengisi `note` seperti dulu. Gratis untuk semua.

## Tukar Koleksi (dulu Pasar Koleksi), SQL 092
- Ridha 14 Des: istilah jual-beli diganti supaya tidak terkesan bisa jadi uang asli. Halaman pindah ke `/avatar/tukar` (`/avatar/pasar` redirect). Jual/beli -> tawarkan/tukar, harga selalu poin (ikon koin, tanpa Rp).
- Kalimat tetap di Toko & Tukar Koleksi: "Poin dan barang koleksi hanya untuk main di EClub, tidak bisa diuangkan."
- SQL 092_tukar_koleksi: salinan `avatar_buy`, `market_list`, `market_buy`, `gift_market_guard` dari 089 dengan teks pesan/notifikasi baru (link notifikasi -> /avatar/tukar). Logika & tabel sama. Next SQL = 093.
- Aturan untuk fitur baru: jangan pakai kata jual/beli/harga rupiah untuk poin & koleksi.

## Gerbang notifikasi tidak lagi melempar keluar halaman (14 Des, tanpa SQL)
- Masalah: langganan push akun bisa hilang dari `push_subscriptions` (dihapus `sendPushToSubs` saat 404/410). Render ulang layout berikutnya (mis. setelah ubah catatan uang keluar) langsung `redirect("/aktifkan-notifikasi")` walau HP masih memberi izin, dan setelah itu tidak kembali ke halaman semula.
- Sekarang layout `(app)` merender `components/push-heal.tsx`: izin HP sudah "granted" → buat langganan baru (`freshSubscription` di `lib/push-client.ts`, unsubscribe yang lama dulu) + simpan + `router.refresh()`, tetap di halaman yang sama. Belum ada izin / gagal → `/aktifkan-notifikasi?next=<halaman tadi>`.
- Halaman aktivasi: `?next=` diutamakan dari cookie `eclub_next`; bila izin sudah granted, tersambung otomatis tanpa tekan tombol.

## Suapi Tumbu + satu aturan 4 laporan (Ridha 31 Des, v0.83.0, SQL 166)
- **One rule for the 4 daily reports**: SQL `daily_reports(users, from, to)` (used by `game_base_points`, `season_progress`, `leaderboard_week`, `tumbu_eat`) and its twin in `getConsistencyRaw` (`src/lib/data.ts`, `SMART_FROM`). Change both together. From 31 Dec 2026: Tugas = daily_actions done or tumbu_feeds kerja/bisnis; Kebiasaan = habit_logs, challenge_logs done, or tumbu_feeds ibadah; Syukur = gratitude only; Uang = fin_transactions or fin_checks. Older days keep the old rule.
- **Feeding**: a filled report only prepares food. `tumbu_meals` = eaten, written only by `tumbu_eat(day, kind)` (server action `feedTumbu`), valid for today and the 2 days before. `cons.meals` undefined = SQL 166 not run, old automatic behaviour stays. UI: `components/avatar/meal-row.tsx` in Taman, pop-up `feed-celebrate.tsx` on /today and /kebiasaan.
- **Growth** = `tumbu_growth.base` + eaten meals since `since`, 1 per meal, max 4 per day. Ridha chose to shrink every Tumbu: base = history recomputed with the slow rule, never above the old value. Old value is in `old_base`; restore with `update public.tumbu_growth set base = old_base;`.
- **SQL 169 (v0.86.1)**: money rows with source kasir/task/stok never fill Uang from 1 Jan 2027 (`AUTO_MONEY`, `ownMoney` in `src/lib/avatar.ts`, twin in SQL `daily_reports`). `tumbu_feed()` ignores owner-impersonated calls (claims without `exp`), so staff sales do not feed the owner. `tumbu_sources()` lists where each food came from; labels in `SRC` (`avatar.ts`), a new `tumbu_*` trigger needs a label there.
- **Close the day (Ridha 1 Jan 2027, v0.96.0, SQL 176)**: from 20:00 WIB Taman shows "Tutup hari ini" (`close-day.tsx`, `actions/day-close.ts`, table `day_closes`). On a closed day a food is ready when at least half its list is done (`halfDone`). `closedPlan` keeps the total from the moment of closing, so moving tasks to tomorrow is never a shortcut. Tasks move through `followupDaily` / `setTaskStatus(tomorrow)`, so permissions and team notices stay the same; routine tasks and checklist points do not move. `reopenDay` brings moved tasks back before midnight. Closing mutes non-prayer challenge reminders and unfinished-count reminders for the night; prayer times and self-chosen hours still fire. The 19:00 push runs before the button appears. Points, streak, and "5 of 7 days" do not change. Hari ini only links to it (`DayEnd`).
- **Night rest (Ridha 1 Jan 2027, v0.113.0, no SQL)**: the single way to end the day is now `/dashboard?istirahat=1` (`REST_HREF` in `src/lib/rest.ts`), or the event `REST_EVENT` from inside Taman. `RestPart` (server, `components/rest/rest-part.tsx`) reads nothing during the day. `RestNight` asks about unfinished tasks first, closes directly when everything is done, then shows the dark screen with tomorrow's habits and agenda (`rest-server.ts`). A closed day opens dark in Taman until the user wakes it. Waking ("Buka EClub sebentar") keeps the day closed and is remembered only on that phone (`eclub_istirahat` in localStorage). `RestReminder` in AppShell then reminds every 30 minutes, at most 3 times a night, only for people who chose to rest that night. "Buka lagi hari ini" still calls `reopenDay`. From 00:00 to 03:00 WIB (`REST_UNTIL`) the day has already changed: nothing is closed or reopened, the screen shows today's agenda, and the day guide suggests rest first. Habit rules in `habitsOn` mirror `kebiasaan()` in `feed-plan-server.ts`; change both together. All plans.
- **Finish first (Ridha 1 Jan 2027, v0.88.0, no SQL)**: a main food is ready only when everything scheduled for that day is done and that day's report exists. One rule in `src/lib/feed-plan-server.ts` (`getMeals`), used by Taman, the pop-ups, and `feedTumbu`, which re-checks it before calling `tumbu_eat`. The gate lives in the app, not in SQL. Use `getMeals().meals`, never `cons.meals.waiting`. Overdue work is listed but never blocks. Syukur needs 3 items. Points, streak, and missions still use `daily_reports`. UI: `food-panel.tsx`. **Tick from Taman (Ridha 1 Jan 2027, v0.91.0, no SQL)**: tapping the row text ticks it, tapping again undoes it, details open through the separate "Lihat" link. `PlanItem.tick` describes how; `tickPlan` in `src/app/actions/feed.ts` only forwards to the original actions (toggleDaily, toggleHabit, logChallenge, tickAmalan, setTaskStatus, toggleItem), so proof, money, timer, and ACC rules stay in one place and their redirects open the form. Finished team tasks and rows from activity have no `tick`. Any action that changes one of these rows must revalidate `/dashboard`. `useFresh` in `meal-row.tsx` reloads Taman after the back button or after returning to the app. Anchors: `/today#rencana-<id>`, `/today#kebiasaan-<id>`, `/tantangan#tantangan-<id>`.
- SNACKS are now only belajar, mimpi, cerita (points: plan feature tumbu_camilan). Day without money: `askNone` on `QuickAdd` shows one button (`markNoTx`).

## Beri makan langsung + pop-up terima kasih (Ridha 14 Des)
- Tombol 4 makanan di Taman: `/today?isi=rencana|kebiasaan|uang`, `/kebiasaan?isi=syukur`. `FoodFocus` (components/avatar/food-focus.tsx) menggulir + menyorot (`.food-focus`), membuka form rencana bila tidak ada rencana terbuka (`#rencana[data-open]`), fokus isian syukur, membuka lembar Catat. `?isi` dihapus setelahnya.
- `FeedCelebrate` (feed-celebrate.tsx) di /today & /kebiasaan: bandingkan feed dengan localStorage `eclub_feed_seen` (per hari); makanan baru = pop-up avatar + kalimat dari `lib/praise.ts` (acak, hindari 30 terakhir). X = tetap; "Lihat taman" = sessionStorage `eclub_feed_reveal` lalu /dashboard#taman-avatar: AvatarPlay tampilkan ekspresi lama 2,6 dtk, lalu ekspresi baru + lompat + `Ornaments` burst (set acak per capaian 1-4). Hiasan tenang sesuai jumlah makan.
- `moodOf`: 1 makan = ceria, 2-3 = senang, 4 = girang (paling bahagia hanya saat lengkap).
- saveGratitude sekarang juga revalidate /today & /dashboard.

## Cerita ke Tumbu + kata-kata semangat (Ridha 14 Des, SQL 093)
- `StoryChat` (components/avatar/story-chat.tsx) di AvatarStage: tombol kecil "Cerita ke <nama>", kotak muncul saat diklik. Konteks (kebiasaan, rencana terbuka 7 hari, hak Plus/AI) dimuat lewat `storyContext()` (actions/story.ts) hanya saat dibuka.
- Tanpa AI: `feelingOf` + `storyReply` (lib/story.ts, bank balasan per perasaan), `suggest()` (status-suggest) + `matchPlans` (rencana yang tampak sudah dikerjakan). Ekspresi avatar: event `eclub:avatar-mood` {mood, ms} didengar AvatarPlay.
- Gratis: balasan empati + simpan syukur (cerita sedih/marah/cemas tidak dijadikan syukur). Plus (`story_smart`, SQL 093; sebelum SQL ikut `avatar_game`): kebiasaan, rencana baru, tandai rencana selesai, uang (`/today?isi=uang&catat=` → FoodFocus `parseMany` → lembar Catat). Akun Gratis melihat isian terkunci + link /fitur-plus. `saveStory` mengecek hak Plus lagi di server.
- Pro AI: `/api/ai/cerita` (AI_MODEL, kuota `ai_messages` = 1 kredit), JSON: balasan, perasaan, syukur, id kebiasaan, id rencana selesai, rencana baru, uang. Id disaring ke milik pengguna.
- Kata-kata semangat seluruh aplikasi: `cheer(kind)` di lib/praise.ts (rencana, kebiasaan, syukur, uang, tugas, tugas_acc, acc, acc_ok, acc_balik, kelas, laporan, umum). `pickFresh` menghindari kalimat yang muncul 7 hari terakhir (localStorage). Cara pakai: `<form data-cheer="kind">` (Toaster), redirect `?pujian=kind`, atau `toast(cheer(kind), "cheer")`. Sudah dipasang: centang rencana & kebiasaan (Hari ini), syukur, catat uang, Kabar hari ini, tugas selesai/terkirim ACC, ACC (atasan + notifikasi anggota, termasuk empati saat dikembalikan), kelas selesai. Pop-up FeedCelebrate menutup toast pujian (`eclub:cheer-clear`) supaya tidak dobel.
- Fitur baru dengan aksi sukses: tambahkan data-cheer / ?pujian= supaya pujian tetap merata.

## Sapaan ikut jam WIB, kebiasaan di Hari ini (14 Des, PR #147-#148, tanpa SQL)
- Semua sapaan waktu memakai `greetOf(hourWib())` di `lib/format` (04-10 pagi, 11-14 siang, 15-17 sore, selain itu malam). Jangan tulis "Selamat pagi" langsung di UI.
- Kebiasaan di Hari ini punya tombol Ubah/Tambah.

## Bukti Drive terkunci ditolak + anggota gratis boleh upload bukti tugas (14 Des, PR #151, tanpa SQL)
- Semua anggota Aktivitas (termasuk akun Gratis) boleh upload bukti tugas ke Drive EClub.
- Link Google Drive/Docs yang ditempel dicek lewat API key; kalau masih terkunci tidak disimpan, muncul cara membukanya + tombol "cek lagi". Bukti lama yang terkunci diberi tanda 🔒.

## Notifikasi membuka kartu tugas (14 Des, PR #150, SQL 094_notif_tujuan)
- `ws_notice_url`: anggota diarahkan ke `/tim/<ws>/tugas/<id>`, atasan Induk ke `/today#acc`. `ws_acc_notify`, `ws_acc_remind`, `ws_repeat_late` memakai alamat kartu tugas; notifikasi lama diisi ulang. Lonceng memakai `safePath`.

## Daftar "butuh perhatian" bersih setelah atasan memutuskan (14 Des, PR #152, SQL 095_perhatian_selesai)
- `ws_late_queue`: tugas rutin yang sudah Dikembalikan / Minta lengkapi dan masih dalam waktu perbaikan, atau dijadwal ulang ke depan, tidak muncul lagi. Batas waktu `ws_repeat_late` ikut tanggal jadwal ulang.
- Hari ini tidak menghitung satu tugas dua kali. Tombol Terima saja / Minta lengkapi disembunyikan setelah tugas dikembalikan.

## Backup & Restore ke Google Drive + aturan simpan data (21 Des, v0.17.0, SQL 108_backup)
- Halaman `/backup` (Profil + menu Akun). Daftar tabel per bagian: `src/lib/backup-spec.ts` (tabel baru yang menyimpan data member WAJIB ditambahkan di sini supaya ikut backup/restore).
- Manual (gratis): HP ambil data per tabel `/api/backup/data`, susun Excel (`backup-excel.ts`, exceljs dimuat saat dipakai), unggah ke Drive member (`backup-drive.ts`, scope drive.file), lalu `/api/backup/selesai`. Server hanya membaca DB.
- Otomatis (Plus/Pro AI, fitur `backup_auto`): `/api/backup/google/start` → callback simpan refresh token di `backup_tokens` (service role). `/api/cron/backup` dipanggil pg_cron `eclub-backup` tiap 20 menit 01.00-05.40 WIB. Perlu redirect URI `https://www.eclub.co.id/api/backup/google/callback` di Google Cloud OAuth client.
- Restore: `data-eclub.json` di folder `Sistem` → `/api/backup/restore` (login member, RLS, on conflict do nothing).
- Retensi (MATI sampai Admin > Paket > Backup & simpan data diaktifkan): tanpa langganan → catatan > 6 bulan dihapus tiap tanggal 1 (`retention_purge_old`, uang diringkas jadi Saldo awal); akun tidak dibuka 12 bulan dihapus. Pengingat `member-notify.ts` (lonceng/HP/email/WA, `retention_log`).

## Affiliate adil: masa kunci pengajak (21 Des, v0.18.0, SQL 109_affiliate_fair_play)
- Daftar lewat link member Y → Y terkunci `affiliate_lock_days` hari (bawaan 60, Admin > Paket). Pembelian dalam masa kunci = komisi Y walau pembeli memakai kupon member lain (diskon tetap berlaku). Sudah beli → perpanjangan tetap ke Y selama `affiliate_months`.
- Lewat masa kunci tanpa beli → kupon/link member saat bayar menang dan jadi pengajak baru; tanpa kupon → tanpa komisi. Y tidak aktif Plus saat pembelian terkunci → komisi ke pemilik kupon.
- Logika semua di trigger `affiliate_on_paid` (apply_coupon tidak diubah). Cookie `eclub_ref` first-touch 60 hari. Halaman /affiliate: kartu "teman masih terkunci" (`my_affiliate().locked`).

## Bonus jaringan 3 tingkat (21 Des, v0.18.1, SQL 110_bonus_jaringan)
- Tingkat 1 `affiliate_rate` (20%), tingkat 2 `affiliate_rate_l2` (5%), tingkat 3 `affiliate_rate_l3` (2%); berhenti di 3. Hanya pembelian nyata, tanpa bayaran rekrut/biaya daftar. Penerima wajib aktif Plus/Pro AI, kalau tidak bagiannya milik EClub. Kredit AI tanpa komisi.
- Rantai naik lewat `referrals.referrer_id`. Sebutan "Bonus Bertumbuh" (Ridha, 25 Des); kata "jaringan", "downline", dan "MLM" tidak dipakai di layar. Catatan hukum: >1 tingkat bisa disorot Permendag 70/2019 (penjualan langsung berjenjang); konsultasi hukum sebelum ramai.

## Klaim uang pribadi ke usaha (22 Des, v0.23.0, SQL 114_klaim_dan_kantong_catatan)
- Uang pribadi ke kantong buku = modal (`tambah_modal`/`pindah`) atau pinjaman (`pinjam_usaha` + `fin_advances` lend). RPC `fin_transfer_to_loan(p_tx)` dipakai saat menyimpan dan saat mengubah modal lama. `isAdvance()` mencakup `pinjam_usaha`.
- `/keuangan/klaim` (`src/lib/claim-server.ts`): klaim = talangan + top up pinjaman - diganti - dijadikan modal. Belanja dari kas buku hanya informasi, tidak pernah ditambahkan (supaya tidak dobel).
- Kantong "hanya dicatat" (`tracked_only`): jumlah uang SELALU lewat `heldBalance()` di `lib/pockets`, jangan `reduce` saldo sendiri. Transaksinya tetap ikut laba rugi & arus kas.
- Paket `fin_claim`: Gratis catat + total, Plus/Pro AI rekap per periode, PDF, WhatsApp.

## Riwayat per kantong & ubah semua catatan (22 Des, v0.24.0, SQL 115_ubah_semua_riwayat)
- `?k=` di `/keuangan` menyaring Riwayat saja. `editOf(t)` di halaman itu menentukan catatan mana yang boleh diubah dan mengisi formulir (`QuickPreset.edit`); talangan/titipan selalu membuka catatan utamanya, bukan pasangannya.
- Menyimpan: `updateTx` di `actions/finance.ts`. Pindah dana -> `fin_tx_edit_move`, berpasangan -> `fin_tx_edit_pair`, `LINKED_CATS` -> kantong/tanggal/keterangan saja, sisanya update biasa. Jenis transfer baru yang punya ledger harus ditambah di RPC ini.

## Tantangan & kebiasaan satu tempat (22 Des, v0.30.0, tanpa SQL)
- Kerangka (Ridha): Mimpi = tujuannya, Tantangan = usaha hariannya, kebiasaan tetap = tantangan tanpa batas hari. Anggota baru tidak dipaksa mulai dari tantangan.
- Menampilkan kebiasaan: SELALU lewat `steadyHabits(habits, tantangan)`; menghitung batas paket: `countHabits`. Jangan menyaring `from_challenge` langsung, karena kebiasaan tetap dari tantangan ibadah tetap bertanda `from_challenge` (`tl_auto_habit` melewatkan baris bertanda ini) dan dikenali dari `challenges.review.kept`.
- Isian otomatis dari fitur lain: `fillToday` di `actions/challenge.ts`. Tidak pernah menggagalkan fitur asalnya, dan tidak mengubah hari yang sudah terisi (kecuali dzikir yang terus bertambah).
- Misi harian diam selama ada tantangan; hadiahnya lewat `components/game/reward-row.tsx`. Next SQL = 118.

## Tantangan tahap 3: evaluasi, PDF, AI (22 Des, v0.27.0, tanpa SQL)
- `src/lib/challenge-review.ts` murni: `evaluate`, `findings`, `nextPlans`, `reviewText` (untuk AI). Temuan hanya muncul bila datanya cukup. Hitungan "terlewat" mengecualikan `challenges.review.pauses`.
- Paket: evaluasi & saran = semua, PDF = Plus (`getReviewAccess`), ulasan AI = Pro AI (`ai_coach`, `ai_notes` kind `ulasan_tantangan`, period = id tantangan).
- Mimpi: `lib/dream-pace.ts` (tertinggal bila selisih waktu dan dana minimal 10 poin setelah 2 pekan), saran AI `/api/ai/mimpi` (`ai_notes` kind `tantangan`, period `mimpi_<id>`; simpanan lama `<start>_<id>` tetap terbaca).
- Rilis baru: `NEXT_PUBLIC_BUILD` (next.config) dibandingkan dengan `/api/versi` di `components/app-update.tsx`. Halaman yang menyimpan kerjaan di layar ditambahkan ke `KEEP`.
- Rute PDF baru WAJIB ditambahkan ke `outputFileTracingIncludes`. Next SQL = 118.

## Tantangan tahap 2: pengingat & waktu sholat (22 Des, v0.26.0, SQL 117_pengingat_tantangan)
- `lib/prayer.ts` (murni): Subuh -20°, Isya -18°, Ashar Syafi'i, ihtiyat 2 menit (Dzuhur & Maghrib 3). Dicocokkan dengan jadwal Bimas Islam 2026 untuk Yogyakarta, Makassar, Medan (Desember) dan Surabaya (Juni), 13 tanggal: selisih paling banyak 1 menit.
- Aturan jam: `remindersOf` / `remindDue` di `lib/challenge.ts`. Pengirim: `lib/challenge-remind.ts`, dipanggil paling dulu di `api/cron/acara` (tiap 5 menit, pg_cron SQL 042).
- `challenges.slots` di database tetap memakai jam kira-kira; jam sholat asli dipasang saat dibaca lewat `withPrayer()`. `Slot.h` boleh pecahan, jadi pakai `hourNow()`, bukan `getHours()`.
- Tanggal laporan tetap WIB untuk semua orang. Pengingat dibatasi 03.00-22.30 waktu setempat supaya tanggalnya tidak bergeser di WITA/WIT.
- Lokasi anggota tidak dikirim ke layanan luar. Jangan menambah layanan peta untuk ini.

## Tantangan dengan Mode Fokus, tahap 1 (22 Des, v0.25.0, SQL 116_tantangan)
- Aturan & pilihan: `src/lib/challenge.ts` (murni). Server: `challenge-server.ts`, aksi: `actions/challenge.ts`. UI: `components/challenge/`. Kata-kata: `challenge-words.ts` (jangan memakai kata "gagal"; untuk ibadah jangan "jatah libur").
- Satu tantangan = satu baris `habits` dengan `from_challenge`. Fitur baru yang menampilkan / menghitung kebiasaan harus memutuskan apakah baris ini ikut (daftar & batas paket: tidak; laporan harian & skor: ya).
- Tantangan TIDAK memberi poin harian tambahan dan tidak pernah tampil di Papan Juara / Linimasa.
- Hanya ada SATU jenis Tantangan (Ridha, 22 Des). Jangan membuat kartu atau jenis Tantangan kedua; hal tentang satu mimpi ada di `/goals/[id]`.

## Menu Pengingat (22 Des, v0.32.0, SQL 118_pengingat)
- Keputusan Ridha: menu sendiri (bukan bagian Tagihan), karena intinya pengingat. Gratis 1 pengingat, diingatkan hari H saja; selain itu berbayar. Kunci paket: `reminder` (jumlah), `reminder_smart` (H-x, diulang, custom, jam, kategori, usaha).
- Batas supaya tidak tumpang tindih: utang/cicilan = Tagihan & Piutang (hanya DITAMPILKAN di Pengingat, pengingatnya tetap dari `debt-reminders`), janji berjam = Acara, kebiasaan = Tantangan, kerja tim = Tugas Rutin.
- Aturan murni `lib/reminder.ts`; kirim `lib/reminder-send.ts` (tiap 5 menit via `api/cron/acara`, sekali sehari per pengingat, `reminder_sent`). Selesai = `reminder_logs` unik per jatuh tempo, lalu uang lewat `saveTx` yang sama dengan form Catat.
- Belum: PDF panduan pengguna dan marketing brief belum memuat Pengingat. Next SQL = 119.


## Hitung gabungan talangan & uang usaha di pribadi (23 Des, v0.33.0, SQL 119_hitung_gabungan)
- Bawaan terpisah; pilihan per orang per buku (`net_view`). Menyalakannya hanya mengubah tampilan. Pelunasan = baris `offset` dengan `offset_id` sama di `fin_advances` & `fin_holds`; tidak ada transaksi, jadi saldo kantong, laba rugi, dan kekayaan bersih tidak berubah.
- Kode yang menjumlah kedua tabel: hanya `lend` / `hold` yang menambah, SEMUA jenis lain mengurangi. Next SQL = 120.

## QRIS usaha ke kantong pribadi + ACC (23 Des, v0.35.0, SQL 121_qris_kantong_pribadi)
- `fin_routes`: nama QRIS -> kantong pribadi pemegang (`user_id`) + kantong buku tempat pemasukan ditulis. Tiap orang hanya menautkan kantong pribadinya sendiri; orang lain hanya menerima nama dan nama depan pemegang lewat RPC (`fin_routes_list`, `ws_fin_info.routes`). Jangan membuka tabelnya ke anggota.
- Laporan = baris `ws_task_fin` dengan `status` (`pending` / `recorded` / `rejected`), `route_id`, `holder_id`. Kode yang menjumlah `ws_task_fin` WAJIB hanya menghitung `recorded`. `pending` tidak membuat transaksi.
- `ws_fin_decide` (hanya pemegang) memanggil `fin_hold_receive`; pelapor = pemegang langsung tercatat. Tolak membuka lagi pertanyaan uang (`fin_state` null). Setelah di-ACC hanya pemegang yang bisa menghapus.
- UI: `keuangan/kantong/routes.tsx`, `finance/money-approvals.tsx`, `team/money-target.tsx`. Simpan lewat `saveTaskMoney`. Pengingat `lib/ws-money-remind.ts`.

## Laporan uang banyak item, revisi, batalkan (23 Des, v0.36.0, SQL 122_laporan_uang; menggantikan sebagian alur 121)
- Satu pintu simpan: `ws_fin_report(ws, task|null, items jsonb, date)`, atomik, maks 30 item, satu notifikasi per penerima. `ws_task_fin_record`, `ws_task_fin_report`, `ws_task_fin_delete` tinggal pembungkus. Jangan menulis `ws_task_fin` atau membuat transaksi uang tugas dari jalur lain, nanti ACC terlewati.
- Yang berhak ACC = `ws_fin_can_decide(holder, book)`: QRIS pemegangnya, kantong usaha pemilik/pengelola buku. Pelapor yang berhak ACC langsung tercatat. `ws_fin_links.need_acc = false` hanya berlaku untuk item kantong usaha yang berasal dari tugas.
- Status `pending`, `recorded`, `rejected` (di layar: Perlu revisi), `cancelled`. Hanya `recorded` yang boleh dijumlah. `fin_state` tugas tetap `recorded` selama ada item yang belum dibatalkan.
- Batalkan: `ws_fin_cancel(id, alasan, minta_persetujuan)`. Bila meminta persetujuan, `cancel_ask` terisi dan status belum berubah sampai pembuat laporan menjawab lewat `ws_fin_cancel_reply` (tidak setuju mengisi `cancel_reply`). ACC atau revisi menghapus permintaan yang belum dijawab. Uang QRIS yang sudah disetor ditolak (`ws_fin_held`).
- UI: `team/money-rows.tsx`, `team/money-records.tsx`, `team/money-report.tsx`, `finance/money-approvals.tsx`, `/tim/[id]/uang`. Sebelum SQL 122 dijalankan, `reportMoney` memakai fungsi lama per item. Next SQL = 123.

## Papan pengumuman di Aktivitas (23 Des, v0.37.0, SQL 123_papan_pengumuman)
- Hanya untuk info. Jangan menambah status kerja atau jam di sini: itu Tugas dan Acara. Bukan bagian Linimasa.
- Semua tulis lewat RPC (`ws_notice_save/delete/read/remind`); tabel hanya punya izin baca. Penerima dihitung di satu tempat, `ws_notice_people` (penulis tidak dihitung, tim di bawah ikut bila `include_children`, tiap orang dapat `via` = aktivitas yang bisa ia buka). Tujuan notifikasi `/tim/<via>#pengumuman-<id>`; "Sudah baca" ikut membersihkan loncengnya.
- Hak menulis = `ws_is_manager` + `ws_notice_ok` (pemilik Plus). Bila paket pemilik habis, pengumuman tetap bisa dibaca dan dihapus.
- Lonceng selalu; notifikasi HP hanya untuk Penting atau saat ditekan Ingatkan (paling cepat sejam sekali). `sendNoticeReminders` (cron harian): Penting saja, hari ke-1 dan ke-3 (email + WA bila diizinkan).
- Kode: `src/lib/notice.ts`, `notice-server.ts`, `actions/notice.ts`, `components/team/notice-board.tsx`. Maks 20 pengumuman aktif per aktivitas. Ikut backup, tidak dipulihkan. Next SQL = 127.

## Status per poin checklist (23 Des, v0.39.0, SQL 125_status_per_poin)
- `ws_task_items.outcome` = `later` / `handed` / `not_done` / `blocked`, hanya diisi lewat `ws_points_submit` (trigger `ws_items_outcome` menolak perubahan langsung). "Masih harus dikerjakan" = `isPending()` di `lib/checklist.ts` (belum dicentang DAN tanpa outcome). Pakai itu, jangan `!done`.
- `p_finish = true` (Pekerjaan Selesai): minimal satu poin dikerjakan, sisa poin pindah. `false` (Stop kerja / lapor): tugas biasa tidak dipecah, hanya pindah tanggal.
- Tujuan: tugas biasa → kartu `continues_id` (satu kartu per orang + tanggal). Rutin → `ws_item_carry`, ditempatkan `ws_carry_place` saat `ws_repeat_run` membuat jadwal, atau langsung bila jadwal berikutnya sudah terbuka. Rutin tanpa jadwal lagi → kartu lanjutan.
- Poin titipan di rutin bertanda `extra`: tidak ikut ke aturan rutin (`syncRuleFromTask`), template, atau hilang saat aturan diubah (`syncRepeatInstance`).
- `outcome_task` sengaja tanpa foreign key, karena relasi kedua ke `ws_tasks` membuat `ws_tasks(...)` di PostgREST rancu.
- Laporan = `ws_task_reports.kind = 'points'` + `points` jsonb. Menunggu atasan bila ada `not_done` / `blocked`, walau kartunya sudah selesai atau diarsipkan. ACC sesudah laporan = dianggap dibaca.
- Kode: `lib/points-server.ts`, `components/team/points-form.tsx`, `reportPoints` di `actions/unfinished.ts`, `finishTask`.

## Talangan, pinjaman, modal (24 Des 2026, v0.40.0, SQL 126_talangan_pinjaman_modal)
- Arti (keputusan pemilik produk): **talangan** = pengeluaran buku yang dibayar kantong pribadi; **pinjaman** = uang pribadi ke kas usaha yang harus dikembalikan (`pinjam_usaha`); **modal** = uang pribadi ke kas usaha yang tidak ditagih (`tambah_modal`), bisa dikembalikan (`modal_kembali`). Kata "top up" tidak dipakai lagi. `pindah` tidak pernah ditanya.
- Talangan dan pinjaman sama-sama di `fin_advances`. `splitAdvances` (lib/advance-split.ts) membagi sisanya: pengembalian mengurangi yang paling lama dulu.
- Kekayaan: `net` = uang pribadi + piutang + modal (tanpa kas usaha). Modal di usaha sendiri dibatasi uang yang masih ada setelah utang (`lib/equity.ts`): dibelanjakan, rugi, atau diambil pemilik = ikut turun. Modal di usaha orang lain / hanya dikelola = sebesar yang disetor. `total` = `net` + sisa kas usaha sendiri di luar modal/talangan/pinjaman sendiri, tanpa modal partner/investor.
- `NON_FLOW` / `isFlow` di lib/finance.ts = kategori yang bukan pemasukan/pengeluaran. Pakai ini setiap menghitung masuk/keluar.
- `/keuangan/ringkasan` (`lib/book-summary-server.ts`): ringkasan buku non-pribadi untuk pemilik/pengelola. Gratis = bulan ini tanpa rincian per orang.
- Ganti jenis (SQL 127, v0.41.0): `fin_set_own_kind` memakai id transfernya, bukan id pengeluaran. Talangan yang diganti = pengeluaran dan transfer berdiri sendiri (`link_id` null). Next SQL = 128.
- Mengubah catatan `modal_kembali` dilakukan di `updateTx` (bukan RPC 115).

## Susunan halaman Keuangan (25 Des 2026, v0.42.0, tanpa SQL)
- Urutan `/keuangan`: hal yang perlu tindakan (ACC, undangan, lapor hari ini) → pilih dompet → kantong → "Uang Anda dan <buku>" → menu → ringkasan bulan → riwayat. Menggantikan bagian "Semua keuangan Anda" di paling atas (20 Des).
- Fitur keuangan baru = tambah item di `menuGroups` / `menuMore` (`components/finance/money-menu.tsx`). Jangan menambah kartu baru di halaman. Isi `more` untuk yang jarang dipakai; `alert` di sana tetap terlihat saat dilipat.
- Dua arah uang pribadi/usaha selalu di satu kartu `#uang-saya` (`own-money.tsx`): angka terlihat, tombol muncul setelah diketuk. Hanya tampil bila ada angkanya; tanpa angka, jalannya lewat menu "Uang saya".
- Tidak ada daftar yang digeser ke samping di halaman ini, dan nominal tidak boleh terpotong (uji lebar 320).

## Affiliate: komisi selamanya + admin pasang pengajak (25 Des, v0.43.0, SQL 128_affiliate_selamanya)
- Setelah pembayaran pertama pengajak tetap selamanya (hanya admin yang memindahkan, `admin_set_referrer`). Penerima wajib aktif Plus/Pro saat transaksi, kalau tidak komisi hangus (milik EClub). Pencairan wajib Plus aktif.
- Masa kunci: kode umum/platform/ulang tahun tidak mengubah pengajak link; kupon pribadi member lain mengalihkan (dicatat di `referral_changes`).

## Halaman ajakan affiliate + papan peringkat (25 Des, v0.45.0, SQL 130_papan_affiliate)
- `/ajak-tumbuh` (publik): ajakan calon affiliate. Tulisan tanpa janji penghasilan dan tanpa testimoni karangan; Bonus Bertumbuh (tingkat 2 dan 3) dijelaskan apa adanya di `#bonus`. Angka dari Admin > Paket, sebutan dari `lib/sebutan.ts`.
- Papan di `/affiliate#papan` (`affiliate_board`): orang berbeda yang diajak langsung dan sudah membayar; "bulan ini" = pembayaran pertamanya di bulan ini (WIB). Hanya yang aktif Plus/Pro AI, tanpa admin. Nama disamarkan kecuali `profiles.affiliate_board`. Berbeda dari Papan Juara `/juara` (poin game).

## Utang & piutang usaha (25 Des 2026, v0.47.0, SQL 132_utang_piutang_usaha)
- Satu halaman `/keuangan/tagihan`: `?b=` kosong = pribadi (`fin_assets`), `?b=<buku>` = milik buku itu (`fin_book_debts` + `fin_book_debt_pays`). Tautan dari Bisnisku (tab, Laporan), Ringkasan, Pengingat, dan Hari ini menuju ke sini. Jangan membuat halaman kedua.
- Pencatatan tetap berbasis kas: catatan utang tidak masuk laba rugi. Uangnya menjadi transaksi hanya saat dibayar atau diterima (`fin_debt_pay`), dengan kategori aslinya. Pinjaman uang (`kind = loan`) memakai `utang_*` / `piutang_*`. Menghapus atau mengubah transaksinya menyesuaikan sisa (trigger).
- Dibayar dari kantong pribadi = talangan; diterima di kantong pribadi = uang usaha di pribadi. Jadi tidak ada sistem kedua.
- Terisi sendiri: `shop_buy` (Stok dan Produksi, `components/shop/buy-sheet.tsx`), `shop_order_credit` (Kasir dan Pesanan, batal = ikut terhapus), `payroll_unpaid` (gaji draf dihitung langsung, tidak disalin), kasbon = potongan berlabel "Kasbon" di slip.
- Angka untuk layar lain lewat `getBookTotals` (`lib/book-debts-server.ts`). Buku "hanya mengelola" tidak masuk kekayaan pribadi.
- Paket `fin_book_debts`: Gratis 2 aktif (dihitung per pemilik, semua buku), Plus tanpa batas + pengingat + tagih WA, Pro AI foto nota (`/api/ai/nota-utang`, kuota `ai_receipt`).

## Profil toko lengkap (25 Des 2026, v0.48.0, SQL 133_profil_toko)

- Ridha asked for zoom/crop on every business image and a shop profile as complete as Google Business Profile. Logic lives in `src/lib/shop-profile.ts` (hours, open/closed per WIB/WITA/WIT, `normProfile`, attributes, completeness steps, JSON-LD). `shops.hours` (old text) is still filled as a readable summary; the structured hours are in `shops.profile.hours`.
- Images: always use `ImageCropper` / `useCropUpload` (`components/shop/image-upload.tsx`) for new business images. The original is stored next to the crop as `<name>-asli.<ext>` so it can be re-cropped later.
- Reviews are written only through the RPC `shop_review_add` with a finished order code (one per order, re-sending updates it). The owner can reply or report, never delete; only an admin can hide. `shop_stats` holds daily counts only, no visitor data.
- Tiers: filling in the profile = feature `shop` (Plus, Pro AI). Viewing, "Buka sekarang", and writing reviews = everyone. AI writing (`/api/ai/toko`) = Pro AI, 1 credit, locked with 🔒 for others.
- Without SQL 133 the shop keeps working as before and the new tabs show the "jalankan SQL 133" notice.

## Tim bisnis dari Aktivitas (25 Des 2026, v0.49.0, SQL 134_tim_bisnis)
- `/bisnis/tim` = semua anggota Aktivitas yang terhubung (RPC `shop_team_people`), ketuk → `/bisnis/tim/[userId]`: Beri tugas (tugas Aktivitas biasa lewat `addTask`), tugas berjalan, peran operator, Lepas dari tim bisnis (`releaseCrew`).
- Kuota akun gratis per bisnis = fitur `shop_crew_free` (Plus 2, Pro AI 5). Dihitung dari `shop_operators` + `shop_crew` yang tier-nya free; trigger `shop_crew_guard` hanya menolak orang baru. Jangan buat sistem tugas terpisah: tugas tetap `ws_tasks`.
- "Saya hanya mengelola" dipilih sejak membuat bisnis (`src/components/biz/managed-choice.tsx`); buku usaha ikut lewat `syncManagedBooks` (src/lib/biz-connect-server.ts). Next SQL = 135.

## Shift tim & Kasir lengkap (25 Des 2026, v0.50.0, SQL 135_shift_kasir)
- Shift berlaku untuk semua peran. `shop_shift_plans` + `shop_shift_people` = jadwal mingguan, `shop_shift_days` = libur/pengganti satu tanggal, `shop_shifts` = kehadiran nyata. Semua tulis lewat RPC (tabelnya hanya bisa dibaca). Memasukkan orang ke jadwal memakai kuota `shop_crew_free` yang sudah ada.
- Hak lihat: `shop_shift_ok` (ikut bekerja), `shop_shift_boss` (pemilik atau peran Laporan). Anggota lain hanya melihat shift miliknya; Aktivitas hanya menampilkan siapa yang bertugas, tanpa angka uang (`ws_shift_today`).
- Penjualan: selalu lewat `pos_sale` / `shop_order_finish` / `shop_order_settle` (`actions/pos.ts`). Uangnya masuk lewat `shop_money_in`: kantong buku usaha = `fin_book_tx`; kantong pribadi pemilik = `fin_hold_receive` atas nama pemilik. Jangan mencatat uang kasir dari kode aplikasi.
- Uang laci seharusnya = awal + tunai + masuk - keluar - setor. "Dipakai belanja" jadi pengeluaran buku; "Disetor" dan "Tambah" hanya hitungan laci. Selisih dicatat ke Keuangan hanya bila pemilik menekannya (`shift_settle`).
- Cap kasir (`shop_order_stamp`) dilewati saat pemilik memulihkan backup (baris lama).
- Printer (`lib/bt-printer.ts`, v0.69.3): Web Serial untuk printer Bluetooth klasik yang sudah dipasangkan (Chrome Android 138+, laptop; mis. RPP02N Moka), Web Bluetooth untuk printer BLE, RawBT sebagai cadangan di Android, iPhone lewat WhatsApp/AirPrint. Cara yang berhasil diingat di localStorage `eclub_print_via`. Next SQL = 136.

## Kasir cepat dan jujur (25 Des 2026, v0.51.0, SQL 136_kasir_jujur)
- Keputusan Ridha: nama dan nomor HP pelanggan WAJIB; semua transaksi wajib terekam (tidak ada pilihan "jangan catat"); perubahan apa pun harus ACC atasan; "Masuk ke" hanya tampil bila cara bayar sudah punya kantong.
- Alur `kasir/pos.tsx`: Barang, Pelanggan, Bayar. Tiap langkah = satu entri `history.pushState`; draf di localStorage per bisnis + pengguna, dihapus setelah `pos_sale` berhasil. Jangan mengganti langkah dengan state biasa, nanti tombol kembali HP keluar dari Kasir.
- Ubah/batal: UI di `components/shop/order-change.tsx`, server `askChange` / `decideChange`. Pemilik (atau peran `acc` yang bukan kasir transaksi itu) langsung berlaku; lainnya menunggu. Tidak ada yang bisa meng-ACC permintaannya sendiri. Penjualan Bayar nanti/DP hanya bisa dibatalkan, tidak bisa diubah.
- Perubahan selalu lewat `shop_order_apply` di database (stok, uang, piutang, uang laci shift). Trigger menolak operator yang mengubah status selesai/batal langsung.
- Cara bayar tanpa kantong: `shop_payments.tx_id` kosong, tampil di `components/shop/unrecorded.tsx`; tombol Catat sekarang memanggil `shop_money_catchup`.
- Nota gambar digambar di kanvas; logo harus bisa dibaca lintas domain (Supabase Storage sudah boleh). Belum diuji dengan printer asli. Next SQL = 137.

## Koneksi bisnis satu tempat + jam kerja tim (25 Des 2026, v0.52.0, SQL 137_koneksi_jam_kerja)
- Semua sambungan bisnis (kantong, mimpi, Aktivitas + peran, buku) hanya di `/bisnis/terhubung`. `shops.workspace_id` tetap ada sebagai Aktivitas utama, diisi otomatis dari centangan. Satu Aktivitas bisa beberapa baris `shop_links` (beda peran/label): tampilkan per Aktivitas dengan dedupe `ref_id`.
- `workspaces.work_mode`: task (Mulai kerjakan, bawaan; aturan Ridha 13 Des), shift (jam kerja dari `shop_shifts`), none. Pakai `usesTaskTimer(ws)` di setiap pengecekan "harus Mulai kerjakan". Next SQL = 138.

## Kategori toko & ulasan Google (25 Des 2026, v0.52.1, tanpa SQL)
- Shop categories live in `CATEGORY_GROUPS` (`src/lib/shop.ts`). Keys are stored in `shops.category` and `shops.profile.cats`: add new ones, never rename or remove a key. `like` points to the parent category for the permit checklist.
- Google reviews are one link button only (`shops.maps_url`, checked by `googleLink`). Ridha chose this simple version (25 Dec): no Places API, never copy or store Google review text.

## Varian produk & unggah banyak produk (25 Des 2026, v0.54.0, SQL 138_varian_produk)
- Tiap varian = baris `shop_products` sendiri (`parent_id`); induk (`has_variants`) hanya tampilan, tidak punya stok dan tidak bisa dijual. Nama, kategori, satuan, dan tampil/tidaknya varian mengikuti induk lewat trigger `shop_variant_follow` / `shop_variant_push`. Jangan mengubah varian langsung: simpan lewat `shop_variants_save`.
- `getMyShop()`: `products` = yang bisa dijual (produk biasa + varian), `catalog` = kartu (varian menempel di `variants`). Pakai `products` untuk Kasir, stok, laporan; `catalog` untuk tampilan.
- `price` selalu yang dibayar pembeli. `compare_price` = "Harga awal" (kosong bila tidak diskon). Jangan pakai istilah "harga coret" untuk produk (Ridha: ambigu).
- Stok di formulir disimpan sebagai selisih (`stock` dibanding `was`), jadi penjualan selama formulir terbuka tidak hilang.
- Preset jenis produk: `src/lib/variants.ts`. Kategori produk hanya lewat `components/shop/section-picker.tsx`, jangan `<datalist>` (panahnya tidak bisa dibuka di Android bila kolomnya terisi).
- Etalase tamu sempat gagal terbaca sejak SQL 098: policy memanggil `shop_can`, tetapi `anon` tidak diberi izin. Kalau policy tabel publik memakai fungsi baru, beri `grant execute` ke `anon` juga.
- Paket: Gratis lihat contoh, Plus semua varian + unggah banyak, Pro AI tulis dari foto (`/api/ai/produk`, 1 kredit). Next SQL = 140.
- SQL 140 (v0.54.1): halaman publik membaca `shop_products_public` (tanpa `cost`, `recipe`, `min_stock`, `reorder_qty`, `sku`), bukan `shop_products`. Kolom baru yang perlu tampil di etalase harus ditambahkan ke view itu. View baru di Supabase otomatis bisa ditulis: selalu `revoke all` lalu `grant select`. Next SQL = 141.

## Paket hemat / bundling (26 Des 2026, v0.57.0, SQL 143_paket_produk)
- Paket = baris `shop_products` dengan `bundle` `[{id, qty}]` (id produk biasa, varian, atau sejak SQL 155 induk bervarian; bukan paket lain). Baris paket selalu `track_stock=false, stock=0, cost=0` (dijaga trigger `shop_bundle_guard`). Jangan pernah menyimpan stok atau modal paket.
- Angka paket dihitung saat dibaca, di dua tempat yang rumusnya harus sama: `bundleMath` / `fillBundles` (`src/lib/bundles.ts`, dipanggil `groupProducts`) untuk pemilik, dan view `shop_products_public` untuk pembeli. View tidak boleh memuat modal.
- Karena itu `getMyShop().products` memuat paket yang sudah berisi `stock`, `cost`, `parts`. Halaman yang menjumlah stok atau membeli barang harus menyaring `!p.bundle?.length` (Stok, Produksi, laporan nilai stok; `lowStock` sudah mengabaikan paket).
- `shop_orders.items[].parts` hanya diisi trigger `shop_order_bundle`; kiriman dari HP diabaikan. Pesanan lama tetap memakai isi saat dipesan. `shop_stock_out` di SQL 143 menggantikan versi 098: salin dari 143 bila diubah lagi.
- Isi yang dihapus membuat paket berhenti dijual sampai diperbarui (`bundleBroken`). Isi yang dijadikan bervarian berubah jadi "pembeli memilih".
- Ukuran dipilih saat dijual (29 Des, v0.72.0, SQL 155): isi = id induk. `parts[]` di daftar produk membawa `options` + `choices`; pilihannya dikirim sebagai `items[].pick` `[{id varian, qty}]`, diperiksa `shop_bundle_parts`, lalu disimpan sebagai `items[].parts` dengan `of` = id induk. `pick` tidak pernah tersimpan.
- Dua baris pesanan bisa punya id paket yang sama dengan ukuran berbeda. Jangan mencocokkan baris hanya dengan id: pakai `pickKey` (TS) atau `shop_item_same` (SQL). Yang menyimpan ulang pesanan harus mengirim `pick` dari `parts` lama (`cleanPick`).
- UI: `components/shop/bundle-picker.tsx`. Satu paket tidak boleh berisi induk dan variannya sendiri sekaligus. Next SQL = 156.
- Next SQL = 144.

## Pesanan jadi tugas Aktivitas (26 Des 2026, v0.58.0, SQL 144_pesanan_jadi_tugas)
- Catatan per barang = `items[].note`, satu baris satu barang (`noteLines`). `pos_sale`, `shop_place_order`, dan `shop_order_apply` di SQL 144 menggantikan versi 136/057: salin dari 144 bila diubah lagi. Kode yang menyusun ulang `items` wajib membawa `note`.
- Hubungan pesanan dan tugas ada di `shop_order_tasks`, hanya ditulis lewat `shop_order_task_add` (kode `ref` mencegah tugas dobel). Tugasnya tetap `ws_tasks` biasa, jadi ACC, bukti, dan laporan berlaku seperti biasa.
- Hak: `shop_task_ws_ok` = Pengelola Aktivitas itu, atau kasir bisnis yang Aktivitasnya dihubungkan pemilik di /bisnis/terhubung. Kasir bukan anggota tidak boleh melihat tugas internal, hanya tugas yang berasal dari pesanan bisnis itu.
- Detail tugas tidak memuat harga atau nomor HP pelanggan.
- `orderTasksReady()` menyembunyikan catatan per barang dan tombolnya sebelum SQL 144 dijalankan. Next SQL = 145.

## Al-Qur'an (26 Des 2026, v0.59.0, SQL 145_quran)
- Teks: `public/quran/v1/{arab,arti}.json` + `src/lib/quran-meta.json`, dihasilkan `scripts/quran/build.py`. **Jangan mengedit teks dengan tangan.** Isi baru = ubah skrip, jalankan ulang (pemeriksaannya harus lulus), dan taruh di folder `v2`, karena `v1` disimpan permanen oleh browser dan service worker.
- Sumber: diambil langsung dari layanan resmi quran.kemenag.go.id (26 Des 2026), 33 perbaikan hanya spasi dan urutan tanda baca, daftarnya `PATCH` di skrip. Izin edar mushaf digital (tanda tashih LPMQ) sedang ditanyakan Ridha; bila tidak boleh, sembunyikan di Admin > Paket (`quran_enabled`).
- `/quran` di luar kerangka aplikasi dan HTML-nya tidak boleh memuat data pribadi, karena disimpan `public/sw.js` (cache `eclub-quran-v1`) untuk dibaca tanpa internet. Catatan membaca datang dari `syncQuran` sesudah halaman hidup.
- Catatan: `useQuran` (`components/quran/store.ts`) menulis ke localStorage dulu, lalu `syncQuran` menggabungkan dengan akun memakai `gabung` (`src/lib/quran.ts`, dipakai HP dan server). Yang terbaru menang, halaman terbaca tidak pernah hilang, `round` naik setiap khatam atau mulai ulang.
- `stop` = tanda berhenti yang dipasang sendiri, `last` = tempat terakhir dibuka. Lanjut baca memakai `stop` dulu. Tekan Selesai halaman ini memajukan `stop`.
- Teks Arab jangan memakai `text-justify`: Chrome merenggangkan huruf di tengah kata.
- Jangan memasukkan catatan membaca ke Linimasa, Papan Juara, laporan tim, atau segmentasi `lib/blast.ts`. AI tidak menafsirkan ayat.
- 0.59.1: tampilan bawaan `mode: "halaman"` dan `pas` (ukuran huruf dicari supaya satu halaman muat satu layar, paling kecil 17px). `ratakan()` menahan ayat terpilih di paling atas sampai layar disentuh. Riwayat browser: tautan ke `/quran` dari halaman depan memakai `replace`, dan `keDepan()` di pembaca menggantinya kembali ke `/amalan?tab=quran`; jangan diganti `push`, nanti halaman dobel.
- 0.60.0: empat versi `Pref.mode` = `arab | arti | kata | tajwid` (`components/quran/versi.tsx`). `versi` di pembaca = yang benar-benar tampil: kembali ke `arab` saat datanya belum ada atau halamannya terkunci. Gratis bisa mencoba versi `kata` dan `tajwid` di halaman 1 dan 582 sampai 604 (`cobaVersi`), sisanya `limits.full`.
- `kata.json` dan `tajwid.json` dibuat `scripts/quran/kata_tajwid.py`, posisinya mengacu ke `arab.json`. Kalau `arab.json` berubah, keduanya wajib dibuat ulang. `kataArab()` di `src/lib/quran.ts` harus sama dengan `kata()` di skrip, dan urutan `TAJWID` jangan diubah.
- Sumber arti per kata: github.com/sadaqaworks/word-by-word-quran-android (lisensi MIT, hak cipta Sadman Samee, naskahnya di `public/quran/v1/lisensi.txt`), barisnya disusun ulang dan sekitar 400 arti dirapikan. Sumber tajwid: Quran Tajweed Annotations, quran.ws (CC BY 4.0), hanya yang cocok dengan tanda baca Kemenag yang dipakai. Mad thabi'i, mad aridh, dan hukum lain belum diwarnai. Keduanya belum diperiksa ustadz.
- Cara membaca tajwid (0.62.0): `components/quran/tajwid.tsx`, urutannya sama dengan `TAJWID`. Contoh ayat = `src/lib/quran-tajwid-contoh.json` dari `scripts/quran/contoh_tajwid.py`, jangan diketik tangan.
- Safari memutus sambungan huruf Arab di batas warna, jadi di sana ditambah U+200D (`Huruf`). Belum diuji di iPhone asli.
- **Bacaan rutin dan surat lain (1 Jan 2027, v0.95.0, SQL 175, permintaan Ridha):** `stop` = tempat bacaan rutin dan ikut maju selama membaca rutin. `/quran` tanpa alamat ayat = rutin. `/quran?s=..&a=..` (fungsi `url()`), pilihan surat, riwayat, dan ayat tersimpan = surat lain: dicatat di `quran_state.lain` (12 surat, kunci `k` = surat yang dipilih) dan TIDAK boleh mengubah `stop` atau `read`. Kecuali bila alamatnya sehalaman dengan tempat rutin, atau anggota belum punya bacaan rutin (baru diputuskan sesudah catatan akun datang, supaya HP baru tidak menimpa akun). Halaman surat lain tetap masuk target harian dan Tantangan. Semua paket sama. Sebelum SQL 175 jalan, `lain` hanya tersimpan di HP. Next SQL = 176.
- Item yang menyebut Al-Qur'an di `all-in-one.ts` dan `fitur-lengkap.ts` wajib `quran: true` supaya ikut hilang saat disembunyikan. Next SQL = 146.

## Langganan: perpanjang & pindah paket (27 Des 2026, v0.61.0, SQL 146_langganan_nyambung)
- Aturan: paket sama = ditambahkan di belakang; Plus ke Pro AI = Pro AI langsung jalan, sisa Plus digeser ke belakang; Pro AI ke Plus = Plus mulai setelah Pro AI habis. Sisa trial tidak digeser saat membeli Pro AI.
- Hitungan hanya di `_plan_after` (SQL 146). `fulfill_order` di 146 menggantikan versi 047: salin dari 146 bila diubah lagi. Jangan menghitung tanggal di kode aplikasi, pakai `getSubPreview()`.
- Keadaan dan teks pengingat hanya di `lib/sub.ts` (`subState`, `endEvents`, `subMessage`). Pengingat dikirim `/api/cron/daily` 07.00 WIB sesuai `renewal_days`.
- Kabar lunas selalu lewat `afterPaid()`. Next SQL = 147.

## Camilan Teman Tumbuh dari semua aktivitas (27 Des 2026, v0.63.0, SQL 147_camilan_tumbu)
- 4 makanan utama (`FOODS`) tetap dasar misi, bonus hari lengkap, dan poin laporan. Aktivitas lain = `SNACKS` di `src/lib/avatar.ts`, 6 jenis: ibadah, bisnis, kerja, belajar, mimpi, cerita.
- Sumbernya tabel `tumbu_feeds` (orang, tanggal, jenis; tanpa isi), hanya ditulis pemicu `tumbu_feed()`. **Fitur baru yang termasuk aktivitas member: tambahkan satu baris di daftar pemicu lewat SQL baru, jangan menulis dari aplikasi.** Kegagalan pemicu ini tidak boleh membatalkan aktivitas utamanya (ada `exception`).
- Yang dicatat adalah pelakunya (`auth.uid()`), misalnya kasir, bukan pemilik toko. Pekerjaan server tanpa login memakai kolom orang di argumen pemicu.
- `fedOf(feed, snacks)` = suapan untuk suasana hati, kenyang di 4. `growth_score` menambah paling banyak 3 gizi camilan per hari.
- Poin: `claimGame("suap_<jenis>")`, 2 poin, jatah paket `tumbu_camilan`. Ibadah dan cerita `points: false` karena poinnya sudah masuk dari `amalan_*` dan `diary`. Jangan memindahkan poin camilan ke `game_base_points`: saldo member bisa turun saat paketnya berubah.
- Tantangan tidak punya jenis sendiri karena sudah mencentang Kebiasaan. Next SQL = 148.

## Syarat Trial Plus (27 Des 2026, v0.64.0, SQL 148_syarat_trial)
- Tiga syarat: `setup_done` ada, hari aktif >= `trial_min_active` (bawaan 7), umur akun >= `trial_min_age` (bawaan 7). Hari aktif = yang lebih kecil antara hari terisi dan `profiles.active_days` (hari membuka), supaya catatan bertanggal mundur tidak menambah.
- Hitungan hanya di `trial_check()`. Jangan menghitung ulang di aplikasi. Sebelum SQL 148 dijalankan, tawaran trial tidak muncul. Next SQL = 149.

## Warna per paket + layar selamat naik paket (27 Des 2026, v0.65.0, tanpa SQL)
- `[data-tier="free|plus|pro"]` di `globals.css` mengganti variabel warna. Dipasang di pembungkus `AppShell` (langsung benar dari server) dan di `<html>` lewat `TierTheme` (untuk jendela portal). Halaman publik tanpa atribut = warna merek, sama dengan Plus. Admin tanpa paket memakai warna Plus.
- **Komponen baru di dalam aplikasi: pakai `bg-brand`, `text-brand`, `accent-brand`, atau `var(--color-brand)`, jangan `#8b2220`.** Bagian yang harus memakai warna paket tertentu cukup diberi `data-tier`.
- `TierWatcher` (`components/tier-theme.tsx`) bertanya ke `nextTierMoment()` hanya saat paket atau tanggal aktif berubah (ditandai `localStorage eclub_tier_seen`). Yang sudah dirayakan disimpan di `user_metadata.tier_seen`, jadi sekali untuk semua HP. Turun paket dicatat diam-diam supaya naik lagi tetap dirayakan. Data ini hanya untuk tampilan, jangan dipakai untuk hak akses.

## Personalisasi & pilihan notifikasi (27 Des 2026, v0.67.0, SQL 150_pilihan_notifikasi)
- **Agama belum dipilih (`getFaith()` = null) tidak boleh dianggap Islam di tampilan.** Minta pilih dulu (`components/ikhtiar/faith-pick.tsx`) atau pakai isi yang netral. `getHajatCtx().chosen` = sudah memilih. Pengingat sholat yang dinyalakan sendiri sebelum memilih tetap dikirim.
- Fitur baru yang khas satu agama atau jenis kelamin: periksa `getFaith()` dan `getAvatarState().gender` (jenis kelamin Profil; `avatar.gender` hanya tampilan avatar). Kosong = jangan ditampilkan.
- Ajakan harian (bukan pengingat yang dibuat sendiri) hanya untuk yang sudah memakai fiturnya: contoh `ikhtiarUse()`, 14 hari terakhir. Yang belum pernah memakai hanya mendapat perkenalan 2 kali seminggu (`ikhtiar_kenal`, v0.67.1): `ikhtiarNever()` di server, jatah mingguan `kenalDue()` di HP (localStorage, jadi dihitung per HP).
- Pertama memilih agama: `FaithPick` bertanya "Mau diingatkan?", lalu `saveFaith(faith, notif)` menyimpan keduanya sekaligus. Ditutup sebelum menjawab = belum ada yang tersimpan.
- `notif_prefs.off` = jenis yang dimatikan. Jenis ditentukan dari `tag` di `kindOfTag()`. **Notifikasi HP baru: beri `tag` yang cocok dengan salah satu aturan di `src/lib/notif-kinds.ts`.** Tag yang tidak dikenal selalu dikirim (untuk kabar penting). Lonceng tidak terpengaruh.
- Next SQL = 152 (151 dipakai v0.68.2).

## Tampilan sederhana di semua halaman (27 Des 2026, v0.68.0, tanpa SQL)
- **Penjelasan tidak ditulis di bawah judul.** Pakai `<Info>` (`components/info.tsx`) di dalam judulnya, atau `<TitleInfo title>` untuk judul yang bisa turun baris. `PageHeader desc` otomatis menjadi tanda tanya.
- Yang TIDAK boleh disembunyikan di `Info`: peringatan data dihapus, uang keluar, langkah wajib, dan status. Untuk halaman seperti itu pakai `<PageHeader show>`.
- Urutan Hari ini: sedang berjalan (timer, shift, ACC), salam, kabar + 4 laporan (`status-box.tsx`), perlu perhatian, daftar kerja, acara, tantangan aktif, Rutinitas, layanan, Keuangan, satu ajakan paket.
- **Fitur harian baru = satu baris di kartu Rutinitas** (`section#kebiasaan`), bukan kartu baru. Hal yang menunggu keputusan masuk ke "perlu perhatian". Ajakan paket masuk ke variabel `offer` (hanya satu yang tampil).
- Tombol fitur Hari ini (v0.68.1): 7 tombol pilihan member + Menu. **Fitur baru yang punya halaman sendiri: tambah satu baris di `ALL` pada `src/lib/today-menu.ts`** dengan tampilan yang boleh melihatnya (full, lite, simple). Pilihan ada di `user_metadata.today_menu`, dibaca dari token lewat `getMe()`, jadi HP lain ikut paling lambat saat tokennya diperbarui. Selalu disaring `menuFor()`.
- Daftar tautan memakai `MenuRow` di dalam `card divide-y`. Tindakan yang jarang dipakai masuk `Popover` "⋯" atau `<details>`. "Cara kerjanya" selalu dilipat.

## Pemeriksaan sebelum rilis (27 Des 2026, v0.68.2, SQL 151_rapikan_izin)
- **Jangan pakai `redirect()` di `page.tsx` dalam `(app)`.** Karena ada `loading.tsx`, halaman dialirkan bertahap dan redirect server saat dibuka langsung membuat layar putih (React #310). Pakai `return <Go to="/tujuan" />`. Untuk alamat lama yang selalu pindah, pakai `redirects` di `next.config.ts`. `redirect()` di server action dan route handler tetap aman.
- **Query yang bisa lebih dari 1.000 baris wajib lewat `pageAll()`** (`src/lib/page-all.ts`). Supabase memotong diam-diam di 1.000 baris, jadi totalnya salah tanpa error.
- Cron pagi: `wa(untilSec)` membatasi waktu tiap kelompok kiriman. Tambahan kiriman baru harus memakai batas ini; Vercel menghentikan fungsi di 60 detik.
- `status-suggest.ts`: kata penyangkalan ada di `NOT`, pengecualiannya di `NOT_OK`. `guessCategory()` mencocokkan kata utuh; kata kunci 3 huruf ke bawah harus persis.
- Pesanan etalase online memberi tahu pemilik dan operator berperan kasir lewat `notifications` + `biz_outbox` tanpa WA.
- Next SQL = 153 (152 dipakai v0.69.0).

## Tujuh perbaikan rilis (28 Des 2026, v0.69.0, SQL 152_cek_nomor_wa_stok_habis)
- **Nomor WhatsApp dicek dengan kode** (`src/lib/wa-verify.ts`, `components/wa-verify.tsx`). `profiles.wa_verified_at` hanya diisi server lewat `wa_code_check()`; pemicu mengosongkannya saat nomor berganti. Kode tidak pernah menghalangi pendaftaran: bila WhatsApp mati, SQL belum jalan, atau kode gagal terkirim, anggota tetap lanjut.
- `sendWa()` dan `sendWaBlast()` menahan nomor yang belum dicek. Pakai `{ unverified: true }` HANYA untuk kode dan untuk membalas orang yang menulis lebih dulu.
- **Catatan uang tanpa "catat"**: aturannya di `src/lib/money-note.ts`, sengaja ketat karena nomor EClub juga dipakai melayani pembeli. Ragu = jangan dibalas. Menambah kata: uji kalimat seperti "sudah transfer 79rb" dan "harga plus 79rb?" tetap diabaikan.
- **Batas pesan toko online**: `withOrderMax()` di `src/lib/shop.ts` untuk tampilan, pemicu `shop_order_stock_guard` untuk database (hanya channel `online`; Kasir tidak dibatasi).
- **Halaman depan disimpan di CDN** (`revalidate = 300`). Di `src/app/page.tsx`, `src/app/layout.tsx`, dan komponennya jangan membaca `cookies()`, `searchParams`, atau `createClient()` dari `supabase/server.ts`; pakai `createPublicClient()` (`supabase/public.ts`) untuk data umum. `getSettings()` dan `getFeatures()` sudah memakainya. Halaman lain di luar `(app)` yang harus selalu segar wajib menulis `export const dynamic = "force-dynamic"`.
- Menyapa anggota: `sapa("Halo", nama)` dan `panggil(nama)` dari `src/lib/greet.ts`. Jangan memakai pengganti "Sahabat".
- Push pagi memakai `splitAway()` (`src/lib/push.ts`), batas 14 hari.
- Halaman Paket: bagian panjang masuk `<Fold>`. Tawaran baru masuk ke daftar pendek `PLUS_SHORT`, bukan paragraf.

## Tombol kembali menutup pop-up (28 Des 2026, v0.69.1, tanpa SQL)
- **Setiap pop-up, lembar, atau layar penuh baru wajib memasang `<BackLayer onBack={tutup} />`** (`src/lib/back-layer.ts`) di dalam isinya, atau `useBackLayer(open, tutup)` di komponennya. Tanpa itu, tombol kembali HP memindahkan halaman di belakangnya.
- Satu tumpukan untuk seluruh aplikasi: yang paling atas ditutup dulu. Tiap lapisan = satu penanda riwayat `eclubLapis`; perpindahan antar penanda ditahan dari router Next. Jangan memasang pendengar `popstate` sendiri untuk pop-up.
- Layar yang perlu bertanya dulu atau membuka halaman lain saat ditutup: `useBackGuard` (`src/lib/use-back-guard.ts`), sekarang memakai tumpukan yang sama.
- Pop-up yang muncul sendiri di Chrome Android sebelum layar disentuh memakai `CloseWatcher`, karena Chrome melewati penanda riwayat yang dibuat tanpa sentuhan.
- Lembar Kasir (`pos.tsx`) tetap memakai langkah riwayatnya sendiri.
- Kalimat AI yang disimpan sekali sehari ditampilkan lewat `greetNow()` (`src/lib/format.ts`), supaya sapaannya mengikuti jam dibaca.

## Halaman terbuka bertahap (28 Des 2026, v0.69.2, tanpa SQL)
- **Hari ini dibagi dua.** `today/page.tsx` hanya kerangka: salam, kotak kabar, 4 laporan. Semua kartu lain ada di `today/sections.tsx`, masing-masing komponen async di dalam `<Part>` (`components/part.tsx`: Suspense + tombol "Coba lagi" bila gagal). **Jangan menambah `await` data baru di `page.tsx`**; buat bagian baru di `sections.tsx`.
- Bagian di bawah daftar kerja memanggil `await topReady()` dulu, supaya query-nya tidak berebut dengan daftar kerja.
- Data yang dipakai lebih dari satu bagian harus lewat fungsi `cache()` tanpa argumen objek/array (argumen dibandingkan per rujukan). Karena itu argumen ketiga `getMyAgenda` sekarang teks.
- `warm(...)` (`lib/warm.ts`) memulai loader `cache()` lebih awal di halaman yang datanya berurutan. Isinya hanya loader yang memang dipakai halaman itu.
- `createClient()` server memakai `cache()`: satu klien per permintaan halaman. Kolom tambahan profil dibaca sekali lewat `getMe()` (`ext`); jangan query `profiles` sendiri untuk kolom yang sudah ada di sana.
- `status-box.tsx` menerima promise dan membacanya dengan `use()`. `hash-open.tsx` dan `food-focus.tsx` menunggu tujuan yang datang belakangan.
- `runRepeats()` mengembalikan true hanya bila ada yang berubah; daftar tugas dibaca bersamaan dan dibaca ulang hanya bila true.
- Next SQL = 153.

## Pemberitahuan: geser untuk hapus + hilang sendiri (28 Des 2026, v0.69.4, SQL 153_kabar_hilang_sendiri)
- `NoticeList` (lonceng + Aktivitas) membungkus tiap baris dengan `SwipeRow` (`components/swipe-row.tsx`). Geser = hapus tanpa konfirmasi, diganti tombol Urungkan 5 detik. Semua paket.
- Server baru menghapus setelah 5 detik, atau saat daftar ditutup / aplikasi ditinggalkan (`deleteNotices`). Yang serupa ikut terhapus sampai `created_at` baris itu.
- `AktivitasTabs` mengabaikan geseran yang mulai di `[data-swipe-row]`. Geseran baru di seluruh halaman wajib melakukan hal yang sama.
- `notifications.resolved_at` terisi = tidak ditampilkan lagi (beres atau digeser). Barisnya tidak dibuang; `biz_daily_reminders` masih menengok "⚠️ Stok menipis" yang lama.
- **Kabar yang meminta tindakan hilang untuk semua penerima begitu satu orang membereskannya.** Diatur pemicu `zz_notif_*` di database, jadi berlaku dari aplikasi, WhatsApp, dan cron: ACC tugas, rutin terlewat, laporan belum selesai, izin hapus, poin/titipan, tindak lanjut, laporan uang, ubah/batal transaksi kasir, pesanan online, stok, produksi, shift, bukti yang akan dihapus, usulan rapat, Pengingat.
- **Kabar baru yang meminta tindakan wajib ditambahkan ke fungsi `notif_check_*` / `notif_*_trg` yang sesuai** (dicocokkan lewat alamat tanpa `#...` + awal judul). Mengganti judul kabar di atas = ganti juga polanya.
- Cadangan untuk atasan Aktivitas Induk kini `/today?tugas=<id>#acc`, supaya bisa dibereskan per tugas.
- Notifikasi yang sudah tampil di layar HP tidak bisa ditarik kembali; yang hilang adalah yang di lonceng.
- Next SQL = 154.
- SQL 152 dan 153 sudah dijalankan Ridha (29 Des 2026).
- 29 Des 2026: Vercel sempat menahan akun ("Account is blocked"), jadi merge PR 264 tidak ikut dibangun. Kalau fitur yang sudah di-merge tidak muncul, cek dulu status Vercel di commit merge-nya sebelum mencari bug.

### Lonceng ikut beres sendiri (1 Jan 2027, v0.92.0, SQL 171_kabar_ikut_beres)
- Pemicu 153 hanya menangkap perubahan setelah dipasang. `notif_sync(user, path)` mencocokkan semua kabar yang masih menyala dengan keadaan sekarang, termasuk kabar lama. Dijalankan sekali untuk semua orang di SQL 171, lalu lewat `notif_refresh` (orang yang masuk saja) dari `components/notice-sync.tsx` -> `/api/pemberitahuan`: saat aplikasi dibuka, saat kembali, dan saat pindah halaman (maksimal 5 menit sekali).
- Membuka halaman rinci (pola `DETAIL` di `notice-sync.tsx`) menandai kabar halaman itu terbaca. Jangan menambahkan halaman umum seperti `/today` atau `/tim`.
- Kabar yang meminta tindakan = `resolved_at` (hilang). Kabar biasa = `read_at` setelah 1 hari (tetap di daftar).
- **Kabar baru yang meminta tindakan: tambahkan syarat beresnya di `notif_check_task` (tugas) atau `notif_sync` (lainnya). Kabar biasa: tambahkan awal judulnya ke daftar "Kabar biasa" di `notif_sync`.**
- `notifications_no_double` menggabungkan kabar belum dibaca yang judul dan alamatnya sama. Jadi nama barangnya wajib ada di judul bila bisa ada dua sekaligus (contoh: "Hari ini jatuh tempo: <nama>").
- SQL 171 sudah dijalankan Ridha (1 Jan 2027). Hasilnya dipakai untuk SQL 172_kabar_satu_per_hal (v0.92.1): `notif_sync` versi lengkap terbaru ada di 172, ubah dari sana.
- **Pengingat bertahap untuk satu hal wajib punya kunci di bagian "Pengingat bertahap" `notif_sync`**, supaya hanya yang terbaru menyala. Kabar terbaru yang belum dibereskan tidak boleh padam karena umur (Ridha, 1 Jan 2027); batas waktu hanya untuk kabar biasa dan shift yang sudah lewat. Next SQL = 173.
- Dibuka = padam hari itu, lalu menyala lagi besoknya kalau urusannya belum selesai (Ridha, 1 Jan 2027). Daftar judulnya ada di awal `notif_sync`; kabar baru yang meminta tindakan wajib masuk ke daftar itu DAN punya syarat beres, kalau tidak ia menyala terus setiap hari. Hanya menyala di lonceng, tanpa push.

## Desain nota (29 Des 2026, v0.70.0, tanpa SQL)
- Semua pilihan di `shops.pos` (tipe `NotaStyle`, `lib/shift.ts`), diubah lewat `savePosSettings` yang hanya mengganti isian yang dikirim. Form: `kasir/pengaturan/nota.tsx`.
- `receiptLines` = isi cetak thermal, `drawThermal` = tiruannya di layar, `drawReceipt` = gambar WhatsApp. Kalau menambah pilihan, ubah ketiganya.
- `logoBits` membuang warna latar yang rata, karena bidang hitam besar di RPP02N keluar bergaris. "powered by eclub.co.id" selalu tampil dan tidak bisa dimatikan (permintaan Ridha).

## Sekali mulai untuk Kasir dan Aktivitas (29 Des 2026, v0.71.0, SQL 154_sekali_mulai)
- Memakai `workspaces.work_mode = 'shift'` (SQL 137), bukan sistem baru. Kartu `components/shift/one-start.tsx` di `/bisnis/shift` mengubah semua Aktivitas milik pemilik yang terhubung ke bisnis itu dan masih mode task. Mode `none` tidak disentuh.
- Berlaku untuk semua anggota Aktivitas itu. Timer per tugas mati, jadi jam kerja hanya dari `shop_shifts` dan tidak dobel.
- `shift_stats_raw`: tugas masuk ke shift menurut `coalesce(review_at, done_at)`, termasuk yang menunggu ACC (`wait`). Next SQL = 155.

## Shift dan Aktivitas saling mengingatkan (29 Des 2026, v0.73.0, SQL 156_sambung_shift_tugas)
- Satu pop-up `components/shift/bridge.tsx` di AppShell. Server action mengirimnya lewat `?sambung=mulai|selesai|beres-<aktivitas>`, komponen klien lewat `sambungShift()` di `lib/shift-bridge.ts`. Isinya diputuskan `lib/shift-bridge-server.ts` + RPC `shift_bridge`. Jangan membuat pop-up kedua.
- Selalu bertanya, tidak pernah otomatis (Ridha). Shift hanya ditawarkan bila orangnya terjadwal: paling cepat 3 jam sebelum mulai dan jamnya belum lewat. Hanya Aktivitas yang terhubung ke bisnis itu. Jeda tidak bertanya.
- Jawaban "nanti" diingat per shift di HP; setelah jam shift habis ditanya lagi. Saat Stop kerja membuka isian lapor, pertanyaan shift menunggu laporannya terkirim.
- Uang laci 0 = `opening_cash` kosong (tanpa laci). Bila ternyata menerima uang tunai, `shift_end` tetap mencocokkan dengan modal awal 0. `MoneyInput` punya `zero` supaya angka 0 terlihat. Next SQL = 157.

## Keuangan yang langsung dipahami (30 Des 2026, v0.74.0, SQL 157_cocokkan_saldo_uang_lewat)
- Istilah (Ridha): **Buku** = Pribadi/usaha/keluarga/kas, **Kantong** = Mandiri/tunai/GoPay. Jangan memakai "dompet" untuk buku.
- `buildStory` (`lib/finance-story.ts`) = satu-satunya hitungan perjalanan uang. Dipakai layar Keuangan dan laporan. Setiap catatan masuk ke tepat satu baris, jadi awal + masuk - keluar + lainnya = akhir.
- **Uang lewat** = kategori `lewat` (masuk, keluar, dan pindah dari Pribadi ke kas usaha). Termasuk `NON_FLOW`: bukan pemasukan, belanja, atau laba. Sisanya (`getPass`) dikurangkan dari kekayaan dan menjadi kewajiban di neraca. Beda dengan `titipan` (uang usaha di kantong pribadi, SQL 071). "Ini bagian saya" = `fin_pass_keep`.
- **Cocokkan saldo** = `fin_pocket_match`: `opening` membuat/menambah `saldo_awal` sehari sebelum catatan pertama, `adjust` membuat `penyesuaian` hari ini. Keduanya bukan pemasukan. Tanggalnya di `fin_pockets.checked_at`.
- `isPay` (gaji diri dari kas usaha) dihitung pemasukan di buku Pribadi.
- Laporan: `onePage` (`lib/finance-onepage.ts`), `getBalance` (`lib/finance-balance.ts`, neraca + umur piutang, dipakai halaman, PDF, Excel, AI), `lib/finance-compare.ts`. Neraca selalu posisi hari ini. Nilai stok tidak masuk neraca karena belanja stok sudah jadi biaya.
- Paket: layar, uang lewat, cocokkan saldo = semua. Laporan 1 halaman + rekening koran Pribadi bulan berjalan = Gratis. Buku lain, periode lain, laporan lengkap, Excel = Plus. `/api/ai/laporan` = Pro AI, 1 kredit, hanya mengirim jumlah per kategori.
- Kategori khusus baru wajib ditambahkan ke `NON_FLOW`, `retention_old_tx`, `backup_restore_rows`, dan `fin_tx_edit_move`. Next SQL = 158.

## Pengingat dan tenggang waktu shift (31 Des 2026, v0.75.0, SQL 158_pengingat_tenggang_shift)
- Tenggang: `shops.pos.shift_grace` (menit, 0-60, bawaan 10 = `GRACE_DEFAULT` dan `shop_shift_grace`). `late_min` disimpan 0 bila masih dalam tenggang, jadi tampilan cukup memeriksa `late_min > 0`. Lewat tenggang, terlambat dihitung penuh dari jam mulai.
- `shop_shift_tick`: soon (30 menit sebelum), near (sekitar 5 menit, jendela 7 menit karena cron tiap 5 menit), late (setelah jam mulai, ke orangnya), absent (30 menit atau selama tenggangnya, ke pemilik). Judul harus tetap cocok dengan pola di SQL 153.
- `shop_shift_plans.time_set_at` = kapan jam mulai terakhir disimpan. Jadwal yang disimpan setelah jam mulainya: petugas tetap diingatkan, pemilik tidak dikabari, terlambat dihitung dari saat disimpan.
- Pop-up "Waktunya mulai shift" (`getDueShift`, di `components/shift/bridge.tsx`) dicek saat aplikasi dibuka, jadi tidak bergantung pada tombol Mulai kerjakan. Cuma memakai `my_shift`.

## Data pelanggan cukup dibetulkan sekali (31 Des 2026, v0.76.0, SQL 159_betulkan_pembeli)
- `shop_orders` menyimpan salinan `buyer_name` / `buyer_wa`. Mengubah `shop_customers` menjalankan trigger `shop_customer_sync` (pesanan yang masih memakai isi lama), lalu `shop_order_buyer_sync` (piutang `fin_book_debts`).
- Betulkan dari pesanan = `shop_order_buyer_fix` (`BuyerFix`), dari Pelanggan = `shop_customer_fix`. `{dup}` = nomor milik pelanggan lain, layar bertanya dulu sebelum digabung. Isi lama disimpan di `shop_orders.buyer_log`, hanya ditulis trigger. Tidak perlu ACC karena uang, stok, dan isi pesanan tidak berubah.
- Tugas dari pesanan: `shop_order_task_edit` (judul, poin), `shop_order_task_counts` (daftar Pesanan; null = SQL belum jalan).

## Ruang produksi (31 Des 2026, v0.78.0, SQL 161_produksi_tim)
- Satu komponen `components/biz/production-board.tsx` (tab Produksi, Bahan baku, Produk) dipakai `/bisnis/produksi` dan `/tim/[id]/produksi`. Jangan membuat tampilan produksi kedua.
- Ruang tim hanya untuk Aktivitas berperan `produksi` di `shop_links`, dan pemilik usahanya masih Plus. Anggotanya (juga yang Gratis) melihat produk, bahan, dan stok lewat `ws_production_kit`, tanpa harga, modal, atau HPP. Jangan menambah kolom harga ke RPC itu.
- `ws_production_start`: anggota aktif mana pun boleh memulai. Tugasnya atas nama dia (supaya bisa mengisi jumlah jadi), usulan yang belum jadi tugas dipakai lagi, pemilik diberi tahu. Next SQL = 162 (160 tidak dipakai).

## Catat uang terbaca di Taman (31 Des 2026, v0.82.0, SQL 165_catat_uang_terbaca)

"Uang" di Taman dan Hari ini = ada `fin_transactions.tx_date` hari ini ATAU baris `fin_checks` hari ini. Pemicu `fin_mark_today` mengisi `fin_checks` dengan `auto = true` saat catatan bertanggal lain dibuat, tabungan mimpi disisihkan, atau saldo dicocokkan. `auto = false` tetap berarti tombol "Tidak ada transaksi"; jangan menganggap semua baris `fin_checks` sebagai tanpa transaksi. `getConsistency` mengurutkan terbaru dulu karena Supabase membatasi 1.000 baris per permintaan.

## Satu kartu produksi (31 Des 2026, v0.80.0, SQL 163_produksi_satu_kartu)
- Sekali mulai = satu `batch_id` = satu kartu = satu tugas. Tiap barang tetap satu baris `shop_productions`. Pengelompokan hanya lewat `productionCards()` (`lib/biz-connect.ts`), tampilan hanya lewat `components/biz/production-card.tsx`.
- Semua mulai produksi lewat `startProduction` → RPC `shop_production_batch`. Tanpa SQL 163, satu barang jatuh ke jalur lama (`createProduction` / `ws_production_start`).
- `shop_production_finish` sekarang menutup tugas hanya setelah tidak ada barang `plan`/`suggest` di tugas itu. SQL 107 tidak boleh dijalankan ulang sesudah 163 tanpa menjalankan 163 lagi.

## Peta Income, Target, dan Evaluasi satu alur (31 Des 2026, v0.79.0, SQL 162_arah_uang)
- Alur: Peta Income (`/income`, menu Keuangan) menunjukkan kekurangan, dijadikan Target (`/target`), lalu dilihat lagi di Rapor Mingguan. Jangan membuat isian penghasilan kedua.
- `getIncomeNow()` (`lib/income-notes-server.ts`) = satu-satunya angka penghasilan dan pengeluaran untuk fitur lain. Urutan: rata-rata bulan yang lengkap, taksiran yang diketik, bulan berjalan. Hanya buku Pribadi; uang usaha dihitung saat jadi gaji diri.
- `daily_targets` sekarang boleh beberapa baris (`id`, `kind` sell/money, `product_id`, `amount`, `source` personal | cat:x | book:id). Batas paket: fitur `targets` (Gratis 1), dijaga trigger. Progres hanya dari `getTargetsNow()`; tampil lewat `TargetRow` / `TargetCard`.
- `/rencana` pindah ke lipatan `/target#ide`. Link lama tetap jalan.
- Evaluasi = `assessment_results` kunci `weekly_review`, answers `{week, focus, win, fix, prev_ok}`. `week` = Senin minggu fokusnya (`focusWeek` di `lib/week.ts`): Jumat sampai Minggu untuk minggu depan, Senin sampai Kamis untuk minggu ini. Satu baris per minggu.
- Hari ini: satu kartu `today/week.tsx` (fokus, evaluasi, target). Pop-up `ReviewSheet` terbuka sendiri hanya hari Minggu, sekali, dan hanya bila tidak ada pop-up lain. Tidak untuk tampilan undangan (`simple`). Next SQL = 167.
- Nama yang dilihat member: menu dan halaman = Evaluasi, isian mingguannya = Rapor Mingguan. Jangan menulis "Evaluasi minggu ini". Penjelasan tiap bagian ada di `<Info>`, dan alur lengkapnya di artikel `mimpi-ke-hari-ini` (`lib/guide.ts`).
- Usaha milik sendiri atau hanya dikelola: tanya `getOwnBiz()` (`lib/own-biz.ts`), jangan memakai bisnis yang sedang dibuka (`getMyShop`) untuk saran pribadi. Usaha kelolaan tidak dipakai untuk saran target, fokus minggu, atau saran AI.
- Action Plan (v0.85.0, dipilih Ridha): Target = tujuan; Tantangan & Kebiasaan, Aktivitas, Acara, Ikhtiar Langit = cara menjalaninya. Di Menu hanya tampil sekali, di grup Action Plan. `components/links/action-plan.tsx` di `/target` hanya membaca, penghubungnya `dream_id` tiap fitur. Link `?mimpi=<id>` di `/tim`, `/tim/acara`, `/tantangan`, `/amalan` membuka isian dengan mimpi terpilih.

## Tautan sampai di tempat yang benar (31 Des 2026, v0.85.1, SQL 167_kabar_bisnis_tepat)
- `#bagian` di alamat diurus satu kali oleh `components/hash-open.tsx` di AppShell. Jangan memasangnya lagi per halaman. Bagian yang mengurus `#` sendiri memakai `data-hash-self` dan mendengarkan `hashchange`.
- Halaman baru di `src/app/(app)` wajib ditambahkan ke `PROTECTED` (`lib/supabase/middleware.ts`). Tanpa itu, member yang belum masuk tidak kembali ke halaman tujuannya. `next` membawa `?...` juga.
- Halaman Bisnisku memakai bisnis yang sedang dibuka (cookie). Tautan dari luar Bisnisku ke satu bisnis memakai `/api/bisnis/pilih?id=<bisnis>&ke=...`. Rincian pesanan dan shift pindah bisnis sendiri. `biz_alert` menambah `#bisnis-<id>`, dibaca `components/shop/biz-tabs.tsx`.
- Tautan ke Keuangan dari usaha wajib membawa bukunya (`?b=` atau `?w=business`). `/keuangan` saja berarti Pribadi. Next SQL = 168.

## Halaman langsung merespons (31 Des 2026, v0.85.2, tanpa SQL)
- **Judul muncul seketika.** `app/(app)/loading.tsx` menampilkan judul dari `lib/page-titles.ts`. Halaman baru: tambah satu baris di sana.
- **Folder yang punya halaman di dalamnya wajib punya `loading.tsx`** (`export { default } from "@/app/(app)/loading";`). Tanpa itu, pindah halaman di folder yang sama (Keuangan ke Tagihan) tidak menampilkan apa pun sampai datanya selesai.
- **Jangan memanggil API berat dari kerangka aplikasi di setiap pindah halaman.** Dulu `StepBar` dan `StepNext` masing-masing memanggil `/api/journey`: sekitar 160 query per ketukan, walau setup sudah lama selesai. Sekarang `SetupProvider` (`components/step-bar.tsx`) membaca sekali, dan tidak sama sekali bila `isSetupDone()`.
- `cache()` dari React tidak berlaku di route handler dan server action. Di sana jangan memanggil dua loader yang berbagi data; simpan hasilnya di variabel.
- `start(query)` (`lib/warm.ts`) memberangkatkan query sekarang dan hasilnya di-await belakangan. Pakai ini, bukan `warm`, untuk fungsi yang juga dipanggil dari action.
- `target/page.tsx`: data baru untuk formulir masuk ke `MakerForm`, bukan ke `TargetPage`.
- `nav-progress.tsx` membuat pembaruan kecil 8 detik sesudah ketukan. Itu menutup masalah React yang menahan halaman yang sudah selesai diunduh. Boleh dicoba dihapus setelah React/Next naik versi, ukur dulu dengan pindah tab di `/tim/[id]`.
- Next SQL = 168.

## Event berpaket dan halaman Nyala Lagi (31 Des 2026, v0.89.0, SQL 168_event_paket)
- `/nyala-lagi` = halaman penjualan (statis, diperbarui tiap 60 detik), `/nyala-lagi/daftar?paket=solo|guided` = pilih paket dan bayar. Halaman penjualan event lain: isi `events.slug` dan tambahkan di `EVENT_PAGES` (`lib/event-offer.ts`).
- Isi pelatihan (arahan Bryan, 1 Jan 2027): sekitar 80% fakta, data, dan cara orang nyala lagi; EClub hanya alat kecil (5 menit). Angka di halaman berasal dari sumber yang ditautkan, buka lagi sumbernya sebelum mengubah.
- Harga yang ditagih hanya dari `register_event(p_event, p_tier)`: harga awal (`early_price` sampai `early_until`), harga normal, harga Plus, atau `guided_price`. `offerNow()` hanya untuk tampilan.
- Bonus (SQL 170, menggantikan Plus otomatis dari SQL 168): `events.bonus_solo` / `bonus_guided` / `bonus_days`, diatur di Admin > Jadwal. Saat lunas, `orders_fulfill_items` mencatat baris `event_bonuses`. Member mengaktifkan sendiri lewat `claim_event_bonus` (kartu `EventBonusCard` di `/event` dan `/today`), masa aktif dihitung `_plan_after`. Hari aktif = `_filled_days` sejak hari acara, sama dengan hitungan Trial. Nilai bonus di halaman = harga sesudah kupon umum, jangan memakai harga coret.
- `ILMU` di `/nyala-lagi` = yang benar-benar ada di slide, lembar kerja, dan Kartu Saku. Tujuh bahan bonus (`BAHAN`) berasal dari `digital_items`.
- Bahan siap pakai (v0.93.0, SQL 173): `digital_items` dijual satuan di `/bahan` (`buy_digital`, produk pesanan `bahan`, pemicu `orders_fulfill_digital`). Peserta acara dengan `event_slug` yang sama mendapatnya sejak hari acara. File di bucket tertutup `bahan`, diunduh lewat `/api/bahan/[id]`, diunggah di Admin > Mentoring & Event. Repo ini publik, jangan menaruh filenya di sini. Nilai bonus dan kelipatan (`kelipatan()`) hanya tampil bila semua bahannya sedang dijual.
- Mentoring harian (v0.94.0, SQL 174): satu baris `mentoring_schedule` (jam, harga, harga perkenalan, link meeting). Slot dibuat oleh `_mentoring_fill()` setiap kali daftarnya dibuka, jadi tidak ada tugas terjadwal. `_slot_taken` memeriksa waktu yang bertumpuk di semua slot. Hari libur di `mentoring_off_days`.
- Sesi yang sudah dimiliki ada di `mentoring_credits`: bonus Didampingi (`events.guided_mentoring`, berlaku dari hari acara sampai 30 hari sesudahnya), sesi yang dibatalkan admin, atau pembayaran yang terlambat (tanpa batas waktu). `book_mentoring` memakainya otomatis. Kartunya di Hari ini, Event, dan Mentoring. Pengingat lewat cron harian memakai `mentoring_credits_due()`.
- Badge Hemat di Didampingi = harga Mandiri + semua bonus + mentoring, dikurangi harga Didampingi. Semuanya dari harga yang sedang berlaku, jangan menulis angkanya langsung.
- Profil Bryan di halaman ini (keputusan 1 Jan 2027): Life and Entrepreneur Coach, tanpa Mien R. Uno Foundation, dan tanpa tahun. Sertifikasi dari berkas yang ia kirim. Sertifikat BNSP tidak ditampilkan (permintaannya).
- Sesudah SQL 174 jangan menjalankan ulang SQL 013, 168, atau 170. Next SQL = 175.
- Affiliate: komisi event lewat `affiliate_on_paid` (semua produk selain kredit AI). `/affiliate` menampilkan acara ber-halaman yang terdekat, `ShareEarn` mengarah ke `eventPage(slug)`.
- Jangan menjalankan ulang SQL 013 atau 168 sesudah 170.
- `/lengkapi?next=` sekarang diterima. Pembeli event tidak ditanya izin notifikasi selama 30 menit (`eclub_push_skip`).
- Link Zoom, harga, kursi, dan rekaman diubah di Admin > Jadwal > Ubah acara.
- Kegiatan rutin (v0.90.0, SQL 170): satu `slug` boleh punya banyak jadwal. Angkatan baru dibuat lewat Admin > Jadwal > Buat jadwal berikutnya. `getEventOffers()` + `pickOffer()` memilih jadwal terdekat yang masih ada kursi, `/nyala-lagi/daftar?jadwal=<id>` memilih tanggal. Kartu besar di `/learn` memakai aturan yang sama. Jangan menjalankan ulang SQL 168 sesudah 170.

## Tes Jalur Rezeki (1 Jan 2027, v0.98.0, SQL 178 opsional)

`/jalur-rezeki`. Isi tes dan teks hasil `src/lib/jalur/data.ts`, penilaian `score.ts` (28 pasang, tiap jalur bertemu tiap jalur lain sekali; nilai 0-7 kemenangan jadi 0-10), loader `server.ts`, aksi `src/app/actions/jalur.ts`. Disimpan di `assessment_results` dengan kunci `jalur-rezeki`. Garis kedua di grafik = seberapa sering dikerjakan sebulan terakhir. `consistency` = koefisien konsistensi Kendall (jawaban acak hampir selalu di bawah 0,5 dan diberi label "Masih bercampur").

- **Hak cipta:** terinspirasi dari gagasan umum "kenali jalur Anda", tetapi nama jalur, soal, teks, dan susunannya karya sendiri. Jangan memakai nama Wealth Dynamics, delapan nama profilnya, unsur kayu/api/tanah/logam, atau diagramnya, di aplikasi maupun materi promosi.
- **Kejujuran:** belum divalidasi. Selalu tampilkan `JALUR_NOTE`, jangan menulis "terbukti" atau menjanjikan penghasilan.
- **Batas dengan tes lain:** Jalur Rezeki = pekerjaan yang disukai, Gaya Diri = cara bersikap, 8 Wheel = kemampuan usaha, Cek Posisi = tahap usaha, Roda Hidup (dulu Wheel of Life) = keseimbangan hidup.
- **Paket:** `jalur_test` (Gratis 1 kali / 3 bulan, Plus bebas), `jalur_report` (Gratis 0, Plus penuh), Coach AI khusus Pro AI.
- **Sambungan:** `recommend()` di `lib/income.ts` menambah nilai ide yang searah jalur, Kartu Karakter (statistik ke-5, lencana "Kenal diri" tetap 4 tes lama), Rekap, Potensi, konteks AI.

## Mimpi setiap hari (v0.97.0, SQL 177, Ridha 1 Jan 2027)
Masalahnya: fitur Mimpi jarang dibuka karena terpisah dari kegiatan harian. Jadi mimpi yang datang ke Hari ini, bukan anggota yang harus membuka Mimpi.
- Dasar riset: menyisihkan saat uang masuk (Save More Tomorrow), pengingat yang menyebut tujuan sendiri (Karlan dkk.), angka kecil per hari (Hershfield dkk.), kemajuan yang dicatat (Harkin dkk. 2016), dan rencana kapan dikerjakan (MCII).
- **Mimpi utama** = `dream_focus.dream_id`, kalau kosong tanggal target terdekat (`mainDream()` di `lib/dream-daily.ts`). Tampil di kartu "Mimpi & arah" (`today/week.tsx`), bukan kartu baru.
- **Langkah harian hanya tawaran.** Tidak pernah masuk daftar sendiri, supaya makanan Tumbu tidak tertahan. `daily_actions.dream_action_id` menghubungkannya ke `dream_actions`; trigger SQL 177 menyamakan centang dua arah. `dream_part` = hanya sebagian, langkah besarnya tetap terbuka.
- Langkah mimpi pertama setiap hari tidak memakan batas rencana paket Gratis (`addDaily`).
- **Sisihkan uang** memakai tabungan mimpi yang sudah ada (uang tetap di kantong, hanya ditandai). Tawaran setelah uang masuk pribadi paling banyak sekali sehari.
- **Pengingat** `lib/dream-remind.ts`, dipanggil `api/cron/acara` tiap 5 menit. Plus dan Pro AI, sekali sehari, berhenti bila langkah sudah selesai atau hari sudah ditutup.
- **3 pertanyaan** di `/goals/baru?bantu=1`: `FINDER`, `SMALL_DREAMS`, `findDreams()` di `lib/dream-templates.ts`. Tanpa AI.
- Paket: fitur `dream_daily`. Gratis semua alur harian dan jejak 7 hari; Plus pengingat dan jejak 30 hari; Pro AI memakai saran langkah AI yang sudah ada.

## Ajuan produk dari tim (1 Jan 2027, v0.99.0, SQL 181_produk_tim_acc)
- Peran operator `produk` (Bisnisku > Tim). Anggota tim tidak pernah menulis ke `shop_products`: hanya `shop_product_ask` (tambah / hapus), lalu pemilik `shop_product_decide`. Ajuan di `shop_product_requests`; ubah produk tetap hanya pemilik.
- UI: `components/shop/product-requests.tsx` di `/bisnis/produk` (pemilik: kartu ACC; tim: daftar + ajukan). Kabar pemilik lewat `biz_alert`, padam lewat trigger `shop_product_request_done`.
- Paket: ikut aturan tim bisnis (pemilik Plus/Pro AI; anggota boleh Gratis, kena kuota `shop_crew_free`). Ikut backup, tidak dipulihkan.

## Pomodoro (v0.100.0, SQL 180)
- Tabel `pomodoros` (tulis hanya lewat `pomo_save`). Pemutar global `components/pomodoro/player.tsx` di AppShell; pilihan di `starter.tsx`; tombol pasang-di-mana-saja `focus-start.tsx` (`<FocusStart kind="task"|"plan" id title />`).
- Musik disintesis Web Audio (`lib/pomodoro-audio.ts`): tidak ada berkas audio, jadi tidak ada lisensi pihak ketiga.
- Batas: bunyi butuh aplikasi terbuka (browser HP bisa menghentikan audio saat layar dikunci). Tidak ada notifikasi push saat siklus selesai.
- Istirahat pendek tidak menjeda timer kerja. Rencana pribadi dicatat lewat `pomodoros.plan_id`, bukan `ws_time_logs`.

## Rasa mimpi, tahap SEF, panduan hari (1 Jan 2027, v0.101.0, SQL 179_rasa_mimpi_panduan_hari)
- **Kenapa:** mimpi adalah ciri khas EClub, tetapi sebelumnya hanya tulisan di bawah Taman. Nadanya semangat dan haru, tidak pernah menagih.
- **Gambar mimpi:** `dreams.scene` (kosong = ditebak `sceneOf` dari judul dan kategori). 12 animasi SVG di `components/dreams/scene.tsx`, gerakannya CSS `sc-*` di globals.css. Terangnya dihitung `glowOf` dari dana, langkah, dan hari bergerak; tidak disimpan.
- **Foto:** dikecilkan di HP sampai sekitar 60 KB, disimpan di tabel `dream_photos` (paling banyak 30 per orang), dibaca lewat `/api/mimpi/[id]` dengan RLS milik sendiri. Tidak memakai Google Drive karena berkas Drive EClub terbuka untuk siapa saja yang punya tautannya. Mimpi Bersama: foto hanya terlihat oleh pemilik mimpi.
- **Backup & Restore:** `dream_photos`, `day_picks`, `day_guide`, `dream_focus` ada di backup-spec. Restore mengirim foto 10 baris sekali kirim supaya tidak melewati batas ukuran Vercel. Di Excel isi fotonya tidak ditulis.
- **Hari ini:** `DreamTop` (#mimpi) paling atas, lalu `NowSection`. `Week` sekarang kartu "Arah saya" (#arah).
- **Panduan hari** (`/panduan-hari`): `lib/day-guide.ts` hitungan murni dari `getFeedPlan()`. Jangan membuat daftar kedua; yang disimpan hanya pilihan (`day_picks`) dan jam (`day_guide`). Istilahnya "hal penting hari ini" supaya tidak tertukar dengan Mode Fokus (Tantangan) dan fokus minggu (Rapor).
- **Tahap SEF:** `lib/sef-path.ts`. Syaratnya dibaca dari catatan dan semuanya bisa dipenuhi akun Gratis. `advanceStage` menulis hasil `cek-posisi` baru, jadi semua fitur yang membaca posisi ikut.
- **Setup:** urutan di `lib/steps.ts` sekarang uang, mimpi, posisi.
- **Paket:** `day_guide` (jam sendiri) Plus. Usulan AI `/api/ai/hari` Pro AI, 1 kredit, tersimpan satu kali per hari di `ai_notes`.

## Pembagian tombol bawah (1 Jan 2027, v0.102.0, tanpa SQL, Ridha)
- **Aturannya:** Hari ini = serius dan cepat. Taman = seru dan santai. Aktivitas = teman, acara, tugas tim, ruang diskusi. Belajar = kelas dan event. Profil = pengaturan, paket, ajak teman dan komisi. Satu hal hanya punya satu rumah; tempat lain cukup menautkan.
- **Hari ini:** `components/today/day-tiles.tsx` = 4 tombol, isinya (`data-panel`) selalu ada di halaman tetapi `hidden`. `HashOpen` dan `FoodFocus` membuka tombolnya lewat `openPanelOf()` (kejadian `eclub:panel`), jadi `/today#rencana-<id>`, `#kebiasaan`, `#keuangan`, `#isi-syukur`, dan `?isi=` tetap jalan. Fitur harian baru masuk ke salah satu tombol atau kartu geser, bukan kartu tetap baru.
- **Angka tombol** = `getFeedPlan()`, sama dengan makanan di Taman. Jangan membuat hitungan kedua.
- **Mimpi:** `getDreamDayList()` satu-satunya sumber. Kecil di Hari ini (`dream-strip.tsx`), besar di Taman (`dream-garden.tsx`, `dream-hero.tsx`). `startStep` dan `setAside` hanya menulis `dream_focus` untuk mimpi utama, supaya tombol cepat mimpi lain tidak menggantinya.
- **Taman:** Peta Mimpi dan Wilayah perjalanan dihapus sebagai bagian sendiri (titik di bawah gambar; lipatan "Lihat semua tahap" di `StageCard`, kunci Plus-nya tetap). `/dashboard#peta` masih dikenali.
- **Pindahan:** misi dan hadiah ke Taman (`/dashboard#misi`), ruang diskusi ke `/tim/linimasa#komunitas` dan tab Diskusi, kilas balik, ajakan berteman, dan acara terdekat (`next-event.tsx`) ke Linimasa, `AffiliateCard` ke Profil (`/profile#ajak-teman`).
- **Menu bawah** sama untuk semua paket. Akun undangan tim (simple) tetap memakai Langkah Awal dan melihat daftar tugasnya langsung terbuka di Hari ini.

## Kartu geser dan daftar di Hari ini (1 Jan 2027, v0.103.0, tanpa SQL, Ridha)
- **Pembagian:** kartu geser = rekap singkat + akses cepat. Daftar panjang (kebiasaan, tugas, syukur, Ikhtiar Langit) ada di bagian bawah halaman.
- **Daftar kartu:** `lib/today-cards.ts` (`MINI`, `LIVE`, `EXTRA`, `START`), memakai daftar fitur dari `today-menu.ts`. Fitur baru: tambah di `today-menu.ts`, lalu `MINI`. Kalau punya angka sendiri, tambah ke `LIVE` dan `LOAD` di `today-cards-server.ts`.
- **Isi kartu** diambil dari `/api/mini?k=<href>` saat kartu (atau tetangganya) dibuka, lewat pembaca fitur aslinya sehingga hak aksesnya sama. `stamp` dari halaman membuat kartu yang sudah terbuka ikut segar. Hanya Keuangan yang dikirim bersama halaman (`MoneyCard`).
- **Pilihan member** di `user_metadata.today_cards`. Hanya Plus/Pro AI/admin yang boleh menyimpan (`saveTodayCards`) dan dibaca pilihannya (`cardsFor`, `edit`). Paket turun = kembali ke susunan awal, pilihannya tidak dihapus.
- **Daftar hari ini:** `day-list.tsx`, datanya `getFeedPlan()`, centangnya `useTick`. Bagian yang sedang terbuka di 4 tombol disembunyikan dari daftar (kejadian `eclub:panel-now`).
- **Sekarang ngapain? + butuh perhatian** satu kartu: `NowTop` lalu `Attention`. Link `#acc` dan lainnya tetap membuka lipatannya.
- **Obrolan di Taman** (`TalkRecap`, `#obrolan`) hanya rekap 2 baris dari ruang diskusi yang sama.

## Siapa Saya: penjelasan dan gabungan 5 tes (1 Jan 2027, v0.104.0, tanpa SQL)

- **Alasan:** Ridha sendiri bingung membedakan kelima tes. Halaman `/siapa-saya` menjelaskannya dengan satu perumpamaan (naik mobil), contoh nyata, dan hasil milik member digabung.
- **Isi dan aturan:** `src/lib/siapa.ts` (TESTS, MIXUPS, FINDER, STORIES, `combine()`), pembaca data `src/lib/siapa-server.ts`. Gabungannya memakai aturan, bukan AI. Tes yang belum diisi dilewati, tidak ditebak.
- **Inti penggabungan:** kemampuan 8 Wheel yang paling rendah dicocokkan dengan urutan Jalur Rezeki. Termasuk 3 teratas = latih. Termasuk 3 terbawah = kuasai dasarnya, lalu cari bantuan.
- **Paket:** Gratis semua penjelasan, hasil tiap tes, ringkasan, dan 1 langkah. Plus kesimpulan lengkap dan 3 langkah. Pro AI lewat Coach AI, yang kini juga membaca Roda Hidup.
- **Nama:** Wheel of Life menjadi **Roda Hidup** di semua tulisan. Alamat `/wheel-of-life` dan tabel `wheel_assessments` tidak berubah.
- `TestHint` (`src/components/test-hint.tsx`) tampil di atas tiap tes. Tes baru: tambah di TESTS, `Self`, `resultLine`, dan `combine`.
- Jangan memakai nama atau profil Wealth Dynamics, dan jangan mengklaim tes sudah teruji secara ilmiah.

## Lokasi kerja (1 Jan 2027, v0.105.0, SQL 182, Ridha)
- **Aturan:** `work_geo` (satu baris per Aktivitas atau per bisnis: `active`, `radius`, `places`, `free_users`). Bawaan mati. Pemilik dan `free_users` tidak dicek. Berlaku bila paket pemilik mencakup fitur `work_geo`; langganan habis = aturan tidak berlaku, tim tidak terkunci.
- **Penjaga di database:** trigger pada `ws_time_logs` (insert), `ws_tasks.started_at` (pertama terisi, termasuk centang poin pertama), dan `shop_shifts` (insert). Tombol mulai baru otomatis ikut terjaga. Penulisan lewat service role (`auth.uid()` null) tidak dicek, jadi jalur server yang memulai tugas harus memanggil `work_geo_rule` sendiri (contoh: `wa-inbox.ts`).
- **Jam kerja Aktivitas:** hanya `work_mode = 'task'` yang dicek. Mode shift memakai lokasi shift bisnisnya, mode none tidak dicek.
- **Alur klien:** form mulai diberi `{...geoTag("ws", id)}`, kode klien memanggil `passGeo()` (`lib/geo-client.ts`). `GeoHost` (`components/geo/host.tsx`) membaca posisi, `/api/lokasi` memanggil `work_geo_check`, lolosnya berlaku 3 menit. `GeoHost` harus dipasang sebelum `ConfirmHost`.
- **Privasi:** koordinat anggota tidak pernah disimpan, hanya `place` ("Toko Pusat · 20 m") di `ws_time_logs` dan `shop_shifts`.
- Next SQL = 183.
- Link Google Maps (v0.105.1): link Bagikan dari HP hanya membawa kode tempat (`0x…:0x…`), tanpa titik. `findPoint` membaca titiknya dari `google.com/maps/embed?pb=!1m3!3m2!1m1!1s<kode>` (tanpa API key, bukan API resmi, jadi bisa berubah). Jangan memakai tengah peta (`APP_INITIALIZATION_STATE`, `staticmap?center`) dari halaman Google Maps: isinya bisa kota lain.

## Pengingat dan pujian dirapikan (1 Jan 2027, v0.108.0, tanpa SQL)
- **Mentoring & event, sekitar 1 jam sebelum mulai**: `src/lib/session-remind.ts`, dipanggil `/api/cron/acara` tiap 5 menit, lonceng + HP lewat `notifyMember` (sekali per sesi, `retention_log`). Dilewati bila pengingat pagi baru terkirim kurang dari 3 jam lalu, dan selama 07.00-07.10 WIB. Judul kabar biasa jangan diawali ⏰: `notif_refresh` menyalakan lagi kabar ⏰ setiap hari.
- Cron pagi: mentoring, event, dan sesi yang belum dipakai dikirim paling dulu. Tanpa Fonnte, notifikasi HP dan loncengnya tetap jalan. `wa(keep)` = jatah WhatsApp harian yang disisakan untuk pesan di bawahnya. maxDuration pagi dan malam 300, acara 240 (harus di bawah 5 menit).
- Cron malam tidak lagi berhenti di awal bila `push_evening` dan `push_winback` mati: deposito, tagihan, dan gajian tetap diproses.
- `flushBizOutbox`: 25 baris per putaran, diklaim dengan `.is("sent_at", null).select()`. Jangan kirim baris yang tidak berhasil diklaim.
- Impor kalender luar dijalankan paling akhir di `/api/cron/acara`.
- `public/sw.js` selalu `renotify: true`. Tag bawaan `notifyTeam` = per tujuan (`tim-<url>`), bukan per aktivitas.
- **Pujian satu pintu** di `components/toast.tsx`: `cheerToast(kind)`, `useCheer(state, kind)` untuk form useActionState, `data-cheer` untuk form server action biasa (menunggu form di-reset, jadi tidak memuji yang gagal), `?pujian=`. Pujian yang datang segera setelah toast biasa digabung menjadi satu kotak. Setelah pop-up FeedCelebrate (`eclub:cheer-clear`) pujian diam 4 detik. Jangan memanggil `toast(cheer(..), "cheer")` langsung.
- Jenis baru: `mimpi` (menabung, langkah mimpi) dan `poin` (checklist tugas).
- Diuji: cron pagi, malam, dan 5 menit dijalankan ke database percobaan dengan penerima push lokal (dua panggilan bersamaan tidak dobel). Belum diuji di HP asli dan WhatsApp asli.

## EClub Growth Compass: nama baru 5 tes, kesimpulan, arahan Pro AI (1 Jan 2027, v0.106.0, tanpa SQL, Ridha)
- **Nama** (disetujui Ridha 1 Jan 2027, 21.05 WIB), sumbernya `src/lib/compass.ts`:

| Nama baru | Nama lama | Kunci dan alamat (TIDAK berubah) |
|---|---|---|
| Growth Stage | Cek Posisi | `cek-posisi`, `/posisi` |
| Talent Type | Tes Jalur Rezeki | `jalur-rezeki`, `/jalur-rezeki` |
| People Style | Tes Gaya Diri | `disc`, `/gaya-diri` |
| Business Skills | 8 Wheel Entrepreneur | `8-wheel-entrepreneur` |
| Life Balance | Roda Hidup, Wheel of Life | `wheel_assessments`, `/wheel-of-life` |

- Halaman `/siapa-saya` kini berjudul **EClub Growth Compass**. Bagian HANDOFF sebelum ini masih memakai nama lama.
- **Aturan tulisan:** setiap nama Inggris ditemani satu kalimat Indonesia (`TEST_NAME[k].tag`). Nama lama hanya boleh ada di kata kunci pencarian (`old` di menu, `kw` di guide) dan catatan versi lama. Lembar backup Excel `8 Wheel` tetap, supaya cadangan lama bisa dipulihkan.
- **Gambaran** (milik Ridha, pengganti perumpamaan mobil): mimpi = tujuan, SEF = arah dan tahap, bisnis atau pekerjaan = kendaraan, tes = orang di dalamnya. Tempat duduk People Style (`STYLE.seat`) hanya kecenderungan.
- **Beda tiga yang mirip:** Talent Type = bawaan, People Style = cara bergaul, Business Skills = bisa dipelajari.
- **Kesimpulan:** `conclude()` di `lib/siapa.ts`, muncul setelah kelima tes terisi, memakai `getLife()` (mimpi utama, bisnis milik sendiri, sisa uang Peta Income, hari aktif). Aturan, bukan AI.
- **Arahan Pro AI:** `/api/ai/arahan`, disimpan di `ai_notes` (`kind = "arahan"`, `period = "terakhir"`), memakai kuota dan kredit Coach (25). Membaca `buildUserContext`, `buildTodayContext`, dan laporan bisnis milik sendiri. Langkah minggu ke-N dijadwalkan 7 x (N-1) hari dari sekarang.
- **Paket:** Gratis 3 tes, ringkasan, 1 langkah. Plus 5 tes, kesimpulan terhubung, 3 langkah. Pro AI arahan pribadi.
- Teks lama yang tersimpan di database (nama fitur paket, artikel, materi kelas) diganti saat dibaca lewat `newTestNames()`.

## Sambungan antar fitur (1 Jan 2027, v0.107.0, tanpa SQL, Ridha)
- **Jadwal dari fitur lain:** `getJadwal(from, to)` (`lib/jadwal-server.ts`) membaca event yang didaftari, mentoring yang sudah pasti, dan shift. Hanya dibaca, tidak disalin ke tabel `agenda`. Dipakai di Acara, kartu Acara di `/tim`, `Dates()` di Hari ini (tanpa shift, sudah ada ShiftCard), kartu geser Acara, Panduan hari, dan konteks AI. Jadwal baru: tambah di sini, jangan di tiap halaman.
- **Kalender langganan** (`/api/kalender`) memakai service role, jadi membaca `event_registrations` dan `mentoring_bookings` langsung. Shift tidak ikut, karena dihitung oleh RPC milik pengguna.
- **Panduan hari:** jenis baru `pengingat` (jatuh tempo hari ini atau lewat, tidak sedang ditunda). Tidak masuk `getFeedPlan()`, jadi tidak menahan makanan Teman Tumbuh.
- **Pomodoro:** `FocusStart` dipasang di daftar hari ini pada `/fokus`, langkah mimpi, dan menu titik tiga rencana.
- **Rapor Mingguan:** kebiasaan dihitung per hari (gabungan `habit_logs` dan tantangan) supaya tidak dobel. Baris baru hanya tampil bila ada isinya.
- **AI:** `buildTodayContext()` memuat jadwal 3 hari, pengingat 7 hari, fokus minggu, waktu fokus, pesanan baru, dan stok menipis.

- v0.109.0: pemutar punya layar penuh/semi (`SEMI_PAGES` di lib/pomodoro.ts); daftar lagu di `TRACKS` (disintesis, indeks menentukan bunyi); YouTube lewat pemutar resmi yang harus tetap terlihat (min 200x200).
- **Halaman digabung (disetujui Ridha 1 Jan 2027, 21.25 WIB):** `/rekap` menjadi `RekapSection` (lipatan `#rekap` di `/siapa-saya`), `/rutinitas` diarahkan ke `/tim#baru`, formulirnya di `components/rutin/forms.tsx`. Pengalihan ada di `next.config`. Isian `rutinitas` di `LATER` dipecah menjadi `work` dan `challenge`.

## Tes gratis hanya Growth Stage (1 Jan 2027, v0.110.0, SQL 183 opsional, Ridha)
- **Keputusan Ridha:** empat tes lain berbayar supaya terasa bernilai. Aturan ini menggantikan pembagian paket di bagian Growth Compass v0.106.0.
- **Batas paket:** `TEST_LIMIT` di `lib/compass.ts` (`jalur_test`, `disc_test`, `assessment_attempts`, `wheel_test`), semuanya Gratis 0. Baris `jalur_test` dari SQL 178 dibaca sebagai 0 sampai SQL 183 dijalankan. Dijaga juga di `submitJalur` dan `saveWheel`.
- **Hasil lama** akun Gratis tetap terlihat. Mengisi ulang terbuka di Plus. Setelah Trial atau langganan berakhir, aturannya sama.
- **Terkunci:** `TestLock` menampilkan contoh hasil dan ajakan Plus (atau Trial bila memenuhi syarat).
- **Kesimpulan Gratis** hanya memakai Growth Stage, 1 langkah.
- **Syarat naik tahap** Personal Mapping mengarah ke `/potensi#minat` (gratis). Jangan membuat syarat tahap yang hanya bisa dipenuhi dengan tes berbayar.
- Next SQL = 186 bila 184 dan 185 terpakai (cek folder `supabase`).

## Shift lupa ditutup (1 Jan 2027, v0.111.0, SQL 184_tutup_shift)
- Laporan Ridha: tugas dikirim untuk ACC jam 19.05, shift masih berjalan jam 22.19. Pop-up "beres" dulu hanya muncul bila tidak ada tugas tersisa sama sekali, termasuk tugas orang lain yang ia bantu. Pengingat hanya sekali, 30 menit sesudah jadwal.
- Tetap bertanya, tidak pernah menutup hanya karena tugas selesai (keputusan Ridha 29 Des). `shift_bridge.own` = tugas milik sendiri. Masih ada tugas sendiri: ditanya bila jadwal tinggal 90 menit (`NEAR_END`).
- `getDueShift` juga mengembalikan shift berjalan yang jadwalnya sudah selesai (`overdue()` di `lib/shift.ts`). "Masih bekerja" = ditanya lagi 30 menit kemudian.
- `shop_shift_tick`: tahap disimpan di `shop_shifts.end_step` (1 = jam selesai, 2 = 30 menit, 3 = 1 jam ke pemilik). Tanpa jadwal dihitung dari 9 jam. Tutup otomatis tetap 4 jam sesudah jadwal, atau 12 jam bila tanpa jadwal.
- `shift_end(..., p_ended)`: jam selesai pilihan. Tidak boleh sebelum mulai atau sebelum transaksi terakhir, dan tidak bisa sesudah sekarang. `closed_at` = kapan ditutup, ditampilkan ke pemilik (`closedLate()`). Hitung uang laci tetap wajib untuk petugas. Isian: `components/shift/end-time.tsx`.
- `notif_sync` versi lengkap terbaru sekarang ada di 184, ubah dari sana. Next SQL = 185 (cek folder `supabase`).
- Pop-up sambungan membaca lewat `/api/shift/sambung`, bukan server action. Sejak v0.108.0 `toast.tsx` merapikan alamat dengan `history.replaceState(null)`, dan Next.js membuang server action yang sedang menunggu saat itu terjadi. Jangan memanggil server action dari efek yang berjalan bersamaan dengan `?pesan=`.

## Catat tugas di Hari ini (2 Jan 2027, v0.112.0, tanpa SQL, Ridha)
- Permintaan Ridha: isian di Hari ini harus masuk ke Aktivitas sesuai pilihannya (aktivitas, kartu, tugas, poin), deadline bisa diatur, dan daftarnya urut terlewat, hari ini, akan datang. "Kartu" = tahapan / area kerja (`ws_sections`), sama dengan di Pesanan jadi tugas.
- `saveQuickTask` (`actions/quick-task.ts`): tanpa aktivitas atau Aktivitas sendiri = `daily_actions`; aktivitas tim = `ws_tasks` (pemilik/Pengelola) atau `ws_task_items` di tugas yang ada. Satu pekerjaan ada di satu tabel saja: rencana yang dipindah dihapus dari `daily_actions`. Langkah mimpi (`dream_action_id`) tidak bisa dipindah ke tim karena centangnya tersambung ke Mimpi.
- Tugas dari catatan: `plan_date = due_date = deadline`. Tugas rutin tidak ditawarkan sebagai tujuan poin, karena poinnya akan ikut berulang.
- Kartu, tugas, dan anggota dibaca lewat `quickTarget()` saat aktivitas dipilih, tidak saat halaman dibuka. Hak akses tetap diperiksa RLS.
- Urutan: `taskWhen()` / `dateWhen()` di `lib/task-when.ts`, dipakai daftar dan `getFeedPlan`. Yang menentukan deadline, bukan tanggal mulai. Dijadwalkan atau jatuh tempo hari ini = Hari ini. `isLate()` di `lib/team.ts` tidak berubah (laporan, papan, dan Aktivitas masih memakai tanggal mulai juga).
- Yang akan datang tidak ada di `getFeedPlan`, jadi tidak dihitung dan tidak menahan makanan. Mencentang rencana pribadi yang akan datang memindahkan tanggalnya ke hari ini.
- Paket: Gratis = rencana pribadi dengan deadline dan urutan (batas `daily_action`); Plus = tanpa batas dan langsung ke aktivitas tim; Pro AI = `/api/ai/tugas`, satu kalimat, 1 kredit (`ai_journal`). AI hanya menjawab kode tempat (A1, K2, T3), jadi tidak bisa menunjuk milik orang lain.

## Pilihan Aktivitas di pesanan (1 Jan 2027, v0.111.1, SQL 185_pilihan_aktivitas_pesanan)
- Laporan Ridha: pemilik melihat Aktivitas yang tidak terhubung, dan kasir bisa memilih Aktivitas yang tidak ia ikuti.
- `shop_task_ws_ok` = terhubung ke bisnis DAN anggota aktif. Dipakai untuk daftar dan simpan. Mengubah tugas lama juga boleh untuk pengelola Aktivitasnya.
- Produksi tidak diubah: operator Stok tetap bisa mengirim produksi ke Aktivitas yang terhubung (hanya melihat namanya), karena tim produksinya memang orang lain.
- Next SQL = 186 (cek folder `supabase`).
