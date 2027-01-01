/**
 * Backup & Restore ke Google Drive (SQL 108): daftar data yang ikut di-backup.
 * Dipakai di server (mengambil data) dan di HP (menyusun Excel & memulihkan).
 *
 * Aturan:
 * - Hanya data MILIK member: baris dengan user_id/owner_id dia, atau anak dari aktivitas/buku/bisnis/mimpi miliknya.
 * - Urutan tabel = urutan pemulihan (induk dulu, baru anak).
 * - `users` = kolom yang berisi id orang lain (untuk nama di Excel & mention saat restore).
 */

export type BackupPartKey = "mimpi" | "keuangan" | "aktivitas" | "harian" | "bisnis" | "diary" | "linimasa" | "bukti";

/** own = kolom pemilik; in = anak dari tabel lain (kolom -> tabel induk di backup yang sama). Boleh lebih dari satu (digabung). */
export type BackupSource = { own: string } | { in: string; of: string };

export type BackupTable = {
  table: string;
  sheet: string;
  by: BackupSource[];
  users?: string[];
  /** Kolom yang tidak ditampilkan di Excel (tetap ada di file pemulihan). */
  hide?: string[];
  /** Kolom yang tidak ikut ke Excel sama sekali (terlalu besar untuk 1 sel, mis. gambar Halaman Kreatif). */
  omit?: string[];
  /** Kolom yang tidak ikut backup sama sekali (rahasia / tidak bisa dipulihkan). */
  skip?: string[];
  /** Urutan baris di Excel. */
  order?: string;
  /** Tidak ikut dipulihkan (mis. riwayat yang dibuat otomatis). */
  noRestore?: boolean;
};

export type BackupPart = { key: BackupPartKey; title: string; emoji: string; desc: string; file: string; tables: BackupTable[] };

const WS = (c = "workspace_id"): BackupSource => ({ in: c, of: "workspaces" });

