/**
 * Kode plat nomor kendaraan per daerah, dipakai di Nomor Member EClub.
 * Format nomor member: 2 digit tahun gabung + kode plat + 6 digit urutan se-Indonesia.
 * Contoh: gabung 2026, Kota Yogyakarta, member ke-1 → 26AB000001.
 * Urutan 6 digit berlaku nasional, jadi tidak ada dua member dengan urutan yang sama.
 */

/** Kode plat bawaan per provinsi (kode Kemendagri). */
const PROVINCE_PLATE: Record<string, string> = {
  "11": "BL", "12": "BK", "13": "BA", "14": "BM", "15": "BH", "16": "BG", "17": "BD", "18": "BE", "19": "BN", "21": "BP",
  "31": "B", "32": "D", "33": "H", "34": "AB", "35": "L", "36": "A",
  "51": "DK", "52": "DR", "53": "DH",
  "61": "KB", "62": "KH", "63": "DA", "64": "KT", "65": "KU",
  "71": "DB", "72": "DN", "73": "DD", "74": "DT", "75": "DM", "76": "DC",
  "81": "DE", "82": "DG",
  "91": "PA", "92": "PB", "93": "PA", "94": "PA", "95": "PA", "96": "PB",
};

/** Daerah yang kode platnya berbeda dari bawaan provinsinya (kode kab/kota Kemendagri). */
const REGENCY_PLATE: Record<string, string> = {
  // Sumatera Utara: pantai barat & Tapanuli = BB
  "12.01": "BB", "12.02": "BB", "12.03": "BB", "12.11": "BB", "12.12": "BB", "12.13": "BB", "12.15": "BB", "12.16": "BB", "12.17": "BB", "12.20": "BB", "12.21": "BB", "12.73": "BB", "12.77": "BB",
  // Jawa Barat
  "32.01": "F", "32.02": "F", "32.03": "F", "32.71": "F", "32.72": "F",
  "32.05": "Z", "32.06": "Z", "32.07": "Z", "32.11": "Z", "32.18": "Z", "32.78": "Z", "32.79": "Z",
  "32.08": "E", "32.09": "E", "32.10": "E", "32.12": "E", "32.74": "E",
  "32.13": "T", "32.14": "T", "32.15": "T",
  "32.16": "B", "32.75": "B", "32.76": "B",
  // Jawa Tengah
  "33.01": "R", "33.02": "R", "33.03": "R", "33.04": "R",
  "33.05": "AA", "33.06": "AA", "33.07": "AA", "33.08": "AA", "33.23": "AA", "33.71": "AA",
  "33.09": "AD", "33.10": "AD", "33.11": "AD", "33.12": "AD", "33.13": "AD", "33.14": "AD", "33.72": "AD",
  "33.15": "K", "33.16": "K", "33.17": "K", "33.18": "K", "33.19": "K", "33.20": "K",
  "33.25": "G", "33.26": "G", "33.27": "G", "33.28": "G", "33.29": "G", "33.75": "G", "33.76": "G",
  // Jawa Timur
  "35.15": "W", "35.25": "W",
  "35.07": "N", "35.08": "N", "35.13": "N", "35.14": "N", "35.73": "N", "35.74": "N", "35.75": "N", "35.79": "N",
  "35.09": "P", "35.10": "P", "35.11": "P", "35.12": "P",
  "35.03": "AG", "35.04": "AG", "35.05": "AG", "35.06": "AG", "35.18": "AG", "35.71": "AG", "35.72": "AG",
  "35.01": "AE", "35.02": "AE", "35.19": "AE", "35.20": "AE", "35.21": "AE", "35.77": "AE",
  "35.16": "S", "35.17": "S", "35.22": "S", "35.23": "S", "35.24": "S", "35.76": "S",
  "35.26": "M", "35.27": "M", "35.28": "M", "35.29": "M",
  // Banten: Tangerang raya = B
  "36.03": "B", "36.71": "B", "36.74": "B",
  // NTB: Pulau Sumbawa = EA
  "52.04": "EA", "52.05": "EA", "52.06": "EA", "52.07": "EA", "52.72": "EA",
  // NTT: Flores & Lembata = EB, Sumba = ED
  "53.06": "EB", "53.07": "EB", "53.08": "EB", "53.09": "EB", "53.10": "EB", "53.13": "EB", "53.15": "EB", "53.16": "EB", "53.19": "EB",
  "53.11": "ED", "53.12": "ED", "53.17": "ED", "53.18": "ED",
  // Sulawesi Utara: kepulauan = DL
  "71.03": "DL", "71.04": "DL", "71.09": "DL",
  // Sulawesi Selatan
  "73.08": "DW", "73.12": "DW", "73.13": "DW",
  "73.11": "DP", "73.14": "DP", "73.15": "DP", "73.16": "DP", "73.17": "DP", "73.18": "DP", "73.22": "DP", "73.24": "DP", "73.26": "DP", "73.72": "DP", "73.73": "DP",
};

/** Kode plat untuk sebuah kab/kota (atau provinsi bila kab/kota kosong). "ID" bila belum diisi. */
export function plateCode(province: string | null | undefined, regency: string | null | undefined): string {
  if (regency && REGENCY_PLATE[regency]) return REGENCY_PLATE[regency];
  const prov = province || (regency ? regency.split(".")[0] : "");
  return PROVINCE_PLATE[prov] ?? "ID";
}

/** Gabungkan bagian nomor member menjadi teks, mis. 26AB000001. */
export function formatMemberNo(year: number | null | undefined, plate: string | null | undefined, seq: number | null | undefined): string | null {
  if (!seq) return null;
  const yy = String((year ?? new Date().getFullYear()) % 100).padStart(2, "0");
  return `${yy}${plate || "ID"}${String(seq).padStart(6, "0")}`;
}

/** Tampilan dengan spasi agar mudah dibaca: 26 AB 000001. */
export function prettyMemberNo(no: string | null): string {
  const m = no?.match(/^(\d{2})([A-Z]{1,2})(\d{6,})$/);
  return m ? `${m[1]} ${m[2]} ${m[3]}` : (no ?? "");
}
