import type { Chain, Closing, Faith, Reading } from "./ikhtiar";

/**
 * Bacaan agama selain Islam untuk Ikhtiar Langit. Setara: penghitung, pengingat, dan sambungan ke mimpi sama.
 * Doa yang ditulis EClub sendiri diberi jenis "eclub", supaya tidak dikira teks resmi agama.
 * Sumber: buku Doa dalam Agama Hindu (PAKIS Bali, dpma.baliprov.go.id), Tuntunan Paritta Suci,
 * buku siswa Pendidikan Agama Khonghucu Kemendikbud, doa harian Katolik yang umum dipakai, dan Alkitab.
 */
const E = "Disusun EClub, boleh diganti dengan kata-katamu sendiri";

const KATOLIK: Reading[] = [
  { key: "kt_bapa_kami", cat: "doa", name: "Bapa Kami", latin: "Bapa kami yang ada di surga, dimuliakanlah nama-Mu. Datanglah kerajaan-Mu. Jadilah kehendak-Mu di atas bumi seperti di dalam surga. Berilah kami rezeki pada hari ini, dan ampunilah kesalahan kami, seperti kami pun mengampuni yang bersalah kepada kami. Dan janganlah masukkan kami ke dalam pencobaan, tetapi bebaskanlah kami dari yang jahat. Amin.", n: 1, opts: [1, 3], when: "Pagi, malam, dan kapan saja.", src: "Doa pokok Gereja Katolik; Matius 6:9-13", kind: "kitab", free: true },
  { key: "kt_salam_maria", cat: "doa", name: "Salam Maria", latin: "Salam Maria, penuh rahmat, Tuhan sertamu. Terpujilah engkau di antara wanita, dan terpujilah buah tubuhmu, Yesus. Santa Maria, bunda Allah, doakanlah kami yang berdosa ini, sekarang dan waktu kami mati. Amin.", n: 10, opts: [3, 10, 50], when: "10x untuk satu peristiwa Rosario, 50x untuk Rosario lengkap.", src: "Doa pokok Gereja Katolik; Lukas 1:28 dan 1:42", kind: "tradisi", free: true },
  { key: "kt_kemuliaan", cat: "doa", name: "Kemuliaan", latin: "Kemuliaan kepada Bapa dan Putra dan Roh Kudus, seperti pada permulaan, sekarang, selalu, dan sepanjang segala abad. Amin.", n: 1, opts: [1, 3], when: "Penutup setiap peristiwa Rosario.", src: "Doa pokok Gereja Katolik", kind: "tradisi", free: true },
  { key: "kt_koronka", cat: "doa", name: "Koronka Kerahiman Ilahi", latin: "Demi sengsara Yesus yang pedih, tunjukkanlah belas kasih-Mu kepada kami dan seluruh dunia.", n: 50, opts: [10, 50], when: "Umumnya jam 15.00.", src: "Devosi Kerahiman Ilahi", kind: "tradisi" },
  { key: "kt_doa_yesus", cat: "doa", name: "Doa Yesus", latin: "Tuhan Yesus Kristus, Putra Allah, kasihanilah aku, orang berdosa.", n: 33, opts: [10, 33, 100], bebas: true, when: "Pelan mengikuti napas, saat hati gelisah.", src: "Tradisi doa Kristen Timur", kind: "tradisi" },
];
const KRISTEN: Reading[] = [
  { key: "kr_bapa_kami", cat: "doa", name: "Doa Bapa Kami", latin: "Bapa kami yang di sorga, dikuduskanlah nama-Mu, datanglah Kerajaan-Mu, jadilah kehendak-Mu di bumi seperti di sorga. Berikanlah kami pada hari ini makanan kami yang secukupnya, dan ampunilah kami akan kesalahan kami, seperti kami juga mengampuni orang yang bersalah kepada kami. Dan janganlah membawa kami ke dalam pencobaan, tetapi lepaskanlah kami dari pada yang jahat. Karena Engkaulah yang empunya Kerajaan dan kuasa dan kemuliaan sampai selama-lamanya. Amin.", n: 1, opts: [1, 3], when: "Pagi, malam, dan kapan saja.", src: "Matius 6:9-13", kind: "kitab", free: true },
  { key: "kr_gembala", cat: "doa", name: "Tuhan gembalaku", latin: "Tuhan adalah gembalaku, takkan kekurangan aku.", n: 7, opts: [3, 7, 21], bebas: true, when: "Saat khawatir soal rezeki.", src: "Mazmur 23:1", kind: "kitab", free: true },
  { key: "kr_kekuatan", cat: "doa", name: "Kekuatan dari Tuhan", latin: "Segala perkara dapat kutanggung di dalam Dia yang memberi kekuatan kepadaku.", n: 7, opts: [3, 7, 21], bebas: true, when: "Sebelum tugas yang berat.", src: "Filipi 4:13", kind: "kitab" },
  { key: "kr_rencana", cat: "doa", name: "Menyerahkan rencana", latin: "Serahkanlah perbuatanmu kepada Tuhan, maka terlaksanalah segala rencanamu.", n: 3, opts: [3, 7, 21], bebas: true, when: "Pagi hari, sebelum menulis rencana.", src: "Amsal 16:3", kind: "kitab" },
  { key: "kr_hari_ini", cat: "doa", name: "Syukur untuk hari ini", latin: "Inilah hari yang dijadikan Tuhan, marilah kita bersorak-sorak dan bersukacita karenanya.", n: 3, opts: [3, 7], bebas: true, when: "Saat bangun pagi.", src: "Mazmur 118:24", kind: "kitab" },
];
const doaNasrani = (p: string): Reading[] => [
  { key: `${p}_kerja`, cat: "harian", name: "Doa sebelum bekerja", latin: "Tuhan, pakailah tangan dan pikiranku hari ini. Beri aku kejujuran saat bekerja, kesabaran saat melayani, dan hikmat saat memutuskan. Berkatilah usahaku supaya jadi berkat bagi orang lain. Amin.", n: 1, when: "Sebelum mulai bekerja atau membuka toko.", src: E, kind: "eclub" },
  { key: `${p}_makan`, cat: "harian", name: "Doa makan", latin: "Tuhan, terima kasih untuk makanan ini dan untuk semua yang menyiapkannya. Berkatilah makanan ini supaya menguatkan kami. Amin.", n: 1, when: "Sebelum makan.", src: E, kind: "eclub" },
  { key: `${p}_malam`, cat: "harian", name: "Doa malam", latin: "Tuhan, terima kasih untuk hari ini. Ampunilah kekuranganku, jagalah keluargaku, dan berilah aku istirahat yang tenang. Besok kuserahkan kepada-Mu. Amin.", n: 1, when: "Sebelum tidur.", src: E, kind: "eclub" },
  { key: `${p}_mimpi`, cat: "mimpi", name: "Doa untuk mimpiku", latin: "Tuhan, Engkau tahu mimpi yang kusimpan. Bila ini baik menurut-Mu, tuntunlah langkahku dan cukupkanlah yang kuperlukan. Ajari aku setia pada langkah kecil hari ini. Amin.", n: 1, when: "Setelah menulis langkah untuk mimpimu.", src: E, kind: "eclub" },
  { key: `${p}_keluarga`, cat: "mimpi", name: "Doa untuk keluarga", latin: "Tuhan, jagalah orang tua, pasangan, dan anak-anakku. Penuhilah rumah kami dengan kasih, damai, dan kesehatan. Amin.", n: 1, when: "Pagi atau malam bersama keluarga.", src: E, kind: "eclub" },
  { key: `${p}_hajat`, cat: "mimpi", name: "Menyatakan keinginan kepada Allah", latin: "Janganlah hendaknya kamu kuatir tentang apa pun juga, tetapi nyatakanlah dalam segala hal keinginanmu kepada Allah dalam doa dan permohonan dengan ucapan syukur.", n: 1, opts: [1, 3, 7], bebas: true, when: "Sebelum menyebutkan hajatmu dalam doa.", src: "Filipi 4:6", kind: "kitab", free: true },
  { key: `${p}_hati`, cat: "harian", name: "Saat hati letih", latin: "Marilah kepada-Ku, semua yang letih lesu dan berbeban berat, Aku akan memberi kelegaan kepadamu.", n: 3, opts: [1, 3, 7], bebas: true, when: "Saat sedih, cemas, atau sangat lelah.", src: "Matius 11:28", kind: "kitab", free: true },
  { key: `${p}_syukur`, cat: "harian", name: "Doa syukur", latin: "Tuhan, terima kasih untuk kebaikan-Mu hari ini, yang besar dan yang kecil. Ajari aku memakai berkat ini untuk menolong orang lain. Amin.", n: 1, when: "Saat mendapat kabar baik, atau malam hari.", src: E, kind: "eclub", free: true },
  { key: `${p}_ampun`, cat: "harian", name: "Mohon pengampunan", latin: "Tuhan, aku menyesali kesalahanku. Ampunilah aku, pulihkan yang kurusak, dan beri aku keberanian untuk memperbaikinya. Amin.", n: 1, when: "Saat menyesal dan ingin memulai lagi.", src: E, kind: "eclub", free: true },
];

