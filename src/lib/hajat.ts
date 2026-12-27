import type { ChallengeCat } from "./challenge";
import type { Faith } from "./ikhtiar";
import type { Waktu } from "./deeds";

/**
 * Hajat dan isi hati: dari tulisan member ke doa dan amalan yang cocok (Ridha, 27 Des 2026).
 * Dihitung dengan aturan kata biasa, tanpa AI, jadi bisa dijalankan di HP member dan tulisan Diary tidak ke mana-mana.
 * Tidak ada janji "pasti terkabul", dan setiap saran selalu disertai usaha nyatanya.
 */
export type HajatKey = "kendaraan" | "rumah" | "utang" | "haji" | "jodoh" | "keturunan" | "keluarga" | "sehat" | "ilmu" | "kerja" | "usaha" | "rezeki" | "perjalanan" | "keputusan" | "taubat" | "sedih" | "cemas" | "marah" | "lelah" | "syukur";
export type Hajat = { key: HajatKey; emoji: string; /** "untuk ..." */ label: string; kw: RegExp; /** Usaha nyatanya. */ bumi: { t: string; href: string }; /** Isi hati, bukan keinginan. */ hati?: boolean };

const w = (s: string) => new RegExp(`\\b(?:${s})(?:ku|mu|nya|kah|lah)?\\b`, "gi");
/** Urutan = dari yang paling khusus. Bila jumlah katanya sama, yang di atas menang. */
export const HAJAT: Hajat[] = [
  { key: "haji", emoji: "🕋", label: "Haji dan umrah", kw: w("haji|umrah|umroh|tanah suci|baitullah|mekkah|makkah|madinah|ka'?bah"), bumi: { t: "Buat kantong tabungan haji atau umrah", href: "/keuangan" } },
  { key: "utang", emoji: "🧾", label: "Utang lunas", kw: w("utang|hutang|cicilan|pinjaman|pinjol|paylater|tagihan|kredit macet|nunggak|menunggak|lunas|melunasi|kpr"), bumi: { t: "Susun daftar utang dan jadwal bayarnya", href: "/keuangan/tagihan" } },
  { key: "keturunan", emoji: "👶", label: "Keturunan", kw: w("keturunan|momongan|hamil|kehamilan|promil|punya anak|punya bayi|garis dua|program hamil"), bumi: { t: "Jadwalkan periksa ke dokter berdua", href: "/rencana" } },
  { key: "jodoh", emoji: "💍", label: "Jodoh dan pernikahan", kw: w("jodoh|menikah|nikah|pernikahan|calon suami|calon istri|calon pasangan|lamaran|melamar|dilamar|jomblo|jomlo|taaruf"), bumi: { t: "Kenali dirimu, lalu luaskan pertemanan", href: "/gaya-diri" } },
  { key: "kendaraan", emoji: "🚗", label: "Kendaraan", kw: w("mobil|motor|kendaraan|sepeda motor|pick ?up|avanza|innova|brio|honda|yamaha|toyota|vespa|truk"), bumi: { t: "Hitung harganya dan sisihkan tiap bulan", href: "/keuangan" } },
  { key: "rumah", emoji: "🏠", label: "Rumah", kw: w("rumah(?! (?:sakit|tangga|makan))|tanah(?! (?:suci|air))|kontrakan|apartemen|kavling|kapling|renovasi|tempat tinggal"), bumi: { t: "Hitung uang muka dan sisihkan tiap bulan", href: "/keuangan" } },
  { key: "sehat", emoji: "🩺", label: "Sehat dan sembuh", kw: w("sakit|sembuh|kesembuhan|sehat|kesehatan|operasi|rumah sakit|opname|demam|diabetes|kolesterol|asam urat|hipertensi|kanker|diet|langsing|berat badan|dokter|rawat inap"), bumi: { t: "Periksa ke dokter, dan jalan kaki tiap hari", href: "/tantangan/baru?t=jalan" } },
  { key: "ilmu", emoji: "🎓", label: "Ilmu dan ujian", kw: w("hafal|hafalan|menghafal|khatam|juz|ujian|kuliah|sekolah|skripsi|tesis|wisuda|beasiswa|belajar|lulus|kampus|sidang|utbk|snbt|cpns|toefl|ielts|kursus|sarjana|magister"), bumi: { t: "Belajar 15 menit hari ini", href: "/learn" } },
  { key: "kerja", emoji: "💼", label: "Pekerjaan", kw: w("kerja|pekerjaan|lowongan|interview|wawancara|melamar kerja|karier|karir|kantor|naik jabatan|promosi jabatan|phk|resign|gaji|bos|atasan"), bumi: { t: "Rapikan CV dan kirim satu lamaran", href: "/profile/cv" } },
  { key: "usaha", emoji: "🏪", label: "Usaha lancar", kw: w("usaha|bisnis|jualan|dagang|dagangan|toko|warung|pelanggan|pembeli|omzet|omset|orderan|closing|laris|cabang|umkm|bengkel|katering|kafe|cafe|olshop|reseller"), bumi: { t: "Hubungi satu pelanggan hari ini", href: "/bisnis" } },
  { key: "keluarga", emoji: "👨‍👩‍👧", label: "Keluarga dan orang tua", kw: w("keluarga|orang tua|orangtua|ibu|ayah|bapak|mama|papa|suami|istri|anak|anak-anak|adik|kakak|nenek|kakek|mertua|rumah tangga"), bumi: { t: "Kabari satu anggota keluarga hari ini", href: "/tantangan/baru?t=orang_tua" } },
  { key: "perjalanan", emoji: "✈️", label: "Perjalanan", kw: w("perjalanan|traveling|travelling|liburan|mudik|jalan-jalan|wisata|terbang|pesawat|keliling|ke luar negeri|merantau"), bumi: { t: "Buat anggaran dan daftar bawaan", href: "/rencana" } },
  { key: "keputusan", emoji: "🧭", label: "Memilih dengan tenang", kw: w("bingung|keputusan|memutuskan|memilih|pilihan|ragu|dilema|galau pilih|bimbang"), bumi: { t: "Tulis untung dan ruginya di Diary", href: "/diary" } },
  { key: "taubat", emoji: "💧", label: "Memulai lagi", kw: w("menyesal|penyesalan|bertobat|tobat|taubat|dosa|bersalah|khilaf|hijrah|memperbaiki diri"), bumi: { t: "Perbaiki satu hal hari ini", href: "/rencana" } },
  { key: "marah", emoji: "😤", label: "Meredakan marah", hati: true, kw: w("marah|kesal|kesel|jengkel|emosi|dongkol|benci|sebel|sebal|geram|dikhianati|dibohongi"), bumi: { t: "Jalan kaki 10 menit sebelum membalas", href: "/tantangan/baru?t=jalan" } },
  { key: "cemas", emoji: "😟", label: "Menenangkan cemas", hati: true, kw: w("cemas|khawatir|kuatir|takut|gelisah|panik|overthinking|was-was|deg-degan|gugup|tidak tenang|ga tenang|gak tenang|nervous"), bumi: { t: "Tulis yang bisa dan tidak bisa kamu atur", href: "/diary" } },
  { key: "sedih", emoji: "😢", label: "Menguatkan hati", hati: true, kw: w("sedih|kecewa|menangis|nangis|patah hati|putus asa|kehilangan|berduka|meninggal|kesepian|sendirian|hancur|terpuruk|down|putus cinta"), bumi: { t: "Ceritakan ke satu orang yang kamu percaya", href: "/diary" } },
  { key: "lelah", emoji: "😮‍💨", label: "Mengurangi lelah", hati: true, kw: w("lelah|capek|cape|letih|penat|burnout|jenuh|kewalahan|stres|stress|kurang tidur|kecapekan"), bumi: { t: "Tidur lebih awal malam ini", href: "/tantangan/baru?t=tidur" } },
  { key: "rezeki", emoji: "🌾", label: "Rezeki lapang", kw: w("rezeki|rejeki|uang|keuangan|tabungan|nabung|penghasilan|pemasukan|kaya|mapan|finansial|dana darurat|investasi|emas|laptop|hp baru|iphone"), bumi: { t: "Catat uang hari ini, lalu cari satu kebocoran", href: "/keuangan" } },
  { key: "syukur", emoji: "✨", label: "Menjaga syukur", hati: true, kw: w("syukur|bersyukur|alhamdulillah|puji tuhan|bahagia|senang|gembira|berhasil|tercapai|lega|terharu"), bumi: { t: "Tulis tiga hal baik hari ini", href: "/kebiasaan" } },
];
const MAP = new Map(HAJAT.map((h) => [h.key, h]));
export const hajatOf = (k: string | null | undefined) => (k ? MAP.get(k as HajatKey) : undefined);
export const hajatFor = (f: Faith) => HAJAT.filter((h) => h.key !== "haji" || f === "islam");

