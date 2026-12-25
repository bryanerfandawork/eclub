import { redirect } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowRight, Check, Download, Eye, Link2, MapPin, MessageCircle, Phone, Share2 } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { CopyButton } from "@/components/agenda/copy-button";
import { Stars } from "@/components/shop/stars";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { getMe } from "@/lib/me";
import { getMyShop, getShopPosts, getShopReviews, getShopStats } from "@/lib/shop-server";
import { NoAccess } from "@/components/shop/no-access";
import { shopOptions } from "@/lib/shop-options";
import { aiConfigured } from "@/lib/ai";
import { SITE } from "@/lib/share";
import { todayJakarta } from "@/lib/format";
import { addDays, normProfile, profileSteps, stars1, type ShopStat } from "@/lib/shop-profile";
import type { AiState } from "@/components/shop/ai-write";
import { ShopForm } from "./shop-form";
import { InfoForm } from "./info-form";
import { Gallery } from "./gallery";
import { Posts } from "./posts";
import { GoogleReview } from "./google-review";
import { Reviews } from "./reviews";

export const metadata = { title: "Pengaturan Toko" };

const TABS = [
  ["utama", "Utama"],
  ["info", "Info lengkap"],
  ["foto", "Galeri"],
  ["kabar", "Kabar & promo"],
  ["ulasan", "Ulasan"],
  ["performa", "Performa & QR"],
] as const;