const HINDU: Reading[] = [
  { key: "hd_gayatri", cat: "doa", name: "Gayatri Mantram", latin: "Om bhur bhuvah svah, tat savitur varenyam, bhargo devasya dhimahi, dhiyo yo nah pracodayat", arti: "Kami memuja kemuliaan Hyang Widhi yang menguasai bumi, langit, dan surga. Semoga pikiran kami diberi kecerdasan dan semangat", n: 108, opts: [3, 21, 108], when: "Pagi, siang, dan sore. Japa umumnya 108x.", src: "Bait pertama Puja Tri Sandhya; Rgveda III.62.10", kind: "kitab", free: true },
  { key: "hd_namah_siwaya", cat: "doa", name: "Japa Om Namah Shivaya", latin: "Om Namah Shivaya", arti: "Sembah sujud kepada Siwa", n: 108, opts: [21, 108], when: "Saat japa atau meditasi.", src: "Panca Aksara, tradisi Siwa", kind: "tradisi", free: true },
  { key: "hd_trisandhya", cat: "doa", name: "Puja Tri Sandhya", latin: "Om bhur bhuvah svah, tat savitur varenyam, bhargo devasya dhimahi, dhiyo yo nah pracodayat.\n\nOm Narayana evedam sarvam, yad bhutam yac ca bhavyam, niskalanko niranjano nirvikalpo, nirakhyatah suddho deva eko, Narayano na dvitiyo'sti kascit.\n\nOm tvam Sivah tvam Mahadevah, Isvarah Paramesvarah, Brahma Visnusca Rudrasca, Purusah parikirtitah.\n\nOm papo'ham papakarmaham, papatma papasambhavah, trahi mam Pundarikaksa, sabahyabhyantarah sucih.\n\nOm ksamasva mam Mahadeva, sarvaprani hitankara, mam moca sarva papebhyah, palayasva sada Siva.\n\nOm ksantavyah kayiko dosah, ksantavyo vaciko mama, ksantavyo manaso dosah, tat pramadat ksamasva mam.\n\nOm Santih, Santih, Santih, Om.", arti: "Enam bait: memuja Hyang Widhi, mengakui kekurangan diri, memohon perlindungan dan ampunan, lalu ditutup damai", n: 1, when: "3x sehari: pagi, siang, dan sore.", src: "Puja Tri Sandhya", kind: "kitab" },
  { key: "hd_mulai_kerja", cat: "harian", name: "Memulai pekerjaan", latin: "Om avighnam astu namo sidham. Om sidhirastu tad astu svaha", arti: "Semoga tidak ada halangan, dan semoga pekerjaan ini berhasil", n: 1, opts: [1, 3], when: "Sebelum mulai bekerja.", src: "Buku Doa dalam Agama Hindu, PAKIS Bali", kind: "kitab" },
  { key: "hd_makan", cat: "harian", name: "Sebelum makan", latin: "Om anugraha amrtadi sanjiwani ya namah svaha", arti: "Semoga makanan ini menjadi anugerah yang menghidupi kami", n: 1, when: "Sebelum makan.", src: "Doa sehari-hari Hindu yang umum dipakai", kind: "tradisi" },
  { key: "hd_asato", cat: "harian", name: "Menuju terang", latin: "Om asato ma sad gamaya, tamaso ma jyotir gamaya, mrtyor ma'mrtam gamaya", arti: "Tuntunlah aku dari yang tidak benar menuju kebenaran, dari gelap menuju terang, dari kematian menuju keabadian", n: 1, opts: [1, 3], when: "Malam sebelum tidur, atau saat hati gelap.", src: "Brhadaranyaka Upanisad 1.3.28", kind: "kitab" },
  { key: "hd_santih", cat: "harian", name: "Mohon kedamaian", latin: "Om Santih, Santih, Santih, Om", arti: "Semoga damai di hati, damai di dunia, damai selalu", n: 1, opts: [1, 3, 21], when: "Penutup doa.", src: "Penutup Puja Tri Sandhya", kind: "kitab", free: true },
  { key: "hd_mimpi", cat: "mimpi", name: "Doa untuk mimpiku", latin: "Om Hyang Widhi, tuntunlah pikiran, perkataan, dan perbuatanku supaya selaras dengan dharma. Bila mimpi ini baik, mudahkanlah jalanku dan kuatkan kerjaku hari ini.", n: 1, when: "Setelah menulis langkah untuk mimpimu.", src: E, kind: "eclub" },
  { key: "hd_hati", cat: "harian", name: "Doa saat hati berat", latin: "Om Hyang Widhi, terangilah pikiranku yang sedang gelap. Beri aku ketenangan untuk menerima, dan kekuatan untuk melangkah lagi. Om Santih, Santih, Santih, Om", n: 1, opts: [1, 3], when: "Saat sedih, cemas, marah, atau lelah.", src: E, kind: "eclub", free: true },
  { key: "hd_syukur", cat: "harian", name: "Doa syukur", latin: "Om Hyang Widhi, terima kasih atas anugerah hari ini. Semoga yang kuterima menjadi jalan kebaikan bagi banyak orang. Om Santih, Santih, Santih, Om", n: 1, opts: [1, 3], when: "Saat mendapat kabar baik, atau malam hari.", src: E, kind: "eclub", free: true },
];

