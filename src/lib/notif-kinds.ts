/**
 * Jenis notifikasi yang bisa dimatikan member (Ridha, 27 Des 2026, SQL 150).
 * Kunci disimpan di notif_prefs.off, jadi jangan diubah. Lonceng tidak terpengaruh.
 */
export const NOTIF_KINDS = {
  pagi: { emoji: "☀️", label: "Semangat pagi", desc: "Satu kalimat penyemangat jam 07.00, dan ajakan awal bulan." },
  malam: { emoji: "🌙", label: "Pengingat malam", desc: "Rencana yang belum selesai, lapor keuangan, dan rapor mingguan." },
  tantangan: { emoji: "🔥", label: "Tantangan", desc: "Pengingat tantangan pada jam yang Anda pilih." },
  tim: { emoji: "👥", label: "Aktivitas & tim", desc: "Tugas baru, ACC, tugas rutin, rapat, dan pesan tim. Tetap masuk ke lonceng." },
  acara: { emoji: "📅", label: "Acara", desc: "Undangan dan pengingat sebelum acara mulai, termasuk event EClub yang Anda ikuti." },
  uang: { emoji: "💰", label: "Tagihan & keuangan", desc: "Tagihan, piutang, dan deposito yang jatuh tempo." },
  bisnis: { emoji: "🏪", label: "Bisnisku", desc: "Stok menipis, pesanan, produksi, dan shift." },
  kabar: { emoji: "📣", label: "Kabar & promo EClub", desc: "Pengumuman, fitur baru, dan penawaran." },
  ikhtiar_kenal: { emoji: "🤲", label: "Kenalan Ikhtiar Langit", desc: "Pop-up kecil, paling banyak 2 kali seminggu, sampai Anda mencobanya." },
  ikhtiar_sapa: { emoji: "🌤️", label: "Ajakan pagi & sore", desc: "Pop-up kecil di dalam aplikasi." },
  ikhtiar_lanjut: { emoji: "⏳", label: "Hitungan belum selesai", desc: "Diingatkan sekali sehari, paling lama 3 hari." },
} as const;
export type NotifKind = keyof typeof NOTIF_KINDS;
export const isNotifKind = (v: unknown): v is NotifKind => typeof v === "string" && Object.hasOwn(NOTIF_KINDS, v);

/** Yang tampil di Profil › Pilih notifikasi. Jenis ikhtiar punya bagiannya sendiri. */
export const GENERAL_KINDS: NotifKind[] = ["pagi", "malam", "tantangan", "tim", "acara", "uang", "bisnis", "kabar"];

/** Dijawab sekaligus lewat "Mau diingatkan?" sesudah memilih agama. */
export const IKHTIAR_KINDS: NotifKind[] = ["ikhtiar_kenal", "ikhtiar_sapa", "ikhtiar_lanjut"];

const RULES: [RegExp, NotifKind][] = [
  [/^(morning|journey-month|winback)$/, "pagi"],
  [/^(evening|weekly)$/, "malam"],
  [/^tantangan$/, "tantangan"],
  [/^(acara-|event_|\/tim\/acara)/, "acara"],
  [/^(tim-|induk-|acc-|rutin-|lap-|tl-friend-|timer-|sebut-|tindak_lanjut-|tindak-|rapat-|titip-|lapor_tugas-|lapor-(?!uang)|pengumuman-|poin-|mimpi-(?!harian)|\/tim(\/|$)|\/today)/, "tim"],
  [/^(tagihan-|deposit$|income-month$)/, "uang"],
  [/^biz-/, "bisnis"],
  [/^broadcast$/, "kabar"],
  [/^ikhtiar-lanjut$/, "ikhtiar_lanjut"],
];
/**
 * Jenis dari tag notifikasi. null = selalu dikirim: pembayaran, langganan, data yang akan dihapus,
 * uang yang menunggu ACC, dan pengingat yang dibuat member sendiri (dimatikan dari pengingatnya).
 */
export const kindOfTag = (tag: string | undefined): NotifKind | null => (tag ? (RULES.find(([re]) => re.test(tag))?.[1] ?? null) : null);
