import { Info } from "@/components/info";
import { Part } from "@/components/part";
import Link from "next/link";
import { headers } from "next/headers";
import { Crown, Gift, Hourglass, Lock, Sprout, Users, Wallet } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { WaGroupSlot } from "@/components/wa-group-slot";
import { getAffiliate, getAffiliateBoard, PRODUCT_LABEL } from "@/lib/affiliate";
import { rupiah, tanggal } from "@/lib/format";
import { couponInfo, getAccount, getSettings, isAdmin } from "@/lib/plans";
import { ChangeCodeForm, LinkPicker, NetworkCalc, PayoutForm, ShareLink, type ShareOption } from "./client";
import { AffiliateBoard } from "./board";
import { SEBUTAN_AFFILIATE } from "@/lib/sebutan";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { ShareRef } from "@/components/share-ref";
import { eventPage, lamaJam } from "@/lib/event-offer";
import { listCourses } from "@/lib/lms";
import { getEvents, jam } from "@/lib/schedule";
import { listArticles } from "@/lib/articles";

export const metadata = { title: "Affiliate" };

const STATUS: Record<string, { label: string; cls: string }> = {
  requested: { label: "Diproses", cls: "bg-gold-soft text-heading" },
  paid: { label: "Ditransfer", cls: "bg-success/10 text-success" },
  rejected: { label: "Ditolak", cls: "bg-danger/10 text-danger" },
};