const BUDDHA: Reading[] = [
  { key: "bd_namo_tassa", cat: "doa", name: "Namo Tassa", latin: "Namo tassa bhagavato arahato samma-sambuddhassa", arti: "Terpujilah Sang Bhagava, Yang Mahasuci, Yang telah mencapai penerangan sempurna", n: 3, opts: [3], when: "3x, pembuka puja bakti pagi dan petang.", src: "Tuntunan Paritta Suci", kind: "kitab", free: true },
  { key: "bd_tisarana", cat: "doa", name: "Tisarana", latin: "Buddham saranam gacchami. Dhammam saranam gacchami. Sangham saranam gacchami", arti: "Aku berlindung kepada Buddha, Dhamma, dan Sangha", n: 3, opts: [3], when: "3x, setelah Namo Tassa.", src: "Tuntunan Paritta Suci", kind: "kitab", free: true },
  { key: "bd_metta", cat: "doa", name: "Cinta kasih", latin: "Sabbe satta bhavantu sukhitatta", arti: "Semoga semua makhluk berbahagia", n: 21, opts: [3, 21, 108], bebas: true, when: "Pagi, malam, atau saat sedang kesal kepada seseorang.", src: "Karaniya Metta Sutta (Sn 1.8)", kind: "kitab", free: true },
  { key: "bd_buddhaya", cat: "doa", name: "Namo Buddhaya", latin: "Namo Buddhaya", arti: "Terpujilah Buddha", n: 108, opts: [21, 108], when: "Dengan untaian mala 108 butir.", src: "Tradisi Buddhis", kind: "tradisi" },
  { key: "bd_mani", cat: "doa", name: "Om Mani Padme Hum", latin: "Om Mani Padme Hum", arti: "Mantra welas asih Avalokitesvara", n: 108, opts: [21, 108], when: "Saat meditasi, tradisi Mahayana dan Vajrayana.", src: "Karandavyuha Sutra", kind: "kitab" },
  { key: "bd_amitabha", cat: "doa", name: "Namo Amitabha", latin: "Namo Amitabha Buddha", arti: "Terpujilah Buddha Amitabha", n: 108, opts: [21, 108], when: "Kapan saja, tradisi Tanah Suci.", src: "Tradisi Tanah Suci (Mahayana)", kind: "tradisi" },
  { key: "bd_metta_diri", cat: "harian", name: "Metta untuk diri dan keluarga", latin: "Semoga aku berbahagia, sehat, dan bebas dari kebencian. Semoga orang tuaku berbahagia. Semoga keluargaku berbahagia. Semoga semua makhluk berbahagia.", n: 1, opts: [1, 3], when: "Sebelum tidur.", src: E, kind: "eclub" },
  { key: "bd_mimpi", cat: "mimpi", name: "Tekad untuk mimpiku", latin: "Semoga aku berusaha dengan sadar, tekun, dan jujur. Semoga hasil usahaku membawa manfaat bagi diriku dan banyak makhluk.", n: 1, when: "Setelah menulis langkah untuk mimpimu.", src: E, kind: "eclub" },
  { key: "bd_hati", cat: "harian", name: "Saat hati berat", latin: "Perasaan ini datang, tinggal sebentar, lalu berlalu. Semoga aku menerimanya dengan sadar. Semoga aku tenang, sabar, dan penuh welas asih.", n: 3, opts: [1, 3, 9], bebas: true, when: "Saat sedih, cemas, marah, atau lelah.", src: E, kind: "eclub", free: true },
  { key: "bd_syukur", cat: "harian", name: "Bersyukur dan berbagi jasa", latin: "Terima kasih atas kebaikan yang kuterima hari ini. Semoga jasa kebajikan ini mengalir kepada orang tua, keluarga, dan semua makhluk.", n: 1, opts: [1, 3], when: "Saat mendapat kabar baik, atau malam hari.", src: E, kind: "eclub", free: true },
];