export const BACKUP_PARTS: BackupPart[] = [
  {
    key: "mimpi",
    title: "Mimpi & diri",
    emoji: "🌟",
    desc: "Mimpi, langkah mimpi, Mimpi Bersama, rencana hidup, Peta Income, hasil tes, CV",
    file: "01 Mimpi dan Diri",
    tables: [
      { table: "dreams", sheet: "Mimpi", by: [{ own: "user_id" }], order: "created_at" },
      { table: "dream_actions", sheet: "Langkah Mimpi", by: [{ in: "dream_id", of: "dreams" }], users: ["user_id", "done_by"], order: "created_at" },
      { table: "dream_photos", sheet: "Foto Mimpi", by: [{ own: "user_id" }], omit: ["data"] },
      { table: "dream_focus", sheet: "Mimpi Utama", by: [{ own: "user_id" }] },
      { table: "dream_members", sheet: "Anggota Mimpi Bersama", by: [{ in: "dream_id", of: "dreams" }], users: ["user_id", "invited_by"] },
      { table: "dream_contribs", sheet: "Setoran Mimpi Bersama", by: [{ in: "dream_id", of: "dreams" }], users: ["user_id"], order: "created_at" },
      { table: "life_plans", sheet: "Rencana Hidup", by: [{ own: "user_id" }] },
      { table: "income_profiles", sheet: "Peta Income", by: [{ own: "user_id" }] },
      { table: "wheel_assessments", sheet: "8 Wheel", by: [{ own: "user_id" }], order: "created_at" },
      { table: "assessment_results", sheet: "Hasil Tes", by: [{ own: "user_id" }], order: "created_at" },
      { table: "cv_profiles", sheet: "CV - Profil", by: [{ own: "user_id" }] },
      { table: "cv_entries", sheet: "CV - Isi", by: [{ own: "user_id" }] },
    ],
  },
  {
    key: "keuangan",
    title: "Keuangan",
    emoji: "💰",
    desc: "Kantong, semua catatan uang, buku usaha & keluarga, talangan, tagihan, utang & piutang usaha, aset, tabungan mimpi",
    file: "02 Keuangan",
    tables: [
      { table: "fin_books", sheet: "Buku Keuangan", by: [{ own: "owner_id" }], order: "created_at" },
      { table: "fin_book_members", sheet: "Anggota Buku", by: [{ in: "book_id", of: "fin_books" }], users: ["user_id", "invited_by"] },
      { table: "fin_pockets", sheet: "Kantong", by: [{ own: "user_id" }, { in: "book_id", of: "fin_books" }], order: "created_at" },
      { table: "fin_transactions", sheet: "Catatan Uang", by: [{ own: "user_id" }, { in: "book_id", of: "fin_books" }], users: ["user_id"], order: "tx_date" },
      { table: "fin_advances", sheet: "Talangan", by: [{ own: "user_id" }], order: "created_at" },
      { table: "fin_holds", sheet: "Dana Ditahan", by: [{ own: "user_id" }], order: "created_at" },
      { table: "fin_routes", sheet: "QRIS ke Kantong Pribadi", by: [{ own: "user_id" }], order: "created_at", noRestore: true },
      { table: "fin_assets", sheet: "Aset & Tagihan", by: [{ own: "user_id" }], order: "created_at" },
      { table: "fin_asset_events", sheet: "Riwayat Aset", by: [{ own: "user_id" }], order: "created_at" },
      { table: "fin_book_debts", sheet: "Utang & Piutang Usaha", by: [{ in: "book_id", of: "fin_books" }], users: ["created_by"], order: "created_at" },
      { table: "fin_book_debt_pays", sheet: "Bayar Utang & Piutang Usaha", by: [{ in: "book_id", of: "fin_books" }], users: ["created_by"], order: "created_at" },
      { table: "fin_dream_funds", sheet: "Tabungan Mimpi", by: [{ own: "user_id" }], order: "created_at" },
      { table: "fin_products", sheet: "Produk & HPP", by: [{ own: "user_id" }], order: "created_at" },
      { table: "fin_checks", sheet: "Cek Saldo", by: [{ own: "user_id" }], order: "created_at" },
      { table: "fin_categories", sheet: "Kategori Sendiri", by: [{ own: "user_id" }, { in: "book_id", of: "fin_books" }], order: "created_at" },
      { table: "networth_snapshots", sheet: "Kekayaan Bersih", by: [{ own: "user_id" }] },
    ],
  },
  {
    key: "aktivitas",
    title: "Aktivitas & tim",
    emoji: "📋",
    desc: "Semua aktivitas yang Anda buat: tugas, checklist & bukti, tahapan, target, tugas rutin, diskusi, rapat, timer, acara",
    file: "03 Aktivitas",
    tables: [
      { table: "workspaces", sheet: "Aktivitas", by: [{ own: "owner_id" }], users: ["approvers"], hide: ["invite_code"], order: "created_at" },
      { table: "workspace_members", sheet: "Anggota", by: [WS()], users: ["user_id", "invited_by"] },
      { table: "ws_sections", sheet: "Tahapan", by: [WS()], users: ["approver_id", "delete_requested_by"] },
      { table: "ws_goals", sheet: "Target", by: [WS()], users: ["created_by", "delete_requested_by"] },
      { table: "ws_sprints", sheet: "Sprint", by: [WS()], users: ["created_by"] },
      { table: "ws_repeats", sheet: "Tugas Rutin", by: [WS()], users: ["assignee_id", "created_by"] },
      { table: "ws_tasks", sheet: "Tugas", by: [WS()], users: ["assignee_id", "created_by", "helpers", "submitted_by", "reviewed_by", "started_by", "acc_edited_by", "delete_requested_by"], order: "created_at" },
      { table: "ws_task_items", sheet: "Checklist & Bukti", by: [WS()], users: ["assignee_id", "proof_by", "outcome_by"], order: "sort" },
      { table: "ws_item_carry", sheet: "Poin Rutin Dibawa ke Hari Berikutnya", by: [WS()], users: ["assignee_id"], order: "carried_from" },
      { table: "ws_task_reports", sheet: "Laporan Belum Selesai", by: [WS()], users: ["user_id", "decided_by"], order: "created_at", noRestore: true },
      { table: "ws_followups", sheet: "Tindak Lanjut", by: [WS()], users: ["assignee_id", "created_by", "done_by"], order: "created_at" },
      { table: "ws_notices", sheet: "Pengumuman", by: [WS()], users: ["created_by"], hide: ["photo_path"], order: "created_at", noRestore: true },
      { table: "ws_notice_targets", sheet: "Pengumuman - Tujuan", by: [{ in: "notice_id", of: "ws_notices" }], users: ["user_id"], noRestore: true },
      { table: "ws_notice_reads", sheet: "Pengumuman - Dibaca", by: [{ in: "notice_id", of: "ws_notices" }], users: ["user_id"], order: "read_at", noRestore: true },
      { table: "ws_comments", sheet: "Komentar Tugas", by: [WS()], users: ["user_id"], order: "created_at" },
      { table: "ws_messages", sheet: "Diskusi", by: [WS()], users: ["user_id"], order: "created_at" },
      { table: "ws_time_logs", sheet: "Timer Kerja", by: [WS()], users: ["user_id"], order: "created_at" },
      { table: "ws_task_fin", sheet: "Uang dari Tugas", by: [WS()], users: ["created_by", "holder_id"], order: "created_at" },
      { table: "ws_fin_links", sheet: "Buku Terhubung", by: [WS()], users: ["linked_by"] },
      { table: "ws_links", sheet: "Aktivitas Induk", by: [WS("child_id")], users: ["requested_by"] },
      { table: "ws_deals", sheet: "Project - Nilai", by: [WS()] },
      { table: "ws_deal_costs", sheet: "Project - Biaya", by: [WS()] },
      { table: "ws_deal_payments", sheet: "Project - Pembayaran", by: [WS()] },
      { table: "ws_deal_dreams", sheet: "Project - Mimpi", by: [WS()] },
      { table: "agenda", sheet: "Acara", by: [{ own: "owner_id" }], order: "starts_at" },
      { table: "agenda_guests", sheet: "Tamu Acara", by: [{ in: "agenda_id", of: "agenda" }], users: ["user_id"] },
      { table: "ws_meetings", sheet: "Rapat", by: [WS()], users: ["created_by", "closed_by", "edited_by"], order: "created_at" },
      { table: "ws_meeting_people", sheet: "Peserta Rapat", by: [{ in: "meeting_id", of: "ws_meetings" }], users: ["user_id"] },
      { table: "ws_meeting_comments", sheet: "Komentar Rapat", by: [{ in: "meeting_id", of: "ws_meetings" }], users: ["user_id"], order: "created_at" },
      { table: "ws_meeting_revisions", sheet: "Riwayat Ubah Rapat", by: [{ in: "meeting_id", of: "ws_meetings" }], users: ["user_id"], order: "created_at" },
      { table: "ws_meeting_actions", sheet: "Tindak Lanjut Rapat", by: [WS()], users: ["created_by", "decided_by"], order: "created_at" },
      { table: "ws_templates", sheet: "Template", by: [{ own: "owner_id" }] },
    ],
  },
  {
    key: "harian",
    title: "Hari ini & kebiasaan",
    emoji: "✅",
    desc: "Rencana harian, target jualan, kebiasaan & centangnya, tantangan & laporannya, syukur, amalan",
    file: "04 Harian",
    tables: [
      { table: "daily_actions", sheet: "Rencana Harian", by: [{ own: "user_id" }], order: "action_date" },
      { table: "day_picks", sheet: "Hal Penting Harian", by: [{ own: "user_id" }], order: "day" },
      { table: "day_guide", sheet: "Jam Panduan Hari", by: [{ own: "user_id" }] },
      { table: "daily_targets", sheet: "Target", by: [{ own: "user_id" }] },
      { table: "habits", sheet: "Kebiasaan", by: [{ own: "user_id" }], order: "created_at" },
      { table: "habit_logs", sheet: "Centang Kebiasaan", by: [{ own: "user_id" }], order: "log_date" },
      { table: "reminders", sheet: "Pengingat", by: [{ own: "user_id" }], order: "due_date" },
      { table: "reminder_logs", sheet: "Riwayat Pengingat", by: [{ own: "user_id" }], order: "created_at" },
      { table: "reminder_places", sheet: "Lokasi Waktu Sholat", by: [{ own: "user_id" }] },
      { table: "challenges", sheet: "Tantangan", by: [{ own: "user_id" }], order: "created_at" },
      { table: "challenge_logs", sheet: "Laporan Tantangan", by: [{ own: "user_id" }], order: "log_date" },
      { table: "gratitude_entries", sheet: "Syukur", by: [{ own: "user_id" }], order: "created_at" },
      { table: "amalan_logs", sheet: "Amalan", by: [{ own: "user_id" }], order: "created_at" },
      { table: "ikhtiar_prefs", sheet: "Pilihan Ikhtiar Langit", by: [{ own: "user_id" }] },
      { table: "ikhtiar_items", sheet: "Bacaan Sendiri", by: [{ own: "user_id" }], order: "created_at" },
      { table: "ikhtiar_sessions", sheet: "Hitungan Bacaan", by: [{ own: "user_id" }], order: "created_at" },
      { table: "ikhtiar_reminders", sheet: "Pengingat Bacaan", by: [{ own: "user_id" }], order: "created_at" },
      { table: "ikhtiar_amalan", sheet: "Amalanku", by: [{ own: "user_id" }], order: "created_at" },
      { table: "ikhtiar_amalan_logs", sheet: "Centang Amalanku", by: [{ own: "user_id" }], order: "day" },
      { table: "quran_state", sheet: "Al-Qur'an", by: [{ own: "user_id" }] },
      { table: "quran_sessions", sheet: "Riwayat Baca Al-Qur'an", by: [{ own: "user_id" }], order: "created_at" },
      { table: "quran_marks", sheet: "Ayat Tersimpan", by: [{ own: "user_id" }] },
      { table: "pomodoros", sheet: "Pomodoro", by: [{ own: "user_id" }], order: "created_at" },
    ],
  },
  {
    key: "bisnis",
    title: "Bisnisku",
    emoji: "🏪",
    desc: "Bisnis, etalase, produk & stok, bahan & produksi, pelanggan, penjualan, operator & tim, jadwal shift, penggajian & slip (khusus pemilik bisnis)",
    file: "05 Bisnisku",
    tables: [
      { table: "shops", sheet: "Bisnis", by: [{ own: "owner_id" }], order: "created_at" },
      { table: "shop_operators", sheet: "Operator", by: [{ in: "shop_id", of: "shops" }], users: ["user_id"] },
      { table: "shop_crew", sheet: "Tim Bisnis", by: [{ in: "shop_id", of: "shops" }], users: ["user_id"], order: "created_at" },
      { table: "shop_products", sheet: "Produk & Stok", by: [{ in: "shop_id", of: "shops" }], order: "created_at" },
      { table: "shop_product_requests", sheet: "Ajuan Produk Tim", by: [{ in: "shop_id", of: "shops" }], users: ["by_user"], order: "created_at", hide: ["data"], noRestore: true },
      { table: "shop_posts", sheet: "Kabar & Promo Toko", by: [{ in: "shop_id", of: "shops" }], order: "created_at" },
      { table: "shop_reviews", sheet: "Ulasan Pembeli", by: [{ in: "shop_id", of: "shops" }], order: "created_at", noRestore: true },
      { table: "shop_stats", sheet: "Performa Etalase", by: [{ in: "shop_id", of: "shops" }], order: "day", noRestore: true },
      { table: "shop_customers", sheet: "Pelanggan", by: [{ in: "shop_id", of: "shops" }], users: ["member_id"], order: "created_at" },
      { table: "shop_orders", sheet: "Penjualan", by: [{ in: "shop_id", of: "shops" }], users: ["buyer_id", "code_member_id", "cashier_id"], order: "created_at" },
      { table: "shop_stock_moves", sheet: "Mutasi Stok", by: [{ in: "shop_id", of: "shops" }], order: "created_at" },
      { table: "shop_shift_plans", sheet: "Jadwal Shift", by: [{ in: "shop_id", of: "shops" }], order: "created_at" },
      { table: "shop_shift_people", sheet: "Orang per Shift", by: [{ in: "plan_id", of: "shop_shift_plans" }], users: ["user_id"] },
      { table: "shop_shift_days", sheet: "Jadwal Shift per Hari", by: [{ in: "plan_id", of: "shop_shift_plans" }], users: ["user_id"], order: "day" },
      { table: "shop_shifts", sheet: "Riwayat Shift", by: [{ in: "shop_id", of: "shops" }], users: ["user_id"], order: "started_at", hide: ["summary"], noRestore: true },
      { table: "shop_shift_cash", sheet: "Uang Laci", by: [{ in: "shop_id", of: "shops" }], order: "created_at", noRestore: true },
      { table: "shop_pay_methods", sheet: "Cara Bayar", by: [{ in: "shop_id", of: "shops" }], order: "sort", noRestore: true },
      { table: "shop_payments", sheet: "Pembayaran", by: [{ in: "shop_id", of: "shops" }], users: ["by_user"], order: "created_at", noRestore: true },
      { table: "shop_order_requests", sheet: "Perubahan Transaksi", by: [{ in: "shop_id", of: "shops" }], users: ["by_user", "decided_by"], order: "created_at", hide: ["before", "after"], noRestore: true },
      { table: "shop_order_tasks", sheet: "Tugas dari Pesanan", by: [{ in: "shop_id", of: "shops" }], users: ["created_by"], order: "created_at", hide: ["client_ref"], noRestore: true },
      { table: "shop_links", sheet: "Aktivitas & Buku Terhubung", by: [{ in: "shop_id", of: "shops" }] },
      { table: "shop_materials", sheet: "Bahan Baku", by: [{ in: "shop_id", of: "shops" }], order: "created_at" },
      { table: "shop_productions", sheet: "Produksi", by: [{ in: "shop_id", of: "shops" }], order: "created_at" },
      { table: "payroll_staff", sheet: "Karyawan", by: [{ in: "shop_id", of: "shops" }], users: ["user_id"] },
      { table: "payroll_runs", sheet: "Penggajian", by: [{ in: "shop_id", of: "shops" }], order: "created_at" },
      { table: "payroll_slips", sheet: "Slip Gaji", by: [{ in: "shop_id", of: "shops" }], users: ["user_id"], order: "created_at" },
    ],
  },
  {
    key: "diary",
    title: "Diary",
    emoji: "📔",
    desc: "Semua catatan buku harian rahasia (buka kunci PIN dulu bila memakai PIN). Halaman Kreatif: tulisannya ikut, gambarnya simpan lewat Unduh gambar",
    file: "06 Diary",
    tables: [{ table: "diary_entries", sheet: "Diary", by: [{ own: "user_id" }], omit: ["page", "thumb"], order: "entry_at" }],
  },
  {
    key: "linimasa",
    title: "Linimasa",
    emoji: "📸",
    desc: "Momen yang Anda bagikan, komentar, teman dekat",
    file: "07 Linimasa",
    tables: [
      { table: "tl_moments", sheet: "Momen", by: [{ own: "user_id" }], users: ["with_ids"], order: "created_at" },
      { table: "tl_comments", sheet: "Komentar", by: [{ in: "moment_id", of: "tl_moments" }], users: ["user_id"], order: "created_at" },
      { table: "tl_friends", sheet: "Teman Dekat", by: [{ own: "user_id" }], users: ["friend_id"] },
    ],
  },
  {
    key: "bukti",
    title: "File bukti",
    emoji: "📎",
    desc: "Salinan foto, video & dokumen bukti dari Drive EClub ke folder backup Anda (link di Excel ikut menunjuk ke salinan)",
    file: "08 Daftar Bukti",
    tables: [{ table: "proof_files", sheet: "Daftar Bukti", by: [{ own: "owner_id" }], hide: ["drive_id", "reminded_at", "reminded2_at"], order: "created_at", noRestore: true }],
  },
];

