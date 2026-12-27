import type { Gender } from "./avatar";

/**
 * Kalimat afirmasi (Ridha, 26 Des 2026). Bahasanya netral untuk semua agama: tidak memakai istilah agama tertentu.
 * Kunci tidak boleh diubah (dicatat di amalan_logs). Kelompok "Untukmu" mengikuti jenis kelamin.
 */
type Row = [key: string, text: string, free?: true];
type Group = { group: string; rows: Row[] };

const UMUM: Group[] = [
  {
    group: "✨ Percaya diri",
    rows: [
      ["af_bisa", "Aku bisa", true],
      ["af_berharga", "Aku berharga", true],
      ["af_pantas", "Aku pantas meraih mimpiku"],
      ["af_percaya", "Aku percaya pada diriku"],
      ["af_cukup", "Aku cukup baik apa adanya"],
      ["af_berani_mulai", "Aku berani memulai hari ini"],
      ["af_belajar", "Aku belajar dari setiap kesalahan"],
      ["af_suara", "Pendapatku layak didengar"],
    ],
  },
  {
    group: "💼 Rezeki dan usaha",
    rows: [
      ["af_rezeki", "Rezekiku lancar dan membawa kebaikan"],
      ["af_pelanggan", "Pelanggan senang dengan karyaku"],
      ["af_peluang", "Aku melihat peluang setiap hari"],
      ["af_uang", "Aku mengatur uangku dengan bijak"],
      ["af_usaha_tumbuh", "Usahaku tumbuh sedikit demi sedikit"],
      ["af_jujur", "Aku bekerja dengan jujur dan tenang"],
      ["af_utang", "Aku mampu melunasi kewajibanku"],
    ],
  },
  {
    group: "🎯 Fokus dan konsisten",
    rows: [
      ["af_konsisten", "Aku konsisten setiap hari"],
      ["af_tenang", "Aku tenang dan fokus"],
      ["af_satu", "Aku menyelesaikan satu hal penting hari ini"],
      ["af_langkah", "Langkah kecilku berarti besar"],
      ["af_disiplin", "Aku menepati janji pada diriku"],
      ["af_bangkit", "Aku selalu bisa bangkit lagi"],
    ],
  },
  {
    group: "🌿 Hati yang tenang",
    rows: [
      ["af_syukur", "Aku bersyukur atas hari ini"],
      ["af_bahagia", "Aku layak bahagia"],
      ["af_sabar", "Aku sabar menjalani prosesnya"],
      ["af_memaafkan", "Aku memaafkan dan melangkah ringan"],
      ["af_lepas", "Aku melepas yang di luar kendaliku"],
      ["af_istirahat", "Aku boleh beristirahat tanpa merasa bersalah"],
    ],
  },
  {
    group: "🏠 Keluarga dan kesehatan",
    rows: [
      ["af_sehat", "Aku sehat dan kuat"],
      ["af_rawat", "Aku merawat tubuhku dengan baik"],
      ["af_keluarga", "Keluargaku saling menyayangi"],
      ["af_hadir", "Aku hadir penuh untuk keluargaku"],
      ["af_disayang", "Aku disayangi dan didukung"],
      ["af_teman", "Aku dikelilingi orang-orang baik"],
    ],
  },
];

const LAKI: Row[] = [
  ["af_l_tangguh", "Aku laki-laki yang tangguh"],
  ["af_l_andal", "Aku laki-laki yang bisa diandalkan"],
  ["af_l_tanggung", "Aku bertanggung jawab atas pilihanku"],
  ["af_l_pemimpin", "Aku memimpin dengan contoh"],
  ["af_l_nafkah", "Aku mampu mencukupi keluargaku"],
  ["af_l_lembut", "Aku kuat sekaligus lembut hati"],
  ["af_l_perasaan", "Aku boleh sedih dan tetap kuat"],
  ["af_l_bantuan", "Aku berani meminta bantuan"],
  ["af_l_emosi", "Aku mengendalikan amarahku dengan tenang"],
  ["af_l_hormat", "Aku menghormati dan dihormati"],
  ["af_l_janji", "Aku menepati kata-kataku"],
  ["af_l_teladan", "Aku teladan yang baik di rumah"],
  ["af_l_banding", "Nilaiku tidak diukur dari gajiku"],
  ["af_l_berani", "Aku berani mengambil keputusan"],
  ["af_l_bangga", "Aku bangga dengan perjuanganku"],
];
const PEREMPUAN: Row[] = [
  ["af_p_hebat", "Aku perempuan yang hebat"],
  ["af_p_cerdas", "Aku perempuan yang cerdas dan mandiri"],
  ["af_p_apaadanya", "Aku cantik apa adanya"],
  ["af_p_tubuh", "Aku mencintai tubuhku hari ini"],
  ["af_p_batas", "Aku berani berkata tidak"],
  ["af_p_mimpi", "Mimpiku sama pentingnya"],
  ["af_p_lembut", "Kelembutanku adalah kekuatanku"],
  ["af_p_waktu", "Aku berhak punya waktu untuk diriku"],
  ["af_p_sempurna", "Aku tidak harus sempurna"],
  ["af_p_penghasilan", "Aku mampu menghasilkan dari karyaku"],
  ["af_p_banding", "Aku tidak perlu membandingkan diriku"],
  ["af_p_suara", "Aku berani menyampaikan pendapatku"],
  ["af_p_lelah", "Lelahku berarti dan layak dihargai"],
  ["af_p_dicintai", "Aku layak dicintai dengan baik"],
  ["af_p_bangga", "Aku bangga dengan perjalananku"],
];

export type AfirmasiRow = { key: string; text: string; group: string; free: boolean };
/** g kosong = jenis kelamin belum diisi: kelompok khususnya tidak ditampilkan. */
export function afirmasiRows(g: Gender | null): AfirmasiRow[] {
  const me: Group | null = g && {
    group: g === "P" ? "🌸 Untukmu, perempuan hebat" : "💪 Untukmu, laki-laki tangguh",
    rows: [["af_rupa", g === "P" ? "Aku cantik" : "Aku ganteng", true], ...(g === "P" ? PEREMPUAN : LAKI)],
  };
  return [UMUM[0], ...(me ? [me] : []), ...UMUM.slice(1)].flatMap((x) => x.rows.map(([key, text, free]) => ({ key, text, group: x.group, free: !!free })));
}