export default async function AffiliatePage() {
  const [acc, s] = await Promise.all([getAccount(), getSettings()]);
  const rate = Number(s.affiliate_rate) || 20;
  const hold = Number(s.affiliate_hold_days) || 7;
  const lock = Number(s.affiliate_lock_days) || 60;
  const r2 = Number(s.affiliate_rate_l2 ?? 5);
  const r3 = Number(s.affiliate_rate_l3 ?? 2);
  const yearlyPaid = (Number(s.plus_price_yearly) || 0) - Math.floor(((Number(s.plus_price_yearly) || 0) * Math.min(90, Math.max(0, Number(s.coupon_discount) || 0))) / 100);
  const disc = Number(s.coupon_discount) || 10;
  const eligible = acc.plan === "plus" || isAdmin(acc.role);
  const yearly = Number(s.plus_price_yearly) || 0;
  const [aff, board] = await Promise.all([getAffiliate(), getAffiliateBoard()]);
  // Ganti kode sekali: hanya bila belum pernah diganti dan belum ada yang memakai kode lama.
  let canChange = false;
  if (eligible && aff && !isDemoMode && aff.referrals === 0 && aff.commissions.length === 0) {
    const supabase = await createClient();
    const { data: u } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("profiles").select("ref_code_changed").eq("id", u.user?.id ?? "").maybeSingle();
    canChange = !error && data?.ref_code_changed === false;
  }
  const [courses, articles] = eligible ? await Promise.all([listCourses(), listArticles().catch(() => [])]) : [[], []];
  // Acara dengan halaman sendiri (Nyala Lagi) yang paling dekat: paling mudah ditawarkan, jadi ditampilkan sendiri.
  const offer = eligible ? ((await getEvents()) ?? []).filter((e) => eventPage(e.slug) && Date.parse(e.starts_at) > Date.now() && (e.capacity === null || e.seats < e.capacity)).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0] : undefined;
  const other = couponInfo(s).other;
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  const shareOptions: ShareOption[] = aff
    ? [
        { group: "Umum", label: "Beranda EClub (ajak coba gratis)", url: `${origin}/?ref=${aff.code}`, text: `Aku pakai EClub buat menata mimpi, keuangan, dan belajar bisnis step by step. Coba gratis ya. Pakai kode *${aff.code}* biar hemat hingga ${disc}% kalau upgrade:` },
        { group: "Umum", label: "Cerita Rina (paling meyakinkan, ada diskon)", url: `${origin}/cerita?ref=${aff.code}`, text: `Baca deh cerita ini, mirip banget sama kita: dari capek tanpa arah sampai mimpi tercapai pakai EClub. Bisa diisi nama & usahamu sendiri. Pakai kode *${aff.code}* biar hemat hingga ${disc}%:` },
        { group: "Umum", label: "Semua fitur EClub + gambarnya", url: `${origin}/fitur?ref=${aff.code}`, text: `Ini semua isi EClub: mimpi, keuangan, tim, kasir sampai backup, satu aplikasi. Coba gratis, pakai kode *${aff.code}* biar hemat hingga ${disc}% kalau upgrade:` },
        { group: "Umum", label: `Ajakan jadi ${SEBUTAN_AFFILIATE} (untuk yang sudah merasakan manfaatnya)`, url: `${origin}/ajak-tumbuh?ref=${aff.code}`, text: "Kalau kamu juga merasa terbantu EClub, ceritanya bisa kamu bagikan dan dapat komisi dari pembelian temanmu. Penjelasannya terbuka di sini:" },
        { group: "Umum", label: "Semua kelas", url: `${origin}/kelas?ref=${aff.code}`, text: `Kelas bisnis berjenjang dari EClub, bisa dilihat dulu isinya. Kode hemat hingga ${disc}%: *${aff.code}*` },
        { group: "Umum", label: "Event & webinar", url: `${origin}/acara?ref=${aff.code}`, text: `Ada event EClub nih, yuk ikut bareng. Kode hemat hingga ${disc}%: *${aff.code}*` },
        { group: "Umum", label: "Mentoring 1-on-1", url: `${origin}/mentoring-1on1?ref=${aff.code}`, text: `Lagi buntu soal usaha? Coba mentoring 1-on-1 di EClub. Kode hemat hingga ${disc}%: *${aff.code}*` },
        ...courses.map((c) => ({ group: "Kelas", label: c.title, url: `${origin}/kelas/${c.slug}?ref=${aff.code}`, text: `Kelas ini bagus banget: *${c.title}*. Lihat dulu isinya, pakai kode *${aff.code}* biar hemat hingga ${disc}%:` })),
        ...articles.slice(0, 15).map((a) => ({ group: "Artikel", label: a.title, url: `${origin}/artikel/${a.slug}?ref=${aff.code}`, text: `Baca deh artikel ini: *${a.title}*` })),
      ]
    : [];

  const how = [
    { icon: Gift, t: "Bagikan link Anda", d: "Ke teman, grup WhatsApp, atau media sosial." },
    { icon: Lock, t: `Teman terkunci ${lock} hari`, d: `Daftar lewat link Anda = ajakan Anda selama ${lock} hari. Beli kapan pun di masa itu, komisi milik Anda, walau ia memakai kode umum seperti NEWECLUB. Hanya kupon pribadi member lain yang bisa mengalihkan.` },
    { icon: Users, t: "Komisi selamanya", d: "Sekali teman membayar lewat Anda, setiap transaksinya berikutnya jadi komisi Anda selamanya, selama Anda aktif Plus atau Pro AI." },
    { icon: Wallet, t: `Anda dapat ${rate}%`, d: `Siap cair ${hold} hari setelah lunas, kelipatan Rp100.000.` },
    ...(r2 > 0 ? [{ icon: Sprout, t: "Bonus Bertumbuh", d: `Teman Anda ikut berbagi? Anda dapat ${r2}% dari pembelian teman mereka${r3 > 0 ? `, dan ${r3}% satu tingkat lagi` : ""}. Hanya dari pembelian nyata.` }] : []),
  ];

  return (
    <>
      <PageHeader eyebrow="Program affiliate" title="Ajak teman, bertumbuh bersama" desc={`Bagi hasil ${rate}% dari setiap pembelian teman yang bergabung lewat link Anda${r2 > 0 ? `, plus Bonus Bertumbuh ${r2}%${r3 > 0 ? ` dan ${r3}%` : ""} saat teman Anda ikut berbagi` : ""}.`} />
      <Part quiet><WaGroupSlot kind="affiliate" className="mb-4" /></Part>

      {!eligible ? (
        <div className="space-y-5">
        <section className="card overflow-hidden">
          <div className="bg-brand p-6 text-white lg:p-8">
            <Crown className="h-8 w-8 text-gold" />
            <h2 className="mt-3 text-xl font-bold">Khusus member EClub Plus & Pro AI</h2>
            <p className="mt-1 max-w-lg text-sm text-white/75">
              Member Plus dan Pro AI mendapat link affiliate pribadi. Contoh: 1 teman ambil Plus tahunan {rupiah(yearly)}, Anda dapat {rupiah(Math.floor((yearly * rate) / 100))}. Ajak 5 teman, langganan Anda sudah terbayar kembali.
            </p>
            {aff && aff.pending + aff.available + aff.requested > 0 && (
              <p className="mt-3 max-w-lg rounded-xl bg-white/10 p-3 text-sm">
                Saldo komisi Anda <b className="text-gold">{rupiah(aff.pending + aff.available)}</b> tetap aman. Aktifkan Plus lagi untuk mencairkannya. Selama Gratis, komisi dari transaksi teman tidak tercatat (hangus).
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href="/beli/plus" className="btn-gold">
                Upgrade ke Plus & mulai dapat komisi
              </Link>
              <Link href="/ajak-tumbuh" className="text-sm font-semibold text-white/80 underline-offset-2 hover:underline">
                Pelajari programnya
              </Link>
            </div>
          </div>
          <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
            {how.map((x) => (
              <div key={x.t}>
                <x.icon className="h-5 w-5 text-brand" />
                <p className="mt-2 font-semibold text-heading">{x.t}</p>
                <p className="text-sm text-muted">{x.d}</p>
              </div>
            ))}
          </div>
          {r2 > 0 && yearlyPaid > 0 && (
            <div className="border-t border-line p-6">
              <p className="mb-3 font-bold text-heading">Hitung potensi bonus Anda</p>
              <NetworkCalc price={yearlyPaid} rates={[rate, r2, r3]} plusMember={false} />
            </div>
          )}
        </section>
        {board && <AffiliateBoard month={board.month} all={board.all} shown={false} canJoin={false} />}
        </div>
      ) : !aff ? (
        <div className="card p-6 text-sm text-muted">Fitur affiliate sedang disiapkan. Coba lagi sebentar lagi.</div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
          <div className="min-w-0 space-y-5 lg:col-span-2">
            <section className="relative overflow-hidden rounded-2xl bg-brand p-6 text-white shadow-lift">
              <div className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-gold/25 blur-3xl" />
              <p className="text-xs font-semibold text-gold">Link affiliate Anda</p>
              <p className="mt-1 mb-4 text-sm text-white/70">
                Kode: <b className="text-white">{aff.code}</b>
              </p>
              <ShareLink link={`${origin}/?ref=${aff.code}`} code={aff.code} discount={disc} />
            </section>
            <section className="card border-gold/50 p-5">
              <h3 className="text-xs font-semibold text-gold">🎟️ Kode kupon pribadi Anda<Info>Kupon aktif otomatis selama Anda member Plus atau Pro AI, dan Anda tetap mendapat komisi {rate}%. Berlaku untuk paket Plus maupun Pro AI. Cocok dibagikan lewat status WA atau live jualan.</Info></h3>
              <p className="mt-1 text-2xl font-bold tracking-wider text-heading">{aff.code}</p>
              <p className="mt-1 text-sm text-muted">
                Teman hemat <b className="text-heading">{disc}%</b> saat memasukkan kode ini di halaman pembayaran.
              </p>
              {canChange && <ChangeCodeForm current={aff.code} />}
            </section>
            {offer && (
              <section className="rounded-2xl bg-gold-soft p-5">
                <h3 className="font-bold text-heading">Sedang bisa ditawarkan: {offer.title.split(":")[0]}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink">Pelatihan online {lamaJam(offer.duration_min)}, {jam(offer.starts_at)}. Teman yang belum punya akun bisa mendaftar dari link ini dan tetap tercatat sebagai ajakan Anda.</p>
                <ul className="mt-3 space-y-1 text-sm">
                  {([["Mandiri", offer.price], ["Didampingi", offer.guided_price ?? 0]] as const).filter(([, p]) => p > 0).map(([n, p]) => (
                    <li key={n} className="flex justify-between gap-3"><span>Paket {n}, {rupiah(p)}</span><b className="text-heading">komisi {rupiah(Math.floor((p * rate) / 100))}</b></li>
                  ))}
                </ul>
                <p className="mt-2 text-xs leading-relaxed text-muted">Kalau teman memakai kode Anda, ia hemat {other}% dan komisi dihitung dari harga sesudah potongan.</p>
                <ShareRef url={`${origin}${eventPage(offer.slug)}?ref=${aff.code}`} text={`Lagi stuck dan pusing harus mulai dari mana? Ada pelatihan *${offer.title}*. Pakai kode *${aff.code}* biar hemat ${other}%:`} />
              </section>
            )}
            <section className="card p-5">
              <h3 className="font-bold text-heading">🔗 Link siap bagikan<Info>Mau promosikan kelas, event, atau artikel tertentu? Pilih di sini. Semua link sudah berisi kode Anda, dan teman bisa melihat isinya dulu tanpa harus login.</Info></h3>
              <LinkPicker options={shareOptions} />
            </section>
            <details className="card p-5" open={!aff.referrals}>
              <summary className="cursor-pointer font-bold text-heading">Cara kerjanya</summary>
              <ol className="mt-3 space-y-3">
                {how.map((x, i) => (
                  <li key={x.t} className="flex gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold-soft text-xs font-bold text-brand">{i + 1}</span>
                    <span className="text-sm">
                      <b className="block text-heading">{x.t}</b>
                      <span className="text-muted">{x.d}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs text-muted">
                Komisi dihitung dari harga yang dibayar teman (tanpa kode unik), selama keanggotaan Plus atau Pro AI Anda aktif. Saat Anda tidak aktif Plus/Pro AI, komisi dari transaksi bulan itu hangus. Lewat {lock} hari tanpa membeli, kunci lepas: kupon atau link yang dipakai saat bayar yang menang. Mengajak diri sendiri tidak dihitung.{" "}
                <Link href="/syarat-affiliate" className="font-semibold text-brand">Baca syarat lengkap ›</Link>
              </p>
            </details>
          </div>

          <div className="min-w-0 space-y-5 lg:col-span-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { l: "Teman bergabung", v: String(aff.referrals) },
                { l: "Sudah membeli", v: String(aff.buyers) },
                { l: "Menunggu (masa tunggu)", v: rupiah(aff.pending) },
                { l: "Total dicairkan", v: rupiah(aff.paid) },
              ].map((x) => (
                <div key={x.l} className="card p-4">
                  <p className="text-[11px] text-muted">{x.l}</p>
                  <p className="mt-1 text-lg font-bold text-heading">{x.v}</p>
                </div>
              ))}
            </div>

            {board && <AffiliateBoard month={board.month} all={board.all} shown={board.shown} canJoin={!isAdmin(acc.role)} />}

            {(aff.in_window ?? 0) > 0 && (
              <section className="card border-gold/50 p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold-soft text-brand">
                    <Lock className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-heading">{aff.in_window} teman masih terkunci ke Anda</p>
                    <p className="text-sm text-muted">
                      Selama masa kunci {aff.lock_days ?? lock} hari, kapan pun mereka beli, komisinya milik Anda.
                    </p>
                  </div>
                </div>
                {(aff.locked ?? []).length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {(aff.locked ?? []).map((x, i) => (
                      <li key={i} className={`rounded-full px-3 py-1 text-xs font-semibold ${x.days_left <= 7 ? "bg-danger/10 text-danger" : "bg-paper text-heading"}`}>
                        {x.name} · sisa {x.days_left} hari
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <section className="card p-5">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs text-muted">Siap dicairkan</p>
                  <p className="text-3xl font-bold text-success">{rupiah(aff.available)}</p>
                </div>
                {aff.requested > 0 && (
                  <span className="flex items-center gap-1 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-heading">
                    <Hourglass className="h-3.5 w-3.5" /> {rupiah(aff.requested)} diproses
                  </span>
                )}
              </div>
              <div className="mt-4">
                <PayoutForm available={aff.available} />
              </div>
            </section>

            {r2 > 0 && (
              <section className="card p-5">
                <div className="flex items-center gap-2">
                  <Sprout className="h-5 w-5 text-brand" />
                  <h3 className="font-bold text-heading">Teman yang ikut bertumbuh<Info>Semakin banyak teman yang ikut berbagi manfaat EClub, semakin besar bonus Anda. Semua dari pembelian nyata.</Info></h3>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {[
                    { t: "Tingkat 1", r: aff.rates?.[0] ?? rate, n: aff.net?.l1 ?? aff.referrals, e: aff.earned?.l1 ?? 0 },
                    { t: "Tingkat 2", r: aff.rates?.[1] ?? r2, n: aff.net?.l2 ?? 0, e: aff.earned?.l2 ?? 0 },
                    { t: "Tingkat 3", r: aff.rates?.[2] ?? r3, n: aff.net?.l3 ?? 0, e: aff.earned?.l3 ?? 0 },
                  ].map((x) => (
                    <div key={x.t} className="rounded-xl bg-paper p-3 text-center">
                      <p className="text-[11px] text-muted">
                        {x.t} · {x.r}%
                      </p>
                      <p className="text-lg font-bold text-heading">{x.n} orang</p>
                      <p className="text-xs font-semibold text-success">{rupiah(x.e)}</p>
                    </div>
                  ))}
                </div>
                {(aff.tree ?? []).length > 0 ? (
                  <ul className="mt-4 space-y-2">
                    <li className="flex items-center gap-2 text-sm font-bold text-heading">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-xs text-white">Anda</span>
                    </li>
                    {(aff.tree ?? []).map((t, i) => (
                      <li key={i} className="ml-3 flex items-center gap-2 border-l-2 border-gold/50 pl-3 text-sm">
                        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${t.plus ? "bg-gold-soft text-brand" : "bg-paper text-muted"}`}>{t.name.slice(0, 1)}</span>
                        <span className="min-w-0 flex-1">
                          <b className="text-heading">{t.name}</b>
                          {t.plus && <span className="ml-1 rounded-full bg-gold-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand">Plus</span>}
                          <span className="block text-xs text-muted">
                            {t.sub > 0 ? `mengajak ${t.sub} teman${t.sub2 > 0 ? ` · +${t.sub2} di tingkat berikutnya` : ""}` : t.plus ? "belum mengajak. Ajak ia membagikan linknya juga 🙌" : "belum Plus"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-center text-sm text-muted">Semua dimulai dari teman pertama yang Anda ajak.</p>
                )}
                {yearlyPaid > 0 && (
                  <details className="mt-4 rounded-xl border border-line p-3">
                    <summary className="cursor-pointer text-sm font-semibold text-brand">Hitung potensi bonus Anda</summary>
                    <div className="mt-3">
                      <NetworkCalc price={yearlyPaid} rates={[aff.rates?.[0] ?? rate, aff.rates?.[1] ?? r2, aff.rates?.[2] ?? r3]} />
                    </div>
                  </details>
                )}
              </section>
            )}

            <section className="card p-5">
              <h3 className="font-bold text-heading">Riwayat komisi</h3>
              {aff.commissions.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">Belum ada komisi. Bagikan link Anda ke 3 teman pertama hari ini. 🙌</p>
              ) : (
                <ul className="mt-2 divide-y divide-line">
                  {aff.commissions.map((c, i) => {
                    const ready = new Date(c.available_at) <= new Date();
                    return (
                      <li key={i} className="flex items-center gap-3 py-3 text-sm">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-heading">
                            {c.buyer} · {PRODUCT_LABEL[c.product] ?? c.product}
                            {(c.level ?? 1) > 1 && <span className="ml-1 rounded-full bg-gold-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand">Bonus Bertumbuh tk. {c.level}</span>}
                          </span>
                          <span className="block text-xs text-muted">
                            {tanggal(c.created_at.slice(0, 10))} · {c.status === "cancelled" ? "dibatalkan" : ready ? "siap cair" : `siap cair ${tanggal(c.available_at.slice(0, 10))}`}
                          </span>
                        </span>
                        <span className={`font-bold ${c.status === "cancelled" ? "text-muted line-through" : "text-success"}`}>+{rupiah(c.amount)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {aff.payouts.length > 0 && (
              <section className="card p-5">
                <h3 className="font-bold text-heading">Riwayat pencairan</h3>
                <ul className="mt-2 divide-y divide-line">
                  {aff.payouts.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-3 text-sm">
                      <span className="flex-1">
                        <b className="text-heading">{rupiah(p.amount)}</b>
                        <span className="block text-xs text-muted">
                          {tanggal(p.created_at.slice(0, 10))}
                          {p.note ? ` · ${p.note}` : ""}
                        </span>
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[p.status].cls}`}>{STATUS[p.status].label}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  );
}