export const PART_KEYS = BACKUP_PARTS.map((p) => p.key);
export const partOf = (k: string) => BACKUP_PARTS.find((p) => p.key === k);
export const tableSpec = (t: string) => BACKUP_PARTS.flatMap((p) => p.tables).find((x) => x.table === t);
/** Urutan pemulihan lintas bagian: mimpi -> keuangan -> aktivitas -> harian -> bisnis -> diary -> linimasa. */
/** Tabel Bisnis dipulihkan lewat jalur khusus pemilik (SQL 139). */
export const SHOP_TABLES = new Set(BACKUP_PARTS.find((p) => p.key === "bisnis")?.tables.map((t) => t.table) ?? []);
export const RESTORE_ORDER = BACKUP_PARTS.filter((p) => p.key !== "bukti").flatMap((p) => p.tables.filter((t) => !t.noRestore).map((t) => t.table));

/** Bawaan pilihan backup (semua). */
export const DEFAULT_PARTS: BackupPartKey[] = [...PART_KEYS];

/** Kolom pemilik per tabel (untuk memastikan data yang dipulihkan memang milik member ini). */
export const ownerColumn = (t: BackupTable) => t.by.map((b) => ("own" in b ? b.own : null)).find(Boolean) ?? null;

/** Nama file pemulihan di folder backup. */
export const RESTORE_FILE = "data-eclub.json";
export const RESTORE_FOLDER = "Sistem (untuk restore, jangan diubah)";
export const BACKUP_ROOT = "EClub Backup";
export const BACKUP_FORMAT = 1;

