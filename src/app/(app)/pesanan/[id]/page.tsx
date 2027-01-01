import { PromoBadge } from "@/components/promo-badge";
import Link from "next/link";
import { WaGroupSlot } from "@/components/wa-group-slot";
import { SEBUTAN_MEMBER } from "@/lib/sebutan";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, Download, Landmark, MessageCircle, QrCode, XCircle } from "lucide-react";
import { cookies } from "next/headers";
import { applyCoupon, saveOrderWa } from "@/app/actions/orders";
import { parseBankAccounts } from "@/lib/banks";
import { couponInfo, getSettings } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { mutasikuReady } from "@/lib/payments/mutasiku";
import { createMutasikuQr, qrValid, syncMutasikuOrder, type PayOrder } from "@/lib/payments/mutasiku-order";
import { newMutasikuQr } from "@/app/actions/orders";
import { AfterPay } from "@/components/buy-tier";
import { getSub, getSubPreview, type SubProduct } from "@/lib/sub-server";
import { subUntilText } from "@/lib/sub";
import { WaVerify } from "@/components/wa-verify";
import { myUnverifiedWa } from "@/lib/wa-verify";
import { AutoRefresh, CopyButton, CouponForm, NewQrButton, OpenDetailsButton, SaveWaForm } from "./client";

export const metadata = { title: "Pesanan" };

type Order = {
  id: string;
  title: string;
  product: string;
  base_amount: number;
  unique_code: number;
  amount: number;
  status: "pending" | "paid" | "expired" | "cancelled";
  expires_at: string;
  paid_at: string | null;
  course_id: string | null;
  coupon_code?: string | null;
  discount?: number;
  pay_ref?: string | null;
  pay_url?: string | null;
  pay_qr?: string | null;
  pay_amount?: number | null;
  pay_total?: number | null;
  pay_expires_at?: string | null;
};