const KHONGHUCU: Reading[] = [
  { key: "kh_wei_de", cat: "doa", name: "Wei De Dong Tian", latin: "Wei De Dong Tian. Xian You Yi De", arti: "Hanya kebajikan yang berkenan kepada Tian. Sungguh, milikilah yang satu itu: kebajikan", n: 3, opts: [3, 9], bebas: true, when: "Saat memulai hari atau bertemu sesama umat.", src: "Buku siswa Pendidikan Agama Khonghucu, Kemendikbud", kind: "kitab", free: true },
  { key: "kh_syukur", cat: "doa", name: "Syukur kepada Tian", latin: "Xie Tian zhi en. Shanzai", arti: "Puji syukur atas rahmat Tian. Semoga demikianlah yang sebaik-baiknya", n: 3, opts: [1, 3, 9], bebas: true, when: "Pagi, malam, dan setelah makan.", src: "Buku siswa Pendidikan Agama Khonghucu, Kemendikbud", kind: "kitab", free: true },
  { key: "kh_huangyi", cat: "doa", name: "Penutup sembahyang", latin: "Huang Yi Shangdi, Wei Tian You De. Shanzai", arti: "Mahabesar Tian, senantiasa melindungi kebajikan. Semoga demikianlah yang sebaik-baiknya", n: 1, opts: [1, 3], when: "Penutup sembahyang pagi dan malam.", src: "Buku siswa Pendidikan Agama Khonghucu, Kemendikbud", kind: "kitab", free: true },
  { key: "kh_periksa", cat: "harian", name: "Memeriksa diri", latin: "Hari ini, sudahkah aku setia saat bekerja untuk orang lain? Sudahkah aku dapat dipercaya oleh teman? Sudahkah aku melatih yang kupelajari?", n: 1, when: "Malam sebelum tidur.", src: "Disarikan dari Lunyu I:4 (Zengzi memeriksa diri dalam tiga hal)", kind: "eclub" },
  { key: "kh_mimpi", cat: "mimpi", name: "Doa untuk mimpiku", latin: "Ya Tian, bimbinglah aku menggenapi tugasku dengan cinta kasih dan kebenaran. Kuatkan aku bekerja sungguh-sungguh, agar mimpi ini membawa kebajikan bagi keluarga dan sesama. Shanzai.", n: 1, when: "Setelah menulis langkah untuk mimpimu.", src: E, kind: "eclub" },
  { key: "kh_hati", cat: "harian", name: "Doa saat hati berat", latin: "Ya Tian, tenangkanlah hatiku. Tolong aku melihat apa yang bisa kuperbaiki, dan menerima yang di luar kuasaku. Shanzai.", n: 1, opts: [1, 3], when: "Saat sedih, cemas, marah, atau lelah.", src: E, kind: "eclub", free: true },
];