/** Isi file pemulihan. */
export type BackupDump = {
  format: number;
  app: "EClub";
  user_id: string;
  user_name: string | null;
  created_at: string;
  parts: BackupPartKey[];
  tables: Record<string, Record<string, unknown>[]>;
  /** id orang -> nama (untuk Excel). */
  names: Record<string, string>;
};

/** Jadwal auto backup. */
export type BackupFreq = "off" | "daily" | "weekly" | "monthly" | "custom";
export const FREQ_LABEL: Record<BackupFreq, string> = { off: "Mati", daily: "Setiap hari", weekly: "Setiap minggu", monthly: "Setiap bulan", custom: "Setiap … hari" };
export function freqDays(freq: BackupFreq, custom?: number | null): number | null {
  if (freq === "daily") return 1;
  if (freq === "weekly") return 7;
  if (freq === "monthly") return 30;
  if (freq === "custom") return Math.min(90, Math.max(1, Math.round(Number(custom) || 3)));
  return null;
}

/** "2026-12-21 14.05" (WIB) untuk nama folder. */
export function backupStamp(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour === "24" ? "00" : p.hour}.${p.minute}`;
}

/** "Senin, 21 Des 2026 pukul 14.05 WIB". */
export function backupWhen(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  const time = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).replace(":", ".");
  return `${day} pukul ${time} WIB`;
}

/** Semua id orang yang disebut di tabel (berdasarkan kolom `users` di daftar backup). */
export function referencedUsers(tables: Record<string, Record<string, unknown>[]>): string[] {
  const ids: string[] = [];
  for (const [name, rows] of Object.entries(tables)) {
    const cols = ["user_id", "owner_id", ...(tableSpec(name)?.users ?? [])];
    for (const r of rows)
      for (const c of cols) {
        const v = r[c];
        if (typeof v === "string") ids.push(v);
        else if (Array.isArray(v)) for (const x of v) if (typeof x === "string") ids.push(x);
      }
  }
  return ids;
}
