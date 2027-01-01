import { LegalPage } from "@/components/legal";
import { getSettings } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Syarat Program Affiliate" };

export default async function AffiliateTerms() {
  const s = await getSettings();
  const rate = Number(s.affiliate_rate) || 20;
  const disc = Number(s.coupon_discount) || 10;
  const hold = Number(s.affiliate_hold_days) || 7;
  const lock = Number(s.affiliate_lock_days) || 60;
  const r2 = Number(s.affiliate_rate_l2 ?? 5);
  const r3 = Number(s.affiliate_rate_l3 ?? 2);
  const yearly = Number(s.plus_price_yearly) || 1380000;
  const paid = yearly - Math.floor((yearly * Math.min(90, Math.max(0, Number(s.coupon_discount) || 0))) / 100);
  return (
    <LegalPage
      title="Syarat Program Affiliate"
      updated="25 Desember 2026"
      intro={`Singkatnya: bagikan link atau kode kupon Anda, teman hemat hingga ${disc}%, dan Anda dapat komisi ${rate}% dari setiap pembelian mereka${r2 > 0 ? `, plus Bonus Bertumbuh saat teman Anda ikut berbagi` : ""}. Berikut aturan lengkapnya dalam bahasa sederhana.`}
      sections={[
        {
          h: "Siapa yang bisa ikut",
          p: [["Member EClub Plus atau EClub Pro AI yang masih aktif.", "Kode affiliate dan link Anda muncul otomatis di menu Affiliate. Tidak perlu mendaftar terpisah.", "Selama langganan Plus/Pro AI Anda tidak aktif, komisi dari transaksi teman pada masa itu hangus (menjadi milik EClub). Komisi yang sudah tercatat tetap milik Anda.", "Pencairan hanya bisa diajukan saat Anda sedang aktif Plus atau Pro AI."]],
        },
        {
          h: "Cara teman tercatat sebagai ajakan Anda",
          p: [
            [
              "Lewat link: teman membuka link Anda (beranda, kelas, event, cerita, atau artikel mana pun) lalu mendaftar. Link yang pertama kali ia buka yang dipegang selama 60 hari, link orang lain sesudahnya tidak menimpa.",
              `Masa kunci ${lock} hari: sejak teman mendaftar lewat link Anda, ia terkunci sebagai ajakan Anda selama ${lock} hari. Kapan pun ia membeli dalam masa ini, komisinya milik Anda, walau ia memakai kode umum atau kode platform (misalnya NEWECLUB).`,
              "Kalau dalam masa kunci teman memakai kupon pribadi member lain, ajakannya beralih ke pemilik kupon itu.",
              `Lewat ${lock} hari tanpa membeli, kunci lepas. Pembelian berikutnya menjadi milik pemilik kode kupon atau link yang dipakai saat membayar. Tanpa kode atau link member, tidak ada komisi.`,
              `Lewat kode kupon: orang yang belum terikat ke member lain (termasuk yang sudah lama punya akun) memasukkan kode Anda di halaman pembayaran, hemat hingga ${disc}%, dan Anda dapat komisinya.`,
              "Admin EClub dapat memasang atau memindahkan pengajak bila ada kekeliruan, misalnya teman lupa memakai link Anda saat mendaftar. Perubahan berlaku untuk transaksi berikutnya.",
              "Memakai link atau kode sendiri tidak dihitung.",
            ],
          ],
        },
        {
          h: "Besar komisi",
          p: [
            [
              `${rate}% dari harga yang dibayar teman (setelah diskon kupon, tanpa 3 angka kode unik).`,
              "Berlaku untuk semua produk: EClub Plus, EClub Pro AI, kelas berbayar, Laporan People Style, mentoring, dan event berbayar.",
              "Komisi selamanya: sekali teman membayar lewat Anda, setiap transaksinya berikutnya (perpanjangan, upgrade, kelas, dan lainnya) tetap jadi komisi Anda, walau ia memakai kupon member lain.",
              "Jika saat teman bertransaksi Anda sedang tidak aktif Plus/Pro AI, komisi transaksi itu hangus dan tidak dialihkan ke orang lain. Begitu Anda aktif lagi, komisi berikutnya kembali tercatat.",
              `Contoh: teman membeli Plus tahunan Rp${yearly.toLocaleString("id-ID")} dengan kode Anda. Ia membayar Rp${paid.toLocaleString("id-ID")}, Anda mendapat Rp${Math.floor((paid * rate) / 100).toLocaleString("id-ID")}.`,
            ],
          ],
        },
        ...(r2 > 0
          ? [
              {
                h: "Bonus Bertumbuh",
                p: [
                  [
                    `Teman yang Anda ajak juga bisa membagikan linknya. Bila teman dari teman Anda membeli, Anda mendapat Bonus Bertumbuh ${r2}%${r3 > 0 ? `, dan ${r3}% untuk satu tingkat berikutnya` : ""}.`,
                    "Contoh: Rina mengajak Joko, Joko mengajak Dini, Dini mengajak Ari. Saat Ari membeli: Dini mendapat komisi tingkat 1, Joko bonus tingkat 2, Rina bonus tingkat 3.",
                    `Berhenti di tingkat ${r3 > 0 ? 3 : 2}. Tidak ada tingkat berikutnya.`,
                    "Bonus hanya dari pembelian nyata. Tidak ada bayaran karena mengajak orang mendaftar, dan tidak ada biaya pendaftaran program.",
                    "Penerima wajib sedang aktif Plus atau Pro AI saat pembelian terjadi. Bila tidak, bagian itu tidak dibayarkan.",
                    "Kredit AI tambahan tidak menghasilkan komisi maupun bonus.",
                  ],
                ],
              },
            ]
          : []),
        {
          h: "Papan peringkat",
          p: [
            [
              "Yang dihitung hanya orang yang Anda ajak langsung dan sudah membayar. Satu orang dihitung satu kali.",
              "Pendaftar yang belum membeli, Bonus Bertumbuh, dan perpanjangan tidak menambah angka. Pembelian yang dibatalkan tidak dihitung.",
              "Yang tampil adalah member yang sedang aktif Plus atau Pro AI. Nama Anda disamarkan kecuali Anda mengizinkannya, dan jumlah komisi tidak pernah ditampilkan.",
            ],
          ],
        },
        {
          h: "Pencairan",
          p: [
            [
              `Komisi tercatat saat pembayaran teman lunas, dan bisa dicairkan ${hold} hari kemudian (masa tunggu jika ada pembatalan).`,
              "Pencairan diajukan dari menu Affiliate dalam kelipatan Rp100.000.",
              "Admin mentransfer secara manual ke rekening yang Anda tulis saat mengajukan pencairan, lalu Anda dikabari lewat WhatsApp.",
              "Jika pembelian teman dibatalkan atau dikembalikan, komisinya ikut dibatalkan.",
            ],
          ],
        },
        {
          h: "Cara promosi yang diperbolehkan",
          p: [
            ["Berbagi ke teman, keluarga, grup, status WhatsApp, dan media sosial Anda sendiri.", "Menceritakan pengalaman nyata Anda memakai EClub.", "Membuat konten edukasi (video, tulisan) yang menyertakan link Anda."],
          ],
        },
        {
          h: "Yang tidak diperbolehkan",
          p: [
            [
              "Spam: mengirim pesan massal ke orang yang tidak dikenal atau tidak meminta.",
              "Menjanjikan hasil yang tidak pasti, misalnya \"pasti kaya\" atau \"pasti untung\".",
              "Mengaku sebagai pihak resmi EClub, atau memakai nama dan logo EClub untuk iklan berbayar tanpa izin.",
              "Membuat akun palsu atau membeli lewat kode sendiri untuk mendapat komisi.",
            ],
            "Pelanggaran dapat membuat komisi dibatalkan dan akses program affiliate dihentikan.",
          ],
        },
        {
          h: "Lain-lain",
          p: [
            [
              "Pajak atas penghasilan komisi menjadi tanggung jawab penerima.",
              "EClub dapat mengubah besar komisi atau aturan program. Perubahan diumumkan di halaman ini dan tidak berlaku mundur untuk komisi yang sudah tercatat.",
              "Ada pertanyaan? Hubungi admin EClub lewat WhatsApp di bawah.",
            ],
          ],
        },
      ]}
    />
  );
}