const UMUM: Reading[] = [
  { key: "um_napas", cat: "harian", name: "Napas tenang", latin: "Tarik napas, aku tenang. Embuskan napas, aku lepaskan.", n: 10, opts: [5, 10, 21], bebas: true, when: "Saat cemas atau sebelum rapat.", src: E, kind: "eclub", free: true },
  { key: "um_syukur", cat: "harian", name: "Tiga syukur", latin: "Hari ini aku bersyukur untuk… (sebutkan satu hal setiap ketukan)", n: 3, opts: [3, 5, 10], bebas: true, when: "Malam sebelum tidur.", src: E, kind: "eclub", free: true },
  { key: "um_mimpi", cat: "mimpi", name: "Niat untuk mimpiku", latin: "Aku memilih satu langkah kecil hari ini, mengerjakannya dengan jujur, dan percaya hasilnya akan datang pada waktunya.", n: 1, opts: [1, 3], when: "Pagi hari.", src: E, kind: "eclub", free: true },
  { key: "um_hati", cat: "harian", name: "Saat hati berat", latin: "Perasaan ini boleh ada. Aku menerimanya, aku beristirahat, dan aku melangkah lagi pelan-pelan.", n: 3, opts: [1, 3, 9], bebas: true, when: "Saat sedih, cemas, marah, atau lelah.", src: E, kind: "eclub", free: true },
];

