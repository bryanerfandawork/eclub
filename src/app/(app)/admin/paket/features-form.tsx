"use client";

import { useActionState } from "@/lib/action-state";
import { saveFeatures } from "@/app/actions/admin";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { PlanFeature } from "@/lib/plans";
import { AI_CREDIT_COST, CREDIT_PACKS, DEFAULT_MONTHLY_CREDITS } from "@/lib/ai-actions";
import { useState } from "react";

function PromoFields({ settings }: { settings: Record<string, unknown> }) {
  const [mode, setMode] = useState(String(settings.promo_mode ?? "none"));
  return (
    <section className="card p-5 lg:p-6">
      <h2 className="font-bold text-heading">Promo harga Plus</h2>
      <p className="mt-1 text-sm text-muted">Tampil di halaman Paket, Beli Plus, halaman depan, dan halaman pembayaran. Angka kuota dihitung otomatis dari pembelian Plus yang sudah lunas, jadi selalu jujur. Saat kuota habis atau tanggal lewat, pita promo hilang sendiri dan kembali ke kalimat harga spesial.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label">Jenis batas</label>
          <select name="promo_mode" value={mode} onChange={(e) => setMode(e.target.value)} className="input">
            <option value="none">Tanpa batas (kalimat harga spesial)</option>
            <option value="date">Sampai tanggal (hitung mundur)</option>
            <option value="quota">Untuk X pembeli pertama</option>
          </select>
        </div>
        {mode !== "none" && (
          <div>
            <label className="label">Nama promo</label>
            <input name="promo_label" maxLength={40} defaultValue={String(settings.promo_label ?? "")} placeholder="Promo Pembukaan" className="input" />
          </div>
        )}
        {mode === "date" && (
          <div>
            <label className="label">Berakhir pada (23.59 WIB)</label>
            <input type="date" name="promo_end" defaultValue={String(settings.promo_end ?? "")} className="input" />
          </div>
        )}
        {mode === "quota" && (
          <>
            <div>
              <label className="label">Jumlah kuota (orang)</label>
              <input name="promo_quota" inputMode="numeric" defaultValue={String(settings.promo_quota ?? "")} placeholder="100" className="input" />
            </div>
            <div>
              <label className="label">Dihitung sejak</label>
              <input type="date" name="promo_start" defaultValue={String(settings.promo_start ?? "")} className="input" />
              <p className="mt-1 text-xs text-muted">Kosongkan = mulai hari ini.</p>
            </div>
          </>
        )}
      </div>
      <div className="mt-4">
        <label className="label">Kalimat pengingat harga <span className="font-normal text-muted">(opsional)</span></label>
        <input name="promo_note" maxLength={200} defaultValue={String(settings.promo_note ?? "")} placeholder="Harga spesial saat ini. Harga dapat menyesuaikan sewaktu-waktu seiring bertambahnya fitur dan materi, jadi amankan selagi masih berlaku." className="input" />
        <p className="mt-1 text-xs text-muted">Kosongkan untuk memakai kalimat bawaan di atas. Selalu tampil saat tidak ada promo berbatas.</p>
      </div>
    </section>
  );
}