const CAT: Record<ChallengeCat, HajatKey> = { pekerjaan: "kerja", keuangan: "rezeki", keluarga: "keluarga", belajar: "ilmu", kesehatan: "sehat", ibadah: "syukur", lainnya: "rezeki" };
export const hajatOfCat = (c: ChallengeCat): HajatKey => CAT[c];

/** Hajat yang terbaca dari tulisan, paling cocok lebih dulu. Kosong = tidak ada yang cocok. */
export function matchHajat(text: string, f: Faith, max = 3): HajatKey[] {
  const t = text.slice(0, 20_000);
  return hajatFor(f)
    .map((h, i) => ({ k: h.key, i, n: new Set((t.match(h.kw) ?? []).map((x) => x.toLowerCase())).size }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, max)
    .map((x) => x.k);
}

/** Dari mimpi / tantangan: judulnya dulu, lalu kategorinya. */
export function hajatOfGoal(title: string, cat: ChallengeCat, f: Faith): HajatKey[] {
  const m = matchHajat(title, f).filter((k) => !hajatOf(k)!.hati);
  return m.length ? m : [hajatOfCat(cat)];
}

const MOOD: Record<string, HajatKey | undefined> = { sedih: "sedih", cemas: "cemas", lelah: "lelah", marah: "marah", syukur: "syukur", senang: "syukur" };
/** Dari Diary: suasana hati yang dipilih, lalu isi tulisannya. */
export function hajatOfDiary(mood: string | null | undefined, text: string, f: Faith): HajatKey[] {
  const m = matchHajat(text, f);
  const s = mood ? MOOD[mood] : undefined;
  if (!s) return m;
  // Senang atau syukur: keinginan yang disebut tetap ditawarkan, tetapi bukan sedih yang kebetulan tertulis.
  const rest = m.filter((k) => k !== s && (s === "syukur" ? !hajatOf(k)!.hati : k !== "syukur"));
  return [s, ...rest].slice(0, 3);
}

/** Tulisan yang butuh pertolongan orang lebih dulu, bukan sekadar saran amalan. */
export const butuhTolong = (text: string) => /\b(bunuh diri|akhiri hidup|mengakhiri hidup|mau mati|ingin mati|pengen mati|pingin mati|lebih baik mati|tidak ingin hidup|nggak mau hidup|gak mau hidup|ga mau hidup|capek hidup|cape hidup|menyakiti diri|melukai diri|self ?harm|suicide)\b/i.test(text);

export type Butir = { /** Kunci: r: bacaan, c: rangkaian, a: amalan perbuatan. */ key: string; w: Waktu };
export type Saran = { ayat?: { arti: string; src: string }; note?: string; butir: Butir[] };
const b = (...l: string[]): Butir[] => l.map((x) => { const [key, w] = x.split("@"); return { key, w: w as Waktu }; });

/** Tiga pertama = yang disarankan lebih dulu. Artinya memakai terjemahan Kementerian Agama. */
const ISLAM: Record<HajatKey, Saran> = {
  kendaraan: { ayat: { arti: "Siapa yang bertakwa kepada Allah, niscaya Dia akan membukakan jalan keluar baginya dan menganugerahkan kepadanya rezeki dari arah yang tidak dia duga.", src: "QS At-Talaq: 2-3" }, note: "Tidak ada doa khusus dari Nabi ﷺ untuk mendapatkan kendaraan. Yang ada adalah doa meminta rezeki dan amalan yang melapangkannya. Setelah kendaraannya ada, baca doa saat baru memilikinya.", butir: b("a:sholat5@sholat", "r:doa_lengkap_rezeki@sholat", "a:dhuha@pagi", "r:istighfar100@malam", "a:sedekah_subuh@pagi", "a:tahajud@sepertiga", "a:puasa_senin_kamis@petang", "r:doa_kendaraan@bebas", "r:doa_punya_baru@bebas") },
  rumah: { ayat: { arti: "Siapa yang bertawakal kepada Allah, niscaya Allah akan mencukupkan (keperluan)-nya.", src: "QS At-Talaq: 3" }, butir: b("a:sholat5@sholat", "r:doa_rumah@sholat", "a:dhuha@pagi", "r:istighfar100@malam", "a:sedekah_subuh@pagi", "a:tahajud@sepertiga", "a:silaturahim@bebas") },
  rezeki: { ayat: { arti: "Tidak satu pun hewan yang bergerak di atas bumi melainkan dijamin rezekinya oleh Allah.", src: "QS Hud: 6" }, butir: b("a:sholat5@sholat", "r:ilmu_rezeki_amal@pagi", "r:istighfar100@malam", "a:dhuha@pagi", "a:sedekah_subuh@pagi", "a:silaturahim@bebas", "r:doa_kecukupan@sholat", "a:tahajud@sepertiga") },
  usaha: { ayat: { arti: "Bertebaranlah kamu di bumi, carilah karunia Allah, dan ingatlah Allah sebanyak-banyaknya agar kamu beruntung.", src: "QS Al-Jumu'ah: 10" }, butir: b("a:sholat5@sholat", "a:berangkat_pagi@pagi", "r:ilmu_rezeki_amal@pagi", "a:jujur_dagang@siang", "a:dhuha@pagi", "a:sedekah_subuh@pagi", "r:istighfar100@malam", "a:bantu_orang@bebas") },
  utang: { ayat: { arti: "Sesungguhnya beserta kesulitan ada kemudahan.", src: "QS Al-Insyirah: 6" }, butir: b("a:niat_lunas@bebas", "r:utang_halal@sholat", "r:gelisah_malas@pagi", "r:doa_lunas_tidur@tidur", "a:sholat5@sholat", "r:istighfar100@malam", "a:dhuha@pagi", "a:tahajud@sepertiga") },
  kerja: { ayat: { arti: "Siapa yang bertawakal kepada Allah, niscaya Allah akan mencukupkan (keperluan)-nya.", src: "QS At-Talaq: 3" }, butir: b("a:sholat5@sholat", "r:rezeki_musa@sholat", "r:doa_dimudahkan@pagi", "a:dhuha@pagi", "a:berbakti@bebas", "a:sedekah_subuh@pagi", "a:tahajud@sepertiga", "r:la_sahla@bebas") },
  jodoh: { ayat: { arti: "Jika mereka miskin, Allah akan memberi kemampuan kepada mereka dengan karunia-Nya.", src: "QS An-Nur: 32, tentang orang yang hendak menikah" }, note: "Nabi ﷺ menganjurkan puasa bagi yang belum mampu menikah (HR. Bukhari 5066).", butir: b("a:sholat5@sholat", "r:doa_keluarga@sholat", "a:istikharah@malam", "a:puasa_senin_kamis@petang", "a:tahajud@sepertiga", "a:berbakti@bebas", "a:silaturahim@bebas") },
  keturunan: { ayat: { arti: "Mohonlah ampun kepada Tuhanmu … niscaya Dia akan … memperbanyak harta dan anak-anakmu.", src: "QS Nuh: 10-12" }, butir: b("r:doa_zakariya@sholat", "r:istighfar100@malam", "a:tahajud@sepertiga", "r:doa_anak_saleh@sholat", "r:doa_keturunan@sholat", "a:sedekah_subuh@pagi", "a:berobat@bebas") },
  keluarga: { ayat: { arti: "Wahai Tuhanku, sayangilah keduanya sebagaimana mereka berdua (menyayangiku ketika) mendidik aku pada waktu kecil.", src: "QS Al-Isra: 24" }, butir: b("a:berbakti@bebas", "r:doa_orang_tua@sholat", "r:doa_keluarga@sholat", "a:sholat5@sholat", "a:silaturahim@bebas", "a:tilawah@bebas", "a:doakan_orang@bebas") },
  sehat: { ayat: { arti: "Apabila aku sakit, Dialah yang menyembuhkanku.", src: "QS Asy-Syu'ara: 80" }, note: "Doa menemani pengobatan, bukan menggantikannya. Tetap periksa ke dokter dan minum obat sesuai anjuran.", butir: b("a:berobat@bebas", "r:afini@pagi", "r:doa_sakit_badan@bebas", "r:doa_ayyub@sholat", "r:doa_jenguk@bebas", "a:sedekah_subuh@pagi", "r:afwa_afiyah@petang") },
  ilmu: { ayat: { arti: "Ya Tuhanku, tambahkanlah ilmu kepadaku.", src: "QS Taha: 114" }, butir: b("a:sholat5@sholat", "r:doa_ilmu@pagi", "r:doa_dimudahkan@pagi", "a:tahajud@sepertiga", "a:berbakti@bebas", "a:dhuha@pagi", "r:la_sahla@bebas") },
  haji: { ayat: { arti: "Kewajiban manusia terhadap Allah adalah melaksanakan ibadah haji ke Baitullah, (yaitu bagi) orang yang mampu mengadakan perjalanan ke sana.", src: "QS Ali Imran: 97" }, butir: b("a:sholat5@sholat", "r:doa_manasik@sholat", "a:sedekah_subuh@pagi", "a:tahajud@sepertiga", "r:istighfar100@malam", "r:ibrahimiyah@bebas", "a:berbakti@bebas") },
  perjalanan: { ayat: { arti: "Ya Tuhanku, masukkan aku (ke tempat dan keadaan apa saja) dengan cara yang benar, keluarkan (pula) aku dengan cara yang benar.", src: "QS Al-Isra: 80" }, butir: b("r:doa_keluar_rumah@pagi", "r:doa_kendaraan@bebas", "a:sholat5@sholat", "r:doa_titip_pergi@bebas", "r:kalimatillah@petang", "a:sedekah_subuh@pagi") },
  keputusan: { ayat: { arti: "Apabila engkau telah membulatkan tekad, bertawakallah kepada Allah.", src: "QS Ali Imran: 159" }, butir: b("a:istikharah@malam", "r:doa_petunjuk@sholat", "a:sholat5@sholat", "a:tahajud@sepertiga", "r:doa_kecukupan@sholat", "r:doa_perbaiki_urusan@malam") },
  taubat: { ayat: { arti: "Janganlah berputus asa dari rahmat Allah. Sesungguhnya Allah mengampuni dosa semuanya.", src: "QS Az-Zumar: 53" }, butir: b("a:sholat_taubat@malam", "r:sayyidul_istighfar@pagi", "a:sholat5@sholat", "r:doa_taubat_adam@sholat", "r:istighfar100@malam", "r:doa_teguh_hati@sholat", "a:sedekah_subuh@pagi", "a:tilawah@bebas") },
  sedih: { ayat: { arti: "Janganlah engkau bersedih, sesungguhnya Allah bersama kita.", src: "QS At-Taubah: 40" }, butir: b("r:doa_yaqub@bebas", "r:gelisah_malas@sholat", "a:tilawah@bebas", "r:doa_kesulitan@bebas", "r:dzikir_yunus@malam", "a:tahajud@sepertiga", "a:bantu_orang@bebas", "r:doa_musibah@bebas") },
  cemas: { ayat: { arti: "Ingatlah, bahwa hanya dengan mengingat Allah hati akan selalu tenteram.", src: "QS Ar-Ra'd: 28" }, butir: b("r:hasbunallah@bebas", "r:gelisah_malas@pagi", "a:sholat_hajat@malam", "r:doa_kesulitan@bebas", "r:ya_hayyu@pagi", "a:tilawah@bebas", "r:doa_tidur@tidur") },
  marah: { ayat: { arti: "Orang-orang yang mengendalikan kemurkaannya, dan orang-orang yang memaafkan (kesalahan) orang lain. Allah mencintai orang-orang yang berbuat kebaikan.", src: "QS Ali Imran: 134" }, butir: b("r:doa_marah@bebas", "a:tenang_marah@bebas", "r:astaghfirullah@bebas", "r:doa_sabar@sholat", "a:doakan_orang@bebas", "a:puasa_senin_kamis@petang") },
  lelah: { ayat: { arti: "Allah tidak membebani seseorang, kecuali menurut kesanggupannya.", src: "QS Al-Baqarah: 286" }, note: "Saat Fatimah lelah mengurus rumah, Nabi ﷺ mengajarkan tasbih, tahmid, dan takbir sebelum tidur (HR. Bukhari 6318).", butir: b("c:tasbih_tidur@tidur", "r:doa_ringan_beban@sholat", "r:hauqalah@bebas", "r:doa_tidur@tidur", "r:la_sahla@pagi", "a:sholat5@sholat") },
  syukur: { ayat: { arti: "Sesungguhnya jika kamu bersyukur, niscaya Aku akan menambah (nikmat) kepadamu.", src: "QS Ibrahim: 7" }, butir: b("r:doa_syukur@sholat", "a:sujud_syukur@bebas", "a:dhuha@pagi", "r:doa_bantu_ibadah@sholat", "a:sedekah_subuh@pagi", "r:doa_nikmat@bebas", "a:berbakti@bebas") },
};

type Grup = "materi" | "keluarga" | "sehat" | "hati" | "syukur" | "taubat";
const GRUP: Record<HajatKey, Grup> = { kendaraan: "materi", rumah: "materi", rezeki: "materi", usaha: "materi", utang: "materi", kerja: "materi", ilmu: "materi", haji: "materi", perjalanan: "materi", keputusan: "materi", jodoh: "keluarga", keturunan: "keluarga", keluarga: "keluarga", sehat: "sehat", sedih: "hati", cemas: "hati", marah: "hati", lelah: "hati", syukur: "syukur", taubat: "taubat" };
const DOKTER = "Doa menemani pengobatan, bukan menggantikannya. Tetap periksa ke dokter dan minum obat sesuai anjuran.";

const nasrani = (p: "kr" | "kt"): Record<Grup, Saran> => {
  const minggu = p === "kt" ? "a:misa@pagi" : "a:ibadah_minggu@pagi";
  const khas = p === "kt" ? "a:rosario@malam" : "r:kr_rencana@pagi";
  return {
    materi: { ayat: { arti: "Carilah dahulu Kerajaan Allah dan kebenarannya, maka semuanya itu akan ditambahkan kepadamu.", src: "Matius 6:33" }, butir: b(`r:${p}_hajat@pagi`, "a:saat_teduh@pagi", "a:persembahan@bebas", khas, `r:${p}_kerja@pagi`, `r:${p}_mimpi@malam`, minggu, "a:puasa_doa@petang") },
    keluarga: { ayat: { arti: "Kasih itu sabar; kasih itu murah hati.", src: "1 Korintus 13:4" }, butir: b(`r:${p}_keluarga@malam`, "a:hormati_ortu@bebas", "a:doa_pm@bebas", khas, `r:${p}_hajat@pagi`, minggu) },
    sehat: { ayat: { arti: "Sembuhkanlah aku, ya TUHAN, maka aku akan sembuh.", src: "Yeremia 17:14" }, note: DOKTER, butir: b(`r:${p}_hajat@pagi`, "a:doa_pm@bebas", `r:${p}_hati@bebas`, khas, "a:alkitab@malam", minggu) },
    hati: { ayat: { arti: "TUHAN itu dekat kepada orang-orang yang patah hati.", src: "Mazmur 34:19" }, butir: b(`r:${p}_hati@bebas`, "a:saat_teduh@pagi", "a:alkitab@malam", "a:ampuni@tidur", khas, `r:${p}_malam@tidur`) },
    syukur: { ayat: { arti: "Mengucap syukurlah dalam segala hal.", src: "1 Tesalonika 5:18" }, butir: b(`r:${p}_syukur@malam`, "a:persembahan@bebas", "a:saat_teduh@pagi", "a:hormati_ortu@bebas", minggu) },
    taubat: { ayat: { arti: "Jika kita mengaku dosa kita, maka Ia adalah setia dan adil, sehingga Ia akan mengampuni segala dosa kita.", src: "1 Yohanes 1:9" }, butir: b(`r:${p}_ampun@malam`, "a:saat_teduh@pagi", "a:ampuni@tidur", "a:alkitab@malam", minggu) },
  };
};
/** Kitab selain Alkitab ditulis maknanya saja, bukan kutipan persis. */
const LAIN: Record<Exclude<Faith, "islam">, Record<Grup, Saran>> = {
  kristen: nasrani("kr"),
  katolik: nasrani("kt"),
  hindu: {
    materi: { ayat: { arti: "Kerjakan kewajibanmu dengan sepenuh hati, tanpa terikat pada hasilnya.", src: "Makna Bhagavad Gita II.47" }, butir: b("a:tri_sandhya@bebas", "r:hd_mulai_kerja@pagi", "a:dana_punia@bebas", "r:hd_mimpi@malam", "a:yadnya_sesa@pagi", "c:hd_japa@pagi", "a:upawasa@petang") },
    keluarga: { ayat: { arti: "Hormatilah ibu, ayah, guru, dan tamumu.", src: "Makna Taittiriya Upanisad I.11" }, butir: b("a:bakti_ortu_hd@bebas", "a:tri_sandhya@bebas", "a:yadnya_sesa@pagi", "r:hd_mimpi@malam", "r:hd_santih@malam") },
    sehat: { ayat: { arti: "Seimbang dalam makan, bekerja, dan beristirahat menghapus penderitaan.", src: "Makna Bhagavad Gita VI.17" }, note: DOKTER, butir: b("a:tri_sandhya@bebas", "r:hd_gayatri@pagi", "r:hd_santih@malam", "a:upawasa@petang", "a:dana_punia@bebas") },
    hati: { ayat: { arti: "Suka dan duka datang dan pergi. Hadapilah dengan sabar.", src: "Makna Bhagavad Gita II.14" }, butir: b("r:hd_hati@bebas", "a:tri_sandhya@bebas", "r:hd_santih@malam", "r:hd_asato@malam", "c:hd_japa@pagi") },
    syukur: { ayat: { arti: "Selembar daun, bunga, buah, atau air yang dipersembahkan dengan bakti akan diterima.", src: "Makna Bhagavad Gita IX.26" }, butir: b("r:hd_syukur@malam", "a:dana_punia@bebas", "a:yadnya_sesa@pagi", "a:tri_sandhya@bebas") },
    taubat: { ayat: { arti: "Hendaklah seseorang mengangkat dirinya dengan dirinya sendiri, dan tidak menjatuhkan dirinya.", src: "Makna Bhagavad Gita VI.5" }, butir: b("r:hd_asato@malam", "a:tri_sandhya@bebas", "a:dana_punia@bebas", "r:hd_hati@bebas") },
  },
  buddha: {
    materi: { ayat: { arti: "Kamu sendirilah yang harus berusaha. Para Buddha hanya menunjukkan jalan.", src: "Makna Dhammapada 276" }, butir: b("r:bd_mimpi@pagi", "a:berdana@bebas", "a:meditasi@pagi", "a:pancasila_bd@tidur", "a:paritta@bebas", "r:bd_metta@malam") },
    keluarga: { ayat: { arti: "Membantu ayah dan ibu, serta menjaga pasangan dan anak, adalah berkah utama.", src: "Makna Mangala Sutta" }, butir: b("a:bakti_ortu_bd@bebas", "r:bd_metta_diri@malam", "a:paritta@bebas", "a:pancasila_bd@tidur", "a:berdana@bebas") },
    sehat: { ayat: { arti: "Kesehatan adalah keuntungan terbesar, dan merasa cukup adalah kekayaan terbesar.", src: "Makna Dhammapada 204" }, note: DOKTER, butir: b("a:meditasi@pagi", "r:bd_metta_diri@malam", "a:paritta@bebas", "a:pancasila_bd@tidur") },
    hati: { ayat: { arti: "Kalahkan kemarahan dengan cinta kasih, dan kejahatan dengan kebaikan.", src: "Makna Dhammapada 223" }, butir: b("r:bd_hati@bebas", "a:meditasi@pagi", "r:bd_metta_diri@malam", "a:paritta@bebas", "r:bd_metta@malam") },
    syukur: { ayat: { arti: "Hormat, rendah hati, merasa cukup, dan bersyukur adalah berkah utama.", src: "Makna Mangala Sutta" }, butir: b("r:bd_syukur@malam", "a:berdana@bebas", "a:bakti_ortu_bd@bebas", "r:bd_metta@malam") },
    taubat: { ayat: { arti: "Tidak berbuat jahat, menambah kebajikan, dan membersihkan pikiran.", src: "Makna Dhammapada 183" }, butir: b("a:pancasila_bd@tidur", "r:bd_tisarana@pagi", "a:meditasi@pagi", "a:berdana@bebas") },
  },
  konghucu: {
    materi: { ayat: { arti: "Seorang yang berbudi memperhatikan kebenaran, bukan keuntungan semata.", src: "Makna Lunyu IV.16" }, butir: b("r:kh_mimpi@pagi", "a:sembahyang@bebas", "a:kebajikan@bebas", "r:kh_periksa@malam", "a:jing_zuo@malam", "r:kh_wei_de@pagi") },
    keluarga: { ayat: { arti: "Berbakti dan rendah hati adalah pokok peri cinta kasih.", src: "Makna Lunyu I.2" }, butir: b("a:xiao@bebas", "a:sembahyang@bebas", "a:kebajikan@bebas", "r:kh_mimpi@pagi") },
    sehat: { ayat: { arti: "Tubuh ini pemberian ayah dan ibu, maka jagalah baik-baik.", src: "Makna Xiao Jing I" }, note: DOKTER, butir: b("a:jing_zuo@malam", "a:sembahyang@bebas", "r:kh_hati@bebas", "r:kh_syukur@malam") },
    hati: { ayat: { arti: "Bila memeriksa diri dan tidak menemukan kesalahan, apa yang perlu disedihkan atau ditakutkan?", src: "Makna Lunyu XII.4" }, butir: b("r:kh_hati@bebas", "a:jing_zuo@malam", "a:sembahyang@bebas", "r:kh_wei_de@pagi", "a:kebajikan@bebas") },
    syukur: { ayat: { arti: "Yang mencintai sesama membantu orang lain tegak, sebagaimana ia sendiri ingin tegak.", src: "Makna Lunyu VI.30" }, butir: b("r:kh_syukur@malam", "a:kebajikan@bebas", "a:xiao@bebas", "a:sembahyang@bebas") },
    taubat: { ayat: { arti: "Bersalah dan tidak mau memperbaiki, itulah kesalahan yang sesungguhnya.", src: "Makna Lunyu XV.30" }, butir: b("r:kh_periksa@malam", "a:jing_zuo@malam", "a:kebajikan@bebas", "a:sembahyang@bebas") },
  },
  umum: {
    materi: { butir: b("r:um_mimpi@pagi", "a:um_tenang@pagi", "a:um_berbagi@bebas", "a:um_tulis_syukur@malam", "a:um_kebaikan@bebas") },
    keluarga: { butir: b("a:um_kabari_ortu@bebas", "a:um_kebaikan@bebas", "a:um_tulis_syukur@malam", "r:um_mimpi@pagi") },
    sehat: { note: "Tetap periksa ke dokter dan minum obat sesuai anjuran.", butir: b("a:um_tenang@pagi", "a:um_hening@malam", "r:um_napas@bebas", "a:um_tulis_syukur@malam") },
    hati: { butir: b("r:um_hati@bebas", "a:um_tenang@pagi", "a:um_hening@malam", "a:um_tulis_syukur@malam", "a:um_kabari_ortu@bebas") },
    syukur: { butir: b("a:um_tulis_syukur@malam", "r:um_syukur@malam", "a:um_kebaikan@bebas", "a:um_berbagi@bebas") },
    taubat: { butir: b("a:um_hening@malam", "a:um_kebaikan@bebas", "r:um_mimpi@pagi", "a:um_tulis_syukur@malam") },
  },
};
export const saranFor = (f: Faith, k: HajatKey): Saran => (f === "islam" ? ISLAM[k] : LAIN[f][GRUP[k]]);