const idr = (n: number) => n.toLocaleString("id-ID");

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let o: Order | null = null;
  if (isDemoMode) {
    o = { id, title: "EClub Plus · 1 bulan", product: "plus_monthly", base_amount: 49000, unique_code: 123, amount: 49123, status: "pending", expires_at: new Date(Date.now() + 86_400_000).toISOString(), paid_at: null, course_id: null };
  } else {
    const supabase = await createClient();
    const { data } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
    o = data as Order | null;
  }
  if (!o) notFound();
  const settings = await getSettings();
  const banks = String(settings.bank_accounts ?? "").trim() || (isDemoMode ? "BCA 1234567890 a.n. PT EClub Indonesia\nMandiri 1230009876543 a.n. PT EClub Indonesia" : "");
  const mode = String(settings.payment_mode ?? "manual");
  // Mutasiku: QRIS otomatis. Bila kunci belum diisi di Vercel, kembali ke cara manual.
  const gw = mode === "mutasiku" && mutasikuReady() && !isDemoMode;
  const manual = mode === "manual" || (mode === "mutasiku" && !gw);
  let gwError = "";
  if (gw && o.status === "pending") {
    // 1) Sudah dibayar? Tanya Mutasiku langsung (cadangan bila webhook terlambat).
    if (o.pay_ref && (await syncMutasikuOrder(o as PayOrder))) {
      const supabase = await createClient();
      const { data } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
      if (data) o = data as Order;
    }
    // 2) Belum ada QR, atau nominal berubah karena kupon: buat QR baru.
    if (o.status === "pending" && new Date(o.expires_at) > new Date() && (!o.pay_ref || o.pay_amount !== o.base_amount)) {
      const r = await createMutasikuQr(o as PayOrder);
      if (r.ok) o = { ...o, ...r.order } as Order;
      else gwError = r.error;
    }
  }
  const qrOk = gw && !!o.pay_ref && qrValid(o as PayOrder);
  const parsed = parseBankAccounts(banks);
  const accounts = parsed.accounts;
  // Baris terpisah "a.n. Nama" berlaku untuk semua rekening: tampilkan besar di tengah, bukan sebagai catatan kecil.
  const anLine = parsed.rest.find((l) => /^(a\.?\s?n\.?|atas nama)\s*:?\s+\S/i.test(l));
  const commonHolder = anLine ? anLine.replace(/^(a\.?\s?n\.?|atas nama)\s*:?\s+/i, "").trim() : "";
  const bankNotes = parsed.rest.filter((l) => l !== anLine);
  const qris = String(settings.qris_image_url ?? "");
  const qrisDownload = qris ? (qris.includes("/storage/v1/object/public/") ? `${qris}${qris.includes("?") ? "&" : "?"}download=QRIS-EClub.png` : qris) : "";
  const adminWa = String(settings.admin_whatsapp ?? "").replace(/[^\d]/g, "").replace(/^0/, "62");
  const code = o.id.slice(0, 8).toUpperCase();
  const helpText = encodeURIComponent(`Halo Admin EClub, saya butuh bantuan membayar.\n\nKode pesanan: ${code}\nProduk: ${o.title}`);
  const showManual = settings.pay_manual_fallback === true || settings.pay_manual_fallback === "true";
  const waText = encodeURIComponent(`Halo Admin EClub, saya sudah membayar.\n\nKode pesanan: ${code}\nProduk: ${o.title}\nNominal: Rp${o.amount.toLocaleString("id-ID")}\n\nBerikut bukti pembayarannya:`);
  let userWa: string | null = null;
  let checkWa: string | null = null;
  if (!isDemoMode) {
    const supabase = await createClient();
    const { data: prof } = await supabase.from("profiles").select("whatsapp").maybeSingle();
    userWa = (prof?.whatsapp as string | null) ?? null;
    if (userWa) checkWa = await myUnverifiedWa();
  }
  const refCookie = (await cookies()).get("eclub_ref")?.value;
  const coupon = couponInfo(settings);
  // Tanpa kode teman: sarankan kupon platform sesuai sumber kunjungan (cookie UTM, SQL 060).
  let platformCoupon: { code: string; pct: number | null } | null = null;
  if (!refCookie && !isDemoMode && o.product.startsWith("plus") && !o.coupon_code) {
    const jar = await cookies();
    const { PLATFORM_COUPON, UTM_FIRST, UTM_LAST, parseUtmCookie } = await import("@/lib/acquisition");
    const src = (parseUtmCookie(jar.get(UTM_LAST)?.value) ?? parseUtmCookie(jar.get(UTM_FIRST)?.value))?.utm_source;
    const code = src ? PLATFORM_COUPON[src] : undefined;
    if (code) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const { data: c } = (await createAdminClient()?.from("campaign_coupons").select("code, discount_pct").eq("code", code).eq("active", true).maybeSingle()) ?? { data: null };
      if (c) platformCoupon = { code: c.code as string, pct: (c.discount_pct as number | null) ?? null };
    }
  }
  const expired = o.status === "pending" && new Date(o.expires_at) < new Date();
  const status = expired ? "expired" : o.status;
  const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const fmt = (iso: string) => new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

  // Langganan: tanggal aktif yang pasti, sebelum maupun sesudah bayar.
  const isSub = o.product.startsWith("plus");
  const after = isSub && status === "pending" ? (await getSubPreview())[o.product as SubProduct] : undefined;
  const now = isSub && status === "paid" ? subUntilText(await getSub()) : "";

  const manualBlock = (
    <>
            {manual && (
              <ol className="grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-muted">
                {["Bayar", "Kirim bukti via WA", "Admin konfirmasi"].map((t, i) => (
                  <li key={t} className="rounded-xl bg-paper px-2 py-2.5">
                    <span className="mx-auto mb-1 grid h-6 w-6 place-items-center rounded-full bg-brand text-white">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
            )}
            {qris && !gw && (
              <div>
                <p className="flex items-center gap-2 text-sm font-bold text-heading">
                  <QrCode className="h-4 w-4 text-gold" /> Bayar dengan QRIS
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qris} alt="QRIS EClub" className="mx-auto mt-3 w-full max-w-[260px] rounded-xl border border-line bg-white p-2" />
                <div className="mt-3 flex justify-center">
                  <a href={qrisDownload} download="QRIS-EClub.png" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-semibold text-heading hover:bg-paper">
                    <Download className="h-3.5 w-3.5" /> Unduh QRIS
                  </a>
                </div>
                <p className="mt-2 text-center text-xs text-muted">Scan dengan aplikasi bank atau e-wallet apa pun, lalu masukkan nominal di atas. Bayar dari HP yang sama? Unduh QRIS, lalu pilih gambar ini di menu scan aplikasi Anda.</p>
              </div>
            )}
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-heading">
                <Landmark className="h-4 w-4 text-gold" /> {qris && !gw ? "Atau transfer ke rekening" : "Rekening tujuan"}
              </p>
              {accounts.length > 0 && (() => {
                const holders = [...new Set(accounts.map((a) => a.holder || commonHolder).filter(Boolean))];
                return holders.length === 1 ? (
                  <div className="mt-3 rounded-xl border border-gold/50 bg-gold-soft px-4 py-3 text-center">
                    <p className="text-xs font-medium text-muted">{accounts.length > 1 ? "Semua rekening di bawah atas nama" : "Rekening atas nama"}</p>
                    <p className="mt-0.5 text-2xl font-extrabold tracking-wide text-heading">{holders[0]}</p>
                    <p className="mt-0.5 text-[11px] text-muted">Pastikan nama ini yang muncul saat Anda transfer.</p>
                  </div>
                ) : null;
              })()}
              {accounts.length > 0 ? (
                <ul className="mt-3 space-y-2.5">
                  {accounts.map((a) => (
                    <li key={a.bank + a.number} className="rounded-xl border border-line bg-white p-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-14 shrink-0 place-items-center rounded-lg text-[13px] font-extrabold tracking-tight" style={{ background: a.brand.bg, color: a.brand.fg, boxShadow: a.brand.accent ? `inset 0 -4px 0 ${a.brand.accent}` : undefined }}>
                          {a.brand.label}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-heading">{a.bank}</p>
                          {a.holder && (
                            <p className="truncate text-sm text-ink">
                              a.n. <b className="text-heading">{a.holder}</b>
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-paper py-2 pr-2 pl-3">
                        <p className="font-mono text-base font-bold tracking-wide text-heading">{a.number.replace(/(\d{4})(?=\d)/g, "$1\u2009")}</p>
                        <CopyButton value={a.number} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 rounded-xl bg-paper p-4 text-sm leading-relaxed text-ink">{banks || "Rekening tujuan belum diatur. Silakan hubungi admin EClub."}</p>
              )}
              {accounts.length > 0 && bankNotes.length > 0 && <p className="mt-2 text-center text-sm leading-relaxed whitespace-pre-line text-ink">{bankNotes.join("\n")}</p>}
            </div>
            {(manual || gw) && adminWa.length > 8 && (
              <a href={`https://wa.me/${adminWa}?text=${waText}`} target="_blank" rel="noopener noreferrer" className="btn w-full bg-[#25D366] py-3 text-white hover:brightness-95">
                <MessageCircle className="h-4 w-4" /> Sudah bayar? Konfirmasi via WhatsApp
              </a>
            )}
    </>
  );

  return (
    <div className="mx-auto max-w-lg">
      <AutoRefresh active={status === "pending"} />
      {status === "paid" ? (
        <div className="card animate-rise p-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-success" />
          <h1 className="mt-4 text-2xl font-bold text-heading">Pembayaran diterima</h1>
          <p className="mt-2 text-muted">{o.title} sudah aktif. {o.product.startsWith("plus") ? `Selamat, Anda sekarang ${SEBUTAN_MEMBER}!` : "Terima kasih!"}</p>
          {now && <p className="mt-4 rounded-xl bg-success/10 px-4 py-3 text-sm font-semibold text-heading">{now}.</p>}
          {o.product.startsWith("plus") && <WaGroupSlot kind="member" className="mt-5" />}
          <Link href={o.product === "course" ? "/learn" : o.product === "mentoring" ? "/mentoring" : o.product === "event" ? "/event" : o.product === "bahan" ? "/bahan" : o.product.startsWith("plus_pro") || o.product.startsWith("ai_credit") ? "/asisten" : "/dashboard"} className="btn-primary mt-6">
            {o.product === "course" ? "Mulai belajar" : o.product === "mentoring" ? "Lihat jadwal mentoring" : o.product === "event" ? "Lihat event" : o.product === "bahan" ? "Unduh bahannya" : o.product.startsWith("plus_pro") || o.product.startsWith("ai_credit") ? "Buka Asisten Pro AI" : "Ke dashboard"}
          </Link>
          {o.product.startsWith("plus") && (
            <Link href="/affiliate" className="mt-5 block rounded-xl bg-gold-soft p-4 text-left text-sm text-heading hover:brightness-95">
              🎁 <b>Bonus untuk member Plus:</b> sekarang Anda punya link & kode kupon pribadi. Ajak teman dan dapatkan komisi dari setiap pembelian mereka. <span className="font-semibold text-brand">Lihat kode saya ›</span>
            </Link>
          )}
        </div>
      ) : status !== "pending" ? (
        <div className="card p-8 text-center">
          <XCircle className="mx-auto h-12 w-12 text-muted" />
          <h1 className="mt-4 text-xl font-bold text-heading">Pesanan {status === "expired" ? "kedaluwarsa" : "dibatalkan"}</h1>
          <p className="mt-2 text-sm text-muted">Jika Anda sudah terlanjur transfer, hubungi admin dengan bukti transfer.</p>
          <Link href={o.product === "course" ? "/learn" : o.product.startsWith("plus_pro") ? "/beli/pro" : o.product.startsWith("ai_credit") ? "/beli/kredit" : "/beli/plus"} className="btn-primary mt-6">
            Buat pesanan baru
          </Link>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="bg-brand p-6 text-white">
            <p className="eyebrow">Menunggu pembayaran</p>
            <p className="mt-1 font-semibold">{o.title}</p>
            {gw ? (
              <>
                <p className="mt-4 text-sm text-white/70">Total bayar</p>
                <p className="mt-1 text-4xl font-bold tracking-tight">Rp{idr(o.pay_total ?? o.base_amount)}</p>
                {o.coupon_code && (
                  <p className="mt-2 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                    🎟️ Kupon {o.coupon_code}: hemat Rp{idr(o.discount ?? 0)}
                  </p>
                )}
                <p className="mt-3 text-xs leading-relaxed text-white/75">Scan QRIS di bawah. Paket aktif sendiri dalam hitungan detik setelah bayar, tanpa kirim bukti.</p>
              </>
            ) : (
              <>
                <p className="mt-4 text-sm text-white/70">Transfer tepat sebesar</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <p className="text-4xl font-bold tracking-tight">
                Rp{idr(o.amount).slice(0, -3)}
                <span className="rounded-md bg-gold px-1 text-brand-deep">{idr(o.amount).slice(-3)}</span>
              </p>
              <CopyButton value={String(o.amount)} />
            </div>
            {o.coupon_code && (
              <p className="mt-2 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                🎟️ Kupon {o.coupon_code}: hemat Rp{idr(o.discount ?? 0)}
              </p>
            )}
            <p className="mt-3 text-xs leading-relaxed text-white/75">
              Tiga angka terakhir (<b>{String(o.amount).slice(-3)}</b>) adalah kode unik agar pembayaran Anda mudah dikenali. Mohon bayar persis sampai angka terakhir.
            </p>
              </>
            )}
            <AfterPay after={after} dark />
            {o.product.startsWith("plus") && <PromoBadge tone="dark" className="mt-4" />}
          </div>
          <div className="space-y-5 p-6">
            {!o.coupon_code && status === "pending" && !o.product.startsWith("ai_credit") && <CouponForm orderId={o.id} action={applyCoupon} suggested={refCookie ?? platformCoupon?.code} fromFriend={!!refCookie} general={coupon.code} pct={platformCoupon?.pct ?? (o.product.startsWith("plus") ? coupon.pct : coupon.other)} />}
            {gw ? (
              <>
                <div className="rounded-2xl border-2 border-gold/60 bg-white p-4 text-center">
                  <p className="flex items-center justify-center gap-2 text-sm font-bold text-heading">
                    <QrCode className="h-4 w-4 text-gold" /> Scan QRIS, lunas otomatis
                  </p>
                  {qrOk ? (
                    <>
                      {o.pay_qr ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={o.pay_qr} alt="QRIS pembayaran EClub" className="mx-auto mt-3 w-full max-w-[260px] rounded-xl border border-line bg-white p-2" />
                      ) : (
                        <p className="mt-3 text-sm text-muted">Tekan tombol di bawah untuk memilih cara bayar (QRIS, e-wallet, atau virtual account).</p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        <p className="text-2xl font-extrabold text-heading">Rp{idr(o.pay_total ?? o.base_amount)}</p>
                        <CopyButton value={String(o.pay_total ?? o.base_amount)} />
                      </div>
                      <p className="text-xs text-muted">Nominal sudah ada di dalam QR. Bila aplikasi meminta, tempel nominal ini.</p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {o.pay_qr && (
                          <a href={`/api/payments/mutasiku/qr/${o.id}`} download={`QRIS-EClub-${code}.png`} className="btn-primary w-full py-2.5 text-sm">
                            <Download className="h-4 w-4" /> Unduh QR
                          </a>
                        )}
                        <OpenDetailsButton target="cara-bayar" className="btn-ghost w-full py-2.5 text-sm">
                          Cara pembayaran
                        </OpenDetailsButton>
                      </div>
                      {o.pay_expires_at && (
                        <p className="mt-3 text-xs text-muted">
                          QR berlaku sampai <b className="text-heading">{fmtTime(o.pay_expires_at)} WIB</b>.
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="mt-3 space-y-3">
                      <p className="text-sm text-muted">{gwError ? `QR belum bisa dibuat (${gwError}). Coba lagi sebentar, atau hubungi admin di bawah.` : "QR sebelumnya sudah lewat waktu. Buat QR baru, nominalnya tetap sama."}</p>
                      <NewQrButton orderId={o.id} action={newMutasikuQr} />
                    </div>
                  )}
                </div>
                <ol className="grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-muted">
                  {["Scan / unduh QR", "Bayar di aplikasi", "Aktif otomatis"].map((t, i) => (
                    <li key={t} className="rounded-xl bg-paper px-2 py-2.5">
                      <span className="mx-auto mb-1 grid h-6 w-6 place-items-center rounded-full bg-brand text-white">{i + 1}</span>
                      {t}
                    </li>
                  ))}
                </ol>
                <details id="cara-bayar" className="scroll-mt-24 rounded-xl border border-line p-4 open:bg-paper/50">
                  <summary className="cursor-pointer text-sm font-semibold text-heading">Cara pembayaran</summary>
                  <div className="mt-3 space-y-4 text-sm leading-relaxed text-ink">
                    <div>
                      <p className="font-bold text-heading">A. Scan dari HP lain / layar laptop</p>
                      <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                        <li>Buka aplikasi bank atau e-wallet (GoPay, OVO, DANA, ShopeePay, m-banking).</li>
                        <li>Pilih menu <b>Scan / Bayar QRIS</b>, arahkan ke QR di atas.</li>
                        <li>Cek nominal Rp{idr(o.pay_total ?? o.base_amount)}, lalu bayar.</li>
                      </ol>
                    </div>
                    <div>
                      <p className="font-bold text-heading">B. Bayar dari HP yang sama</p>
                      <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                        <li>Tekan <b>Unduh QR</b>. Gambar tersimpan di galeri.</li>
                        <li>Buka aplikasi bank atau e-wallet, pilih <b>Scan QRIS</b>.</li>
                        <li>Tekan ikon <b>galeri / gambar</b> di layar scan, pilih QR tadi, lalu bayar.</li>
                      </ol>
                    </div>
                    <p>Selesai bayar? Kembali ke halaman ini. Paket aktif sendiri dalam hitungan detik, tanpa kirim bukti.</p>
                    {adminWa.length > 8 && (
                      <a href={`https://wa.me/${adminWa}?text=${helpText}`} target="_blank" rel="noopener noreferrer" className="btn w-full bg-[#25D366] py-3 text-white hover:brightness-95">
                        <MessageCircle className="h-4 w-4" /> Ada kendala? Hubungi admin
                      </a>
                    )}
                    {showManual && (
                      <div className="space-y-5 border-t border-line pt-4">
                        <p className="text-xs leading-relaxed text-muted">
                          Tidak bisa pakai QRIS? Transfer tepat <b className="text-heading">Rp{idr(o.amount)}</b> (3 angka terakhir = kode unik), lalu kirim bukti lewat WhatsApp. Cara ini dicek admin, jadi lebih lama.
                        </p>
                        {manualBlock}
                      </div>
                    )}
                  </div>
                </details>
              </>
            ) : (
              manualBlock
            )}
            {!userWa && !isDemoMode && <SaveWaForm orderId={o.id} action={saveOrderWa} />}
            {checkWa && <WaVerify wa={checkWa} orderId={o.id} className="rounded-xl bg-paper p-4" />}
            <p className="flex items-center gap-2 text-sm text-muted">
              <Clock className="h-4 w-4" /> Bayar sebelum {fmt(o.expires_at)} WIB · Kode pesanan <b className="text-heading">{code}</b>
            </p>
            <p className="rounded-xl border border-dashed border-line p-4 text-xs leading-relaxed text-muted">
              {gw
                ? "Setelah QRIS dibayar, halaman ini berubah sendiri dalam hitungan detik dan paket langsung aktif. Anda boleh menutup halaman ini; kami juga mengabari lewat WhatsApp dan email."
                : manual
                ? "Setelah admin memeriksa bukti pembayaran (biasanya kurang dari 1×24 jam pada hari kerja), paket Anda aktif dan halaman ini berubah otomatis. Kami juga mengabari lewat WhatsApp."
                : "Halaman ini akan berubah otomatis setelah pembayaran terdeteksi (biasanya 5–15 menit setelah transfer). Anda boleh menutup halaman ini; paket tetap aktif otomatis."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