export function FeaturesForm({ features, settings, canEdit }: { features: PlanFeature[]; settings: Record<string, unknown>; canEdit: boolean }) {
  const [state, action] = useActionState(saveFeatures, undefined);
  const v = (n: number | null) => (n == null ? "" : String(n));
  return (
    <form action={action} className="space-y-5">
      <fieldset disabled={!canEdit} className="space-y-5">
        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Harga EClub Plus & Pro AI</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Bulanan (Rp)</label>
              <input name="plus_price_monthly" inputMode="numeric" defaultValue={String(settings.plus_price_monthly ?? "")} className="input" />
            </div>
            <div>
              <label className="label">Tahunan (Rp)</label>
              <input name="plus_price_yearly" inputMode="numeric" defaultValue={String(settings.plus_price_yearly ?? "")} className="input" />
            </div>
            <div>
              <label className="label">Pro AI bulanan (Rp)</label>
              <input name="pro_price_monthly" inputMode="numeric" defaultValue={String(settings.pro_price_monthly ?? "298000")} className="input" />
            </div>
            <div>
              <label className="label">Pro AI tahunan (Rp)</label>
              <input name="pro_price_yearly" inputMode="numeric" defaultValue={String(settings.pro_price_yearly ?? "2780000")} className="input" />
              <p className="mt-1 text-[11px] text-muted">Harga coret. Kupon paket Plus juga berlaku untuk Pro AI.</p>
            </div>
            <div className="col-span-full rounded-xl border border-line p-3">
              <p className="text-sm font-bold text-heading">Kredit AI Pro</p>
              <p className="mt-0.5 text-[11px] text-muted">1 pesan / foto nota = 1 kredit, Coach & Rapor AI = {AI_CREDIT_COST.ai_coach} kredit, pesan Asisten WhatsApp = sesuai isian di bawah, pengingat & suara gratis. Kuota bulanan habis → member bisa beli kredit tambahan (tanpa kupon & komisi). Batas harian per fitur ada di tabel di bawah.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="label">Kredit per bulan</label>
                  <input name="ai_monthly_credits" inputMode="numeric" defaultValue={settings.ai_monthly_credits === null || settings.ai_monthly_credits === "" ? "" : String(settings.ai_monthly_credits ?? DEFAULT_MONTHLY_CREDITS)} placeholder="∞" className="input" />
                  <p className="mt-1 text-[11px] text-muted">Kosong = tanpa batas.</p>
                  <label className="label mt-3">Kredit per pesan WA</label>
                  <input name="wa_credit_cost" inputMode="numeric" defaultValue={String(settings.wa_credit_cost ?? AI_CREDIT_COST.wa_assistant)} className="input" />
                  <p className="mt-1 text-[11px] text-muted">Asisten WhatsApp. 0 = gratis. Menu & stop/mulai pagi tidak dipotong.</p>
                  <label className="label mt-3">Kredit action plan rapat</label>
                  <input name="ai_rapat_credits" inputMode="numeric" defaultValue={String(settings.ai_rapat_credits ?? AI_CREDIT_COST.ai_rapat)} className="input" />
                  <p className="mt-1 text-[11px] text-muted">Sekali &quot;Buatkan action plan&quot; dari catatan rapat. 0 = gratis.</p>
                </div>
                {CREDIT_PACKS.map((p) => (
                  <div key={p.key} className="space-y-1">
                    <label className="label">Paket {p.name}</label>
                    <input name={`ai_credit_${p.key}_qty`} inputMode="numeric" defaultValue={String(settings[`ai_credit_${p.key}_qty`] ?? p.qty)} className="input py-1.5" aria-label="Jumlah kredit" placeholder="Jumlah kredit" />
                    <input name={`ai_credit_${p.key}_list`} inputMode="numeric" defaultValue={String(settings[`ai_credit_${p.key}_list`] ?? p.list)} className="input py-1.5" aria-label="Harga coret" placeholder="Harga coret" />
                    <input name={`ai_credit_${p.key}_price`} inputMode="numeric" defaultValue={String(settings[`ai_credit_${p.key}_price`] ?? p.price)} className="input py-1.5" aria-label="Harga jual" placeholder="Harga jual" />
                    <p className="text-[11px] text-muted">Kredit · harga coret · harga jual. Jumlah 0 = paket disembunyikan.</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Laporan DISC (Rp)</label>
              <input name="disc_report_price" inputMode="numeric" defaultValue={String(settings.disc_report_price ?? "49000")} className="input" />
            </div>
            <div>
              <label className="label">Kontak upgrade</label>
              <input name="upgrade_contact" defaultValue={String(settings.upgrade_contact ?? "")} className="input" placeholder="No. WhatsApp atau link" />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Cara konfirmasi bayar</label>
              <select name="payment_mode" defaultValue={String(settings.payment_mode ?? "manual")} className="input">
                <option value="manual">Manual (konfirmasi via WhatsApp)</option>
                <option value="mutasiku">Otomatis: QRIS Mutasiku (disarankan)</option>
                <option value="auto">Otomatis lama (Moota)</option>
              </select>
              <select name="pay_manual_fallback" defaultValue={settings.pay_manual_fallback === true || settings.pay_manual_fallback === "true" ? "true" : "false"} className="input mt-2" aria-label="Transfer manual saat QRIS otomatis">
                <option value="false">QRIS otomatis saja (transfer manual disembunyikan)</option>
                <option value="true">Tampilkan juga transfer manual di &quot;Cara pembayaran&quot;</option>
              </select>
              <p className="mt-1 text-[11px] text-muted">Pilihan kedua hanya berlaku saat mode QRIS Mutasiku. Tombol Hubungi admin selalu tampil.</p>
            </div>
            <div id="quran">
              <label className="label">Al-Qur&apos;an di Ikhtiar Langit</label>
              <select name="quran_enabled" defaultValue={settings.quran_enabled === false || settings.quran_enabled === "false" ? "false" : "true"} className="input" aria-label="Tampilkan atau sembunyikan Al-Qur'an">
                <option value="true">Tampilkan ke semua member</option>
                <option value="false">Sembunyikan (hanya admin yang melihat)</option>
              </select>
              <p className="mt-1 text-[11px] text-muted">Disembunyikan = hilang juga dari halaman depan, Paket, FAQ, dan panduan. Riwayat baca member tetap tersimpan.</p>
            </div>
            <div>
              <label className="label">Catatan versi (Apa yang baru)</label>
              <select name="release_notes_public" defaultValue={settings.release_notes_public === true || settings.release_notes_public === "true" ? "true" : "false"} className="input">
                <option value="false">Hanya admin yang melihat (disarankan)</option>
                <option value="true">Tampilkan juga ke semua member</option>
              </select>
              <p className="mt-1 text-[11px] text-muted">Mengatur kartu &quot;Apa yang baru&quot; di Profil, nomor versi di Pusat Informasi, dan halaman /pembaruan.</p>
            </div>
            <div>
              <label className="label">No. WhatsApp admin</label>
              <input name="admin_whatsapp" defaultValue={String(settings.admin_whatsapp ?? "")} className="input" placeholder="081234567890" />
            </div>
            <div>
              <label className="label">Isi lewat WhatsApp</label>
              <select name="wa_inbox" defaultValue={settings.wa_inbox === true || settings.wa_inbox === "true" ? "true" : "false"} className="input">
                <option value="false">Belum aktif</option>
                <option value="true">Aktif (webhook Fonnte sudah dipasang)</option>
              </select>
              <p className="mt-1 text-[11px] text-muted">Aktif = kartu &quot;Asisten WhatsApp&quot; tampil di Profil & Hari ini, memakai No. WhatsApp admin. Siapa yang dapat: baris &quot;Asisten WhatsApp&quot; di tabel fitur (0 = tidak dapat).</p>
            </div>
            <div>
              <label className="label">Ringkasan pagi lewat WA</label>
              <div className="flex gap-2">
                <select name="wa_morning" defaultValue={settings.wa_morning === false || settings.wa_morning === "false" ? "false" : "true"} className="input">
                  <option value="true">Kirim</option>
                  <option value="false">Jangan kirim</option>
                </select>
                <select name="wa_morning_hour" defaultValue={String(settings.wa_morning_hour ?? 6)} className="input w-28" aria-label="Jam mulai kirim">
                  {[4, 5, 6, 7, 8, 9, 10].map((h) => (
                    <option key={h} value={h}>{String(h).padStart(2, "0")}.00</option>
                  ))}
                </select>
              </div>
              <p className="mt-1 text-[11px] text-muted">Daftar kerja hari ini + yang terlewat, dikirim bertahap mulai jam ini (WIB) ke member yang dapat Asisten WhatsApp & mengizinkan notifikasi WA.</p>
            </div>
            <div className="sm:col-span-3">
              <label className="label">Link grup komunitas WhatsApp <span className="font-normal text-muted">(kosongkan untuk menyembunyikan)</span></label>
              <input name="community_wa_url" defaultValue={String(settings.community_wa_url ?? "")} className="input" placeholder="https://chat.whatsapp.com/…" />
              <p className="mt-1 text-[11px] text-muted">Tampil di Hari ini (saat member kembali), Taman Tumbuh, Profil, dan Komunitas.</p>
            </div>
            <div className="sm:col-span-3">
              <label className="label">Google Client ID <span className="font-normal text-muted">(upload & backup bukti ke Google Drive; kosong = tempel link manual)</span></label>
              <input name="google_drive_client_id" defaultValue={String(settings.google_drive_client_id ?? "")} className="input" placeholder="123456789-abc….apps.googleusercontent.com" />
              <p className="mt-1 text-[11px] text-muted">Dari Google Cloud › Credentials › OAuth client (Web application). Isi &quot;Authorized JavaScript origins&quot; dengan https://www.eclub.co.id dan nyalakan Google Drive API. Siapa yang boleh: baris &quot;Upload bukti ke Google Drive&quot; di tabel fitur (0 = khusus Plus).</p>
            </div>
            <div className="sm:col-span-3">
              <label className="label">Google API key <span className="font-normal text-muted">(untuk backup bukti ke Drive member)</span></label>
              <input name="google_api_key" defaultValue={String(settings.google_api_key ?? "")} className="input" placeholder="AIza…" />
              <p className="mt-1 text-[11px] text-muted">Google Cloud › Credentials › API key. Batasi: API = Google Drive API, Website = https://www.eclub.co.id/*. Tanpa ini, backup hanya bisa untuk file kecil (≤ 4 MB).</p>
            </div>
            <div>
              <label className="label">Link gambar QRIS <span className="font-normal text-muted">(opsional)</span></label>
              <input name="qris_image_url" defaultValue={String(settings.qris_image_url ?? "")} className="input" placeholder="https://… atau /payments/qris.png" />
            </div>
          </div>
          <div className="mt-4">
            <label className="label">Rekening tujuan transfer</label>
            <textarea name="bank_accounts" rows={3} defaultValue={String(settings.bank_accounts ?? "")} className="input resize-y" placeholder={"BCA 1234567890 a.n. PT EClub Indonesia\nMandiri 0987654321 a.n. PT EClub Indonesia"} />
            <p className="mt-1 text-xs text-muted">Satu rekening per baris dengan format: <b>Nama bank, nomor rekening, a.n. pemilik</b>. Halaman pembayaran otomatis menampilkannya per bank dengan logo dan tombol salin.</p>
          </div>
        </section>

        <PromoFields settings={settings} />

        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Trial Plus</h2>
          <p className="mt-1 text-sm text-muted">Member gratis yang sudah menyelesaikan 3 langkah awal, cukup lama, dan cukup aktif mendapat tawaran mencoba Plus gratis, sekali per akun. Tawaran muncul di Hari ini dan halaman Paket. Yang pernah membeli Plus tidak mendapat trial. Setelah habis, akun otomatis kembali ke gratis dan datanya tetap aman.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <div>
              <label className="label">Status</label>
              <select name="trial_enabled" defaultValue={settings.trial_enabled === false || settings.trial_enabled === "false" ? "false" : "true"} className="input">
                <option value="true">Aktif</option>
                <option value="false">Mati</option>
              </select>
            </div>
            <div>
              <label className="label">Lama trial (hari)</label>
              <input name="trial_days" inputMode="numeric" defaultValue={String(settings.trial_days ?? "7")} className="input" />
            </div>
            <div>
              <label className="label">Umur akun minimal (hari)</label>
              <input name="trial_min_age" inputMode="numeric" defaultValue={String(settings.trial_min_age ?? "7")} className="input" />
            </div>
            <div>
              <label className="label">Hari aktif minimal</label>
              <input name="trial_min_active" inputMode="numeric" defaultValue={String(settings.trial_min_active ?? "7")} className="input" />
              <p className="mt-1 text-[11px] text-muted">Hari berbeda member membuka EClub dan mengisi sesuatu.</p>
            </div>
          </div>
        </section>

        <section id="simpan-data" className="card scroll-mt-24 p-5 lg:p-6">
          <h2 className="font-bold text-heading">Backup & simpan data</h2>
          <p className="mt-1 text-xs text-muted">
            Supaya server tetap ringan dan biaya stabil. Member Plus/Pro AI tidak pernah terkena. Akun tetap ada, hanya catatan lama yang dihapus (saldo kantong tetap benar). Pengingat dikirim sesuai hari di bawah. Penghapusan baru berjalan setelah status diubah ke <b>Aktif</b>.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Hapus catatan lama (akun tanpa langganan)</label>
              <select name="retention_enabled" defaultValue={settings.retention_enabled === true || settings.retention_enabled === "true" ? "true" : "false"} className="input">
                <option value="false">Mati (belum menghapus)</option>
                <option value="true">Aktif</option>
              </select>
            </div>
            <div>
              <label className="label">Simpan catatan (bulan)</label>
              <input name="retention_months" inputMode="numeric" defaultValue={String(settings.retention_months ?? "6").replace(/"/g, "")} className="input" />
            </div>
            <div>
              <label className="label">Masa tenggang (hari)</label>
              <input name="retention_grace_days" inputMode="numeric" defaultValue={String(settings.retention_grace_days ?? "30").replace(/"/g, "")} className="input" />
            </div>
            <div>
              <label className="label">Hapus akun yang tidak dibuka</label>
              <select name="account_delete_enabled" defaultValue={settings.account_delete_enabled === true || settings.account_delete_enabled === "true" ? "true" : "false"} className="input">
                <option value="false">Mati (belum menghapus)</option>
                <option value="true">Aktif</option>
              </select>
            </div>
            <div>
              <label className="label">Tidak dibuka selama (bulan)</label>
              <input name="account_inactive_months" inputMode="numeric" defaultValue={String(settings.account_inactive_months ?? "12").replace(/"/g, "")} className="input" />
            </div>
            <div>
              <label className="label">Pengingat (hari sebelum)</label>
              <input name="notify_days" defaultValue={String(settings.notify_days ?? "30,7,1").replace(/"/g, "")} className="input" />
              <p className="mt-1 text-[11px] text-muted">Dipakai sebelum catatan lama atau akun dihapus. Contoh: 30,7,1</p>
            </div>
            {(["notify_email", "notify_wa", "notify_push"] as const).map((k) => (
              <div key={k}>
                <label className="label">{k === "notify_email" ? "Pengingat lewat email" : k === "notify_wa" ? "Pengingat lewat WhatsApp" : "Pengingat lewat notifikasi HP"}</label>
                <select name={k} defaultValue={settings[k] === false || settings[k] === "false" ? "false" : "true"} className="input">
                  <option value="true">Aktif</option>
                  <option value="false">Mati</option>
                </select>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-muted">Backup otomatis berjalan pukul 01.00-05.40 WIB. Member perlu Google Client ID & GOOGLE_CLIENT_SECRET (sama dengan Drive EClub) dan alamat kembali /api/backup/google/callback di Google Cloud.</p>
        </section>

        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Affiliate & kode kupon</h2>
          <p className="mt-1 text-xs text-muted">Berlaku untuk transaksi berikutnya. Komisi yang sudah tercatat tidak berubah. Pembeli yang datang dari link affiliate tetap tercatat ke affiliate tersebut walau memakai kode umum.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label">Komisi tingkat 1 · teman langsung (%)</label>
              <input name="affiliate_rate" inputMode="numeric" defaultValue={String(settings.affiliate_rate ?? "20")} className="input" />
            </div>
            <div>
              <label className="label">Bonus Bertumbuh tingkat 2 (%)</label>
              <input name="affiliate_rate_l2" inputMode="numeric" defaultValue={String(settings.affiliate_rate_l2 ?? "5")} className="input" />
              <p className="mt-1 text-[11px] text-muted">Teman dari teman membeli. 0 = mati.</p>
            </div>
            <div>
              <label className="label">Bonus Bertumbuh tingkat 3 (%)</label>
              <input name="affiliate_rate_l3" inputMode="numeric" defaultValue={String(settings.affiliate_rate_l3 ?? "2")} className="input" />
              <p className="mt-1 text-[11px] text-muted">Berhenti di tingkat 3. Total disarankan maks. 30%. Hanya dari pembelian nyata, penerima wajib aktif Plus/Pro AI.</p>
            </div>
            <div>
              <label className="label">Potongan kupon paket Plus (%)</label>
              <input name="coupon_discount" inputMode="numeric" defaultValue={String(settings.coupon_discount ?? "50")} className="input" />
            </div>
            <div>
              <label className="label">Potongan kupon produk lain (%)</label>
              <input name="coupon_discount_other" inputMode="numeric" defaultValue={String(settings.coupon_discount_other ?? "10")} className="input" />
              <p className="mt-1 text-[11px] text-muted">Laporan People Style & course.</p>
            </div>
            <div>
              <label className="label">Kode kupon umum</label>
              <input name="general_coupon_code" defaultValue={String(settings.general_coupon_code ?? "NEWECLUB")} className="input uppercase" />
              <p className="mt-1 text-[11px] text-muted">Disarankan ke pembeli yang belum punya kupon. Kosongkan untuk mematikan.</p>
            </div>
            <div>
              <label className="label">Masa tunggu komisi (hari)</label>
              <input name="affiliate_hold_days" inputMode="numeric" defaultValue={String(settings.affiliate_hold_days ?? "7")} className="input" />
            </div>
            <div>
              <label className="label">Masa kunci pengajak (hari)</label>
              <input name="affiliate_lock_days" inputMode="numeric" defaultValue={String(settings.affiliate_lock_days ?? "60")} className="input" />
              <p className="mt-1 text-[11px] text-muted">Orang baru yang daftar lewat link member terkunci ke member itu selama sekian hari. Link/kupon lain tidak bisa merebut. Lewat batas tanpa membeli: kupon/link berikutnya yang menang, tanpa kupon masuk ke EClub.</p>
            </div>
          </div>
        </section>

        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Aktivitas (ruang kerja)</h2>
          <p className="mt-1 text-sm text-muted">Member Plus bisa membuat semua jenis aktivitas. Akun gratis hanya bisa membuat Project, sebanyak angka kolom Gratis pada fitur &quot;Aktivitas&quot; di tabel fitur (0 = terkunci). Batas anggota (selain pemilik) per aktivitas. Anggota boleh akun gratis.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Maks. anggota · project gratis</label>
              <input name="team_max_free" inputMode="numeric" defaultValue={String(settings.team_max_free ?? "1")} className="input" />
            </div>
            <div>
              <label className="label">Maks. anggota · Plus bulanan</label>
              <input name="team_max_monthly" inputMode="numeric" defaultValue={String(settings.team_max_monthly ?? "5")} className="input" />
            </div>
            <div>
              <label className="label">Maks. anggota · Plus tahunan</label>
              <input name="team_max_yearly" inputMode="numeric" defaultValue={String(settings.team_max_yearly ?? "15")} className="input" />
            </div>
          </div>
        </section>

        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Notifikasi WhatsApp</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Pengingat perpanjangan (H-berapa)</label>
              <input name="renewal_days" defaultValue={String(settings.renewal_days ?? "7,3,1")} className="input" placeholder="7,3,1" />
              <p className="mt-1 text-xs text-muted">Untuk WhatsApp, email, lonceng, dan notifikasi HP. Pisahkan dengan koma. Ditambah 1 pesan sehari setelah berakhir.</p>
            </div>
            <div>
              <label className="label">Maks. pesan per pagi</label>
              <input name="wa_daily_max" inputMode="numeric" defaultValue={String(settings.wa_daily_max ?? "40")} className="input" />
              <p className="mt-1 text-xs text-muted">Maksimal 70. Sesuaikan dengan kuota paket Fonnte.</p>
            </div>
            <div>
              <label className="label">Penyemangat pagi</label>
              <p className="rounded-xl bg-paper px-3 py-2.5 text-sm text-muted">Sekarang dikirim lewat notifikasi HP. Atur di tab <a href="/admin/notifikasi" className="font-semibold text-brand">Notifikasi</a>.</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Diskon ulang tahun (%) di atas diskon kupon</label>
              <input name="birthday_discount" inputMode="numeric" defaultValue={String(settings.birthday_discount ?? 40)} className="input" />
              <p className="mt-1 text-[11px] text-muted">Khusus Plus / Pro AI tahunan, kode pribadi ULTAH-xxxxxx. 0 = tanpa diskon (ucapan tetap dikirim).</p>
            </div>
            <div>
              <label className="label">Kode berlaku (hari sejak ulang tahun)</label>
              <input name="birthday_days" inputMode="numeric" defaultValue={String(settings.birthday_days ?? 3)} className="input" />
            </div>
          </div>
          <div className="mt-4">
            <label className="label">Promo ulang tahun (ditambahkan di ucapan WA)</label>
            <textarea name="birthday_promo" rows={2} defaultValue={String(settings.birthday_promo ?? "")} className="input resize-y" placeholder="Misal: Diskon 20% EClub Plus tahunan khusus minggu ini. Balas pesan ini untuk klaim." />
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="p-5 lg:p-6">
            <h2 className="font-bold text-heading">Batas fitur per paket</h2>
            <p className="mt-1 text-xs text-muted">Kosongkan = tanpa batas. Isi 0 = terkunci. Fitur bertanda &quot;Segera&quot; belum aktif di aplikasi. Kolom Pro AI berlaku untuk member Pro AI (semua fitur Plus + AI). Batas AI dihitung per hari (Rapor AI per minggu).</p>
          </div>
          <div className="divide-y divide-line border-t border-line">
            {features.map((f) => (
              <div key={f.key} className="grid gap-3 p-5 sm:grid-cols-[1fr_100px_100px_100px] sm:items-center">
                <input type="hidden" name="key" value={f.key} />
                <div className="space-y-1.5">
                  <input name={`label_${f.key}`} defaultValue={f.label} className="input py-1.5 font-semibold" />
                  <input name={`desc_${f.key}`} defaultValue={f.description ?? ""} className="input py-1.5 text-xs text-muted" />
                  {!f.enforced && <span className="inline-block rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold text-muted">Segera</span>}
                </div>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-muted">Gratis</span>
                  <input name={`free_${f.key}`} defaultValue={v(f.free_limit)} placeholder="∞" inputMode="numeric" className="input py-1.5 text-center" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-brand">Plus</span>
                  <input name={`plus_${f.key}`} defaultValue={v(f.plus_limit)} placeholder="∞" inputMode="numeric" className="input py-1.5 text-center" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-brand-deep">Pro AI</span>
                  <input name={`pro_${f.key}`} defaultValue={v(f.pro_limit === undefined ? f.plus_limit : f.pro_limit)} placeholder="∞" inputMode="numeric" className="input py-1.5 text-center" />
                </label>
              </div>
            ))}
          </div>
        </section>
      </fieldset>
      <FormMessage state={state} />
      {canEdit ? <SubmitButton>Simpan pengaturan</SubmitButton> : <p className="text-sm text-muted">Hanya Super Admin yang bisa mengubah paket.</p>}
    </form>
  );
}