export const LAIN: Record<Exclude<Faith, "islam">, Reading[]> = {
  kristen: [...KRISTEN, ...doaNasrani("kr")],
  katolik: [...KATOLIK, ...doaNasrani("kt")],
  hindu: HINDU,
  buddha: BUDDHA,
  konghucu: KHONGHUCU,
  umum: UMUM,
};

export const LAIN_CHAINS: Record<Exclude<Faith, "islam">, Chain[]> = {
  kristen: [{ key: "kr_pagi", title: "Saat teduh pagi", sub: "Syukur, Bapa Kami, lalu menyerahkan rencana", src: "Mazmur, Matius, Amsal", when: "Pagi sebelum beraktivitas", steps: [["kr_hari_ini", 1], ["kr_bapa_kami", 1], ["kr_rencana", 3]], free: true }],
  katolik: [{ key: "kt_rosario", title: "Rosario, satu peristiwa", sub: "Bapa Kami 1x, Salam Maria 10x, Kemuliaan 1x", src: "Tradisi Rosario", when: "Malam hari, atau kapan saja", steps: [["kt_bapa_kami", 1], ["kt_salam_maria", 10], ["kt_kemuliaan", 1]], free: true }],
  hindu: [{ key: "hd_japa", title: "Japa singkat", sub: "Gayatri 21x, lalu Santih", src: "Puja Tri Sandhya", when: "Pagi, siang, dan sore", steps: [["hd_gayatri", 21], ["hd_santih", 1]], free: true }],
  buddha: [{ key: "bd_puja", title: "Puja bakti singkat", sub: "Namo Tassa 3x, Tisarana 3x, Metta 3x", src: "Tuntunan Paritta Suci", when: "Pagi dan petang", steps: [["bd_namo_tassa", 3], ["bd_tisarana", 3], ["bd_metta", 3]], free: true }],
  konghucu: [{ key: "kh_sembahyang", title: "Sembahyang singkat", sub: "Syukur, kebajikan, lalu penutup", src: "Buku siswa Pendidikan Agama Khonghucu, Kemendikbud", when: "Pagi dan malam", steps: [["kh_syukur", 1], ["kh_wei_de", 3], ["kh_huangyi", 1]], free: true }],
  umum: [{ key: "um_mulai", title: "Mulai hari dengan tenang", sub: "Napas 5x, syukur 3x, lalu niat", src: E, when: "Pagi hari", steps: [["um_napas", 5], ["um_syukur", 3], ["um_mimpi", 1]], free: true }],
};