export default async function TokoPage({ searchParams }: { searchParams: Promise<{ baru?: string; t?: string }> }) {
  const [{ ready, shop: active, access, shops, products }, account, me, sp, aiLimit] = await Promise.all([getMyShop(), getAccount(), getMe(), searchParams, getLimit("ai_messages")]);
  // ?baru=1 = tambah bisnis berikutnya (SQL 098). Operator tidak boleh mengubah toko pemilik.
  const isNew = sp.baru === "1" && shops.some((x) => x.mine);
  if (active && !access.owner && !isNew) return <NoAccess what="Pengaturan toko" />;
  const shop = isNew ? null : active;
  if (!ready) return <div className="card p-6 text-sm text-muted">Etalase Bisnis aktif setelah SQL 056 dijalankan.</div>;
  const seller = account.plan === "plus" || isAdmin(account.role);
  if (!shop && !seller) return <BizPitch />;
  if (!shop && seller && !isNew) redirect("/bisnis");
  const ai: AiState = !aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on";
  const defaults = { name: me.row?.full_name ?? "", whatsapp: me.row?.whatsapp ?? "", province: me.row?.regency?.split(".")[0] ?? "", regency: me.row?.regency ?? "" };
  if (!shop)
    return (
      <>
        <PageHeader eyebrow="Bisnisku" title="Tambah bisnis baru" desc="Isi nama & WhatsApp, simpan, lalu tambahkan produk. Bisnis lama tetap aman." />
        <ShopForm shop={null} isNew {...(await shopOptions())} defaults={defaults} ai={ai} />
      </>
    );

  const tab = TABS.find(([k]) => k === sp.t)?.[0] ?? "utama";
  const v133 = shop.profile !== undefined;
  const today = todayJakarta();
  const from = addDays(today, -29);
  const [opts, posts, reviews, stats] = await Promise.all([
    tab === "utama" ? shopOptions() : null,
    v133 ? getShopPosts(shop.id) : [],
    v133 && tab === "ulasan" ? getShopReviews(shop.id) : [],
    v133 && tab === "performa" ? getShopStats(shop.id, addDays(from, -30)) : [],
  ]);
  const steps = profileSteps(shop, products, posts.length);
  const done = steps.filter((s) => s.done).length;
  const pct = Math.round((done / steps.length) * 100);
  const todo = steps.filter((s) => !s.done);
  const url = `${SITE}/toko/${shop.slug}`;
  const profile = normProfile(shop.profile);
  return (
    <>
      <PageHeader
        eyebrow="Bisnisku"
        title="Profil toko"
        desc="Semua yang dilihat pembeli di etalase Anda diatur di sini."
        action={<a href={`/toko/${shop.slug}`} target="_blank" className="btn-ghost"><Eye className="h-4 w-4" /> Lihat etalase</a>}
      />
      {v133 && (
        <section className="card mb-5 p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold text-heading">{pct === 100 ? "Profil toko lengkap 🎉" : "Kelengkapan profil"}</p>
            <p className="text-xl font-extrabold text-brand">{pct}%</p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} /></div>
          {todo.length > 0 ? (
            <ul className="mt-3 grid gap-2 sm:grid-cols-3">
              {todo.slice(0, 3).map((s) => (
                <li key={s.label}><Link href={s.href} className="flex h-full items-center gap-2 rounded-xl border border-line p-3 text-sm hover:border-gold"><span className="flex-1"><b className="block text-heading">{s.label}</b><span className="text-xs text-muted">{s.why}</span></span><ArrowRight className="h-4 w-4 shrink-0 text-brand" /></Link></li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-success"><Check className="h-4 w-4" /> Tinggal rajin menulis kabar supaya toko selalu terlihat aktif.</p>
          )}
        </section>
      )}
      <nav className="mb-5 flex flex-wrap gap-2" aria-label="Bagian profil toko">
        {TABS.map(([k, l]) => <Link key={k} href={k === "utama" ? "/bisnis/toko" : `/bisnis/toko?t=${k}`} scroll={false} className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold ${tab === k ? "bg-heading text-white" : "border border-line bg-white text-muted hover:text-heading"}`}>{l}</Link>)}
      </nav>
      {tab === "utama" ? (
        <ShopForm key={shop.id} shop={shop} {...opts!} defaults={defaults} ai={ai} />
      ) : !v133 ? (
        <NeedSql n="133" />
      ) : tab === "info" ? (
        <InfoForm key={shop.id} profile={profile} category={shop.category} province={shop.province ?? ""} />
      ) : tab === "foto" ? (
        <Gallery key={shop.id} initial={profile.gallery} />
      ) : tab === "kabar" ? (
        <Posts key={shop.id} posts={posts} today={today} ai={ai} shopName={shop.name} />
      ) : tab === "ulasan" ? (
        <>
          {reviews.some((r) => !r.hidden) && <Summary list={reviews.filter((r) => !r.hidden).map((r) => r.rating)} />}
          <Reviews reviews={reviews} ai={ai} />
          <GoogleReview key={shop.id} maps={shop.maps_url ?? ""} />
        </>
      ) : (
        <Performance stats={stats} from={from} today={today} url={url} name={shop.name} published={shop.published} />
      )}
    </>
  );
}

function Summary({ list }: { list: number[] }) {
  const avg = list.reduce((a, b) => a + b, 0) / list.length;
  return (
    <section className="card mb-4 flex items-center gap-5 p-5">
      <div className="text-center"><p className="text-4xl font-extrabold text-heading">{stars1(avg)}</p><Stars n={avg} /><p className="mt-1 text-xs text-muted">{list.length} ulasan</p></div>
      <div className="flex-1 space-y-1">
        {[5, 4, 3, 2, 1].map((n) => {
          const c = list.filter((x) => x === n).length;
          return <div key={n} className="flex items-center gap-2 text-xs text-muted"><span className="w-3">{n}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper"><span className="block h-full rounded-full bg-gold" style={{ width: `${(c / list.length) * 100}%` }} /></span><span className="w-6 text-right">{c}</span></div>;
        })}
      </div>
    </section>
  );
}

async function Performance({ stats, from, today, url, name, published }: { stats: ShopStat[]; from: string; today: string; url: string; name: string; published: boolean }) {
  const now = stats.filter((s) => s.day >= from);
  const before = stats.filter((s) => s.day < from);
  const sum = (l: ShopStat[], k: keyof Omit<ShopStat, "day">) => l.reduce((n, s) => n + s[k], 0);
  const cards = [
    { k: "views", l: "Etalase dilihat", i: Eye },
    { k: "wa", l: "Klik WhatsApp & pesan", i: MessageCircle },
    { k: "maps", l: "Lihat rute", i: MapPin },
    { k: "phone", l: "Klik telepon", i: Phone },
    { k: "link", l: "Buka link lain", i: Link2 },
    { k: "share", l: "Dibagikan", i: Share2 },
  ] as const;
  const days = Array.from({ length: 30 }, (_, i) => addDays(from, i));
  const byDay = new Map(now.map((s) => [s.day, s.views]));
  const max = Math.max(1, ...days.map((d) => byDay.get(d) ?? 0));
  const qr = await QRCode.toDataURL(url, { width: 720, margin: 2, color: { dark: "#4d1110", light: "#ffffff" } });
  return (
    <div className="space-y-5">
      <section>
        <h2 className="font-bold text-heading">30 hari terakhir</h2>
        <p className="text-sm text-muted">Dibanding 30 hari sebelumnya. Kunjungan Anda sendiri tidak dihitung.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {cards.map((c) => {
            const a = sum(now, c.k);
            const b = sum(before, c.k);
            return (
              <div key={c.k} className="card p-4">
                <c.i className="h-5 w-5 text-gold" />
                <p className="mt-2 text-2xl font-extrabold text-heading">{a.toLocaleString("id-ID")}</p>
                <p className="text-xs text-muted">{c.l}</p>
                {b > 0 && <p className={`mt-1 text-xs font-semibold ${a >= b ? "text-success" : "text-danger"}`}>{a >= b ? "▲" : "▼"} dari {b.toLocaleString("id-ID")}</p>}
              </div>
            );
          })}
        </div>
      </section>
      <section className="card p-5">
        <h2 className="font-bold text-heading">Kunjungan per hari</h2>
        <div className="mt-4 flex h-28 items-end gap-[3px]" role="img" aria-label={`Kunjungan harian, tertinggi ${max}`}>
          {days.map((d) => <span key={d} title={`${d.slice(8)}/${d.slice(5, 7)}: ${byDay.get(d) ?? 0}`} className={`flex-1 rounded-t ${d === today ? "bg-gold" : "bg-brand/70"}`} style={{ height: `${Math.max(2, ((byDay.get(d) ?? 0) / max) * 100)}%` }} />)}
        </div>
        <p className="mt-2 flex justify-between text-xs text-muted"><span>{from.slice(8)}/{from.slice(5, 7)}</span><span>Hari ini</span></p>
        {!now.length && <p className="mt-2 text-sm text-muted">Angka mulai terkumpul sejak etalase dikunjungi. Bagikan link atau QR di bawah ini.</p>}
      </section>
      <section className="card flex flex-col items-center gap-5 p-5 sm:flex-row">
        <img src={qr} alt={`QR etalase ${name}`} className="h-44 w-44 rounded-2xl border border-line" />
        <div className="text-center sm:text-left">
          <h2 className="font-bold text-heading">QR toko Anda</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">Cetak dan tempel di meja, kemasan, atau kaca toko. Dipindai langsung membuka etalase: produk, jam buka, dan pesan lewat WhatsApp.</p>
          {!published && <p className="mt-1 text-sm font-semibold text-danger">Etalase belum tayang. Tayangkan dulu di tab Utama.</p>}
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            <a href={qr} download={`QR ${name}.png`} className="btn-primary"><Download className="h-4 w-4" /> Unduh QR</a>
            <CopyButton text={url} label="Salin link" />
          </div>
        </div>
      </section>
    </div>
  );
}