export const LAIN_CLOSINGS: Record<Exclude<Faith, "islam">, Closing[]> = {
  kristen: [
    { arti: "Serahkanlah segala kekuatiranmu kepada-Nya, sebab Ia yang memelihara kamu.", src: "1 Petrus 5:7" },
    { arti: "Bersukacitalah dalam pengharapan, sabarlah dalam kesesakan, dan bertekunlah dalam doa.", src: "Roma 12:12" },
    { arti: "Mintalah, maka akan diberikan kepadamu; carilah, maka kamu akan mendapat.", src: "Matius 7:7" },
    { arti: "Tetaplah berdoa.", src: "1 Tesalonika 5:17" },
  ],
  katolik: [
    { arti: "Mintalah, maka akan diberikan kepadamu; carilah, maka kamu akan mendapat.", src: "Matius 7:7" },
    { arti: "Bersukacitalah dalam pengharapan, sabarlah dalam kesesakan, dan bertekunlah dalam doa.", src: "Roma 12:12" },
    { arti: "Serahkanlah segala kekuatiranmu kepada-Nya, sebab Ia yang memelihara kamu.", src: "1 Petrus 5:7" },
    { arti: "Tetaplah berdoa.", src: "1 Tesalonika 5:17" },
  ],
  hindu: [
    { arti: "Lakukan kewajibanmu dengan sepenuh hati, tanpa terikat pada hasilnya.", src: "Makna Bhagavad Gita II.47" },
    { arti: "Hendaklah seseorang mengangkat dirinya dengan dirinya sendiri, dan tidak menjatuhkan dirinya.", src: "Makna Bhagavad Gita VI.5" },
    { arti: "Damai di hati, damai di dunia, damai selalu.", src: "Om Santih, Santih, Santih, Om" },
  ],
  buddha: [
    { arti: "Kebencian tidak akan berakhir dengan kebencian, tetapi dengan cinta kasih.", src: "Makna Dhammapada 5" },
    { arti: "Setetes demi setetes, tempayan pun penuh. Begitu pula kebajikan.", src: "Makna Dhammapada 122" },
    { arti: "Diri sendirilah pelindung bagi diri sendiri.", src: "Makna Dhammapada 160" },
  ],
  konghucu: [
    { arti: "Belajar dan selalu melatihnya, bukankah itu menyenangkan?", src: "Makna Lunyu I:1" },
    { arti: "Apa yang tidak ingin dilakukan orang kepadamu, jangan lakukan kepada orang lain.", src: "Makna Lunyu XV:24" },
    { arti: "Hanya kebajikan yang berkenan kepada Tian.", src: "Wei De Dong Tian" },
  ],
  umum: [
    { arti: "Setiap kalimat baik yang kamu ucapkan hari ini menanam benih untuk mimpimu.", src: "Teman Tumbuh" },
    { arti: "Yang kecil dan rutin selalu lebih kuat daripada yang besar tapi sekali.", src: "Teman Tumbuh" },
    { arti: "Kamu sudah memberi waktu untuk dirimu sendiri. Itu berharga.", src: "Teman Tumbuh" },
    { arti: "Tenang dulu, baru melangkah. Hari ini kamu sudah melakukan keduanya.", src: "Teman Tumbuh" },
  ],
};
