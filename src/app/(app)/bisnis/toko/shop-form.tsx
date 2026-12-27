"use client";

import { Info } from "@/components/info";
import { useState } from "react";
import Link from "next/link";
import { ManagedChoice } from "@/components/biz/managed-choice";
import { useActionState } from "@/lib/action-state";
import { AtSign as Instagram, Globe, MapPin, MessageCircle, Percent, Sparkles } from "lucide-react";
import { saveShop } from "@/app/actions/shop";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { SingleImage } from "@/components/shop/image-upload";
import { PROVINCES, REGENCIES } from "@/lib/regions";
import { HoursEditor } from "@/components/shop/hours-editor";
import { AiWrite } from "@/components/shop/ai-write";
import { normProfile } from "@/lib/shop-profile";
import { CategoryOptions } from "@/components/shop/category-options";
import { categoryInfo, THEMES, slugify, type Shop } from "@/lib/shop";

type Opt = { id: string; label: string };

export function ShopForm({ shop, isNew, pockets, dreams, defaults, ai = "off" }: { shop: Shop | null; isNew?: boolean; /** Bantuan tulis AI: "on" Pro AI, "locked" paket lain, "off" AI belum aktif. */ ai?: "on" | "locked" | "off"; pockets: Opt[]; dreams: Opt[]; works?: Opt[]; defaults: { name: string; whatsapp: string; province: string; regency: string } }) {
  const [state, action] = useActionState(saveShop, undefined);
  const [name, setName] = useState(shop?.name ?? "");
  const [slug, setSlug] = useState(shop?.slug ?? "");
  const [touched, setTouched] = useState(!!shop);
  const [logo, setLogo] = useState(shop?.logo_url ?? "");
  const [cover, setCover] = useState(shop?.cover_url ?? "");
  const [theme, setTheme] = useState(shop?.theme ?? "maroon");
  const [prov, setProv] = useState(shop?.province ?? defaults.province);
  const [reg, setReg] = useState(shop?.regency ?? defaults.regency);
  const [about, setAbout] = useState(shop?.about ?? "");
  const [cats, setCats] = useState(shop?.category ?? "makanan");
  const profile = normProfile(shop?.profile);
  const shownSlug = touched ? slug : slugify(name);
  return (
    <form action={action} className="space-y-5">
      {isNew && <input type="hidden" name="baru" value="1" />}
      <ManagedChoice value={shop?.managed_only} />
      <section className="card space-y-4 p-5 lg:p-6">
        <h2 className="font-bold text-heading">1. Identitas usaha</h2>
        <div className="flex gap-4">
          <div>
            <p className="label">Logo</p>
            <SingleImage name="logo_url" value={logo} onChange={setLogo} hint="Logo" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <label className="label" htmlFor="name">Nama usaha</label>
              <input id="name" name="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Dapur Bu Nisa" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="slug">Link etalase</label>
              <div className="flex items-center overflow-hidden rounded-xl border border-line bg-paper focus-within:border-brand/40">
                <span className="shrink-0 pl-3 text-sm text-muted">eclub.co.id/toko/</span>
                <input id="slug" name="slug" value={shownSlug} onChange={(e) => { setTouched(true); setSlug(slugify(e.target.value)); }} className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-[15px] font-semibold text-heading outline-none" />
              </div>
            </div>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="tagline">Slogan singkat</label>
          <input id="tagline" name="tagline" maxLength={120} defaultValue={shop?.tagline ?? ""} placeholder="mis. Lauk rumahan, dimasak tiap pagi" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="category">Kategori utama</label>
          <select id="category" name="category" value={cats} onChange={(e) => setCats(e.target.value)} className="input">
            <CategoryOptions />
          </select>
        </div>
        <div id="cerita" className="scroll-mt-24">
          <label className="label" htmlFor="about">Cerita usaha</label>
          <textarea id="about" name="about" rows={4} maxLength={1500} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Ceritakan singkat: apa yang Anda jual, kenapa beda, dan untuk siapa." className="input" />
          <AiWrite ai={ai} kind="about" text={about} extra={`Nama usaha: ${name}. Kategori: ${categoryInfo(cats).label}.`} onText={setAbout} />
        </div>
      </section>

      <section id="jam" className="card scroll-mt-24 space-y-4 p-5 lg:p-6">
        <div>
          <h2 className="font-bold text-heading">2. Jam buka<Info>Pilih hari dan jamnya. Di etalase muncul &ldquo;Buka sekarang&rdquo; atau &ldquo;Tutup, buka besok 08.00&rdquo; secara otomatis.</Info></h2>
        </div>
        <HoursEditor value={profile.hours} old={shop?.hours ?? null} province={prov} />
      </section>

      <section id="tampilan" className="card scroll-mt-24 space-y-4 p-5 lg:p-6">
        <h2 className="font-bold text-heading">3. Tampilan</h2>
        <div>
          <p className="label">Foto sampul (opsional)</p>
          <SingleImage name="cover_url" value={cover} onChange={setCover} shape="cover" hint="Foto sampul lebar" />
        </div>
        <div>
          <p className="label">Warna tema</p>
          <input type="hidden" name="theme" value={theme} />
          <div className="flex flex-wrap gap-2">
            {Object.entries(THEMES).map(([k, t]) => (
              <button key={k} type="button" onClick={() => setTheme(k)} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${theme === k ? "border-brand ring-2 ring-brand/20" : "border-line"}`}>
                <span className="h-4 w-4 rounded-full" style={{ background: `linear-gradient(135deg, ${t.a}, ${t.b})` }} /> {t.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="kontak" className="card scroll-mt-24 space-y-4 p-5 lg:p-6">
        <h2 className="font-bold text-heading">4. Kontak & lokasi</h2>
        <div>
          <label className="label" htmlFor="whatsapp"><MessageCircle className="mr-1 inline h-4 w-4 text-success" />WhatsApp penerima pesanan</label>
          <input id="whatsapp" name="whatsapp" inputMode="tel" defaultValue={shop?.whatsapp ?? defaults.whatsapp} placeholder="0812xxxxxxx" className="input" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="province">Provinsi</label>
            <select id="province" name="province" value={prov} onChange={(e) => { setProv(e.target.value); setReg(""); }} className="input">
              <option value="">Pilih provinsi</option>
              {PROVINCES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="regency">Kota / kabupaten</label>
            <select id="regency" name="regency" value={reg} onChange={(e) => setReg(e.target.value)} disabled={!prov} className="input disabled:opacity-50">
              <option value="">Pilih kota</option>
              {REGENCIES.filter((r) => r[1] === prov).map(([c, , n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="address">Alamat (opsional)</label>
          <input id="address" name="address" maxLength={300} defaultValue={shop?.address ?? ""} placeholder="Kosongkan bila jualan online saja" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="maps_url"><MapPin className="mr-1 inline h-4 w-4 text-brand" />Link Google Maps (opsional)</label>
          <input id="maps_url" name="maps_url" defaultValue={shop?.maps_url ?? ""} placeholder="Tempel link dari tombol Bagikan di Google Maps" className="input" />
        </div>
        <details className="rounded-xl bg-paper p-3">
          <summary className="cursor-pointer text-sm font-semibold text-heading"><Globe className="mr-1 inline h-4 w-4" />Toko & akun lain (Instagram, TikTok, Facebook, Shopee, …)</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label className="label"><Instagram className="mr-1 inline h-4 w-4" />Instagram</label><input name="instagram" defaultValue={shop?.links?.instagram ?? ""} placeholder="@namatoko" className="input" /></div>
            <div><label className="label">TikTok</label><input name="tiktok" defaultValue={shop?.links?.tiktok ?? ""} placeholder="@namatoko" className="input" /></div>
            <div><label className="label">Facebook</label><input name="facebook" defaultValue={shop?.links?.facebook ?? ""} placeholder="Link halaman Facebook" className="input" /></div>
            <div><label className="label">YouTube</label><input name="youtube" defaultValue={shop?.links?.youtube ?? ""} placeholder="Link channel YouTube" className="input" /></div>
            <div><label className="label">Shopee</label><input name="shopee" defaultValue={shop?.links?.shopee ?? ""} placeholder="Link toko Shopee" className="input" /></div>
            <div><label className="label">Tokopedia</label><input name="tokopedia" defaultValue={shop?.links?.tokopedia ?? ""} placeholder="Link toko Tokopedia" className="input" /></div>
            <div><label className="label">X (Twitter)</label><input name="x" defaultValue={shop?.links?.x ?? ""} placeholder="@namatoko" className="input" /></div>
            <div><label className="label">Website lain</label><input name="website" defaultValue={shop?.links?.website ?? ""} placeholder="https://" className="input" /></div>
          </div>
        </details>
      </section>

      <section className="card space-y-4 p-5 lg:p-6">
        <div>
          <h2 className="flex items-center gap-2 font-bold text-heading"><Percent className="h-4 w-4 text-gold" />5. Harga khusus member EClub<Info>Pembeli yang masuk ke akun EClub otomatis mendapat potongan ini. Isi 0 bila tidak ada. Usaha Anda tampil dengan label promo di Etalase EClub.</Info></h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            ["disc_free", "Member Gratis", shop?.disc_free ?? 0],
            ["disc_plus", "Member Plus", shop?.disc_plus ?? 0],
            ["disc_pro", "Member Pro AI", shop?.disc_pro ?? 0],
          ].map(([k, l, v]) => (
            <div key={k as string}>
              <label className="label text-xs" htmlFor={k as string}>{l}</label>
              <div className="flex items-center rounded-xl border border-line bg-white pr-3 focus-within:border-brand/40">
                <input id={k as string} name={k as string} inputMode="decimal" defaultValue={String(v)} className="w-full bg-transparent px-3 py-2.5 text-[15px] font-semibold outline-none" />
                <span className="text-sm text-muted">%</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card space-y-4 p-5 lg:p-6">
        <div>
          <h2 className="flex items-center gap-2 font-bold text-heading"><Sparkles className="h-4 w-4 text-gold" />6. Sambungkan ke EClub Anda<Info>Kantong uang, mimpi, Aktivitas tim, dan buku keuangan semuanya diatur di satu tempat: <b>Bisnis terhubung</b>.</Info></h2>
        </div>
        {isNew || !shop ? (
          <div>
            <label className="label text-xs" htmlFor="pocket_id">Uang pesanan & kasir masuk ke</label>
            <select id="pocket_id" name="pocket_id" defaultValue={pockets[0]?.id ?? ""} className="input">
              {pockets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <p className="mt-1 text-xs text-muted">Aktivitas tim, mimpi, dan buku keuangan lain bisa disambungkan setelah bisnis dibuat.</p>
          </div>
        ) : (
          <div className="rounded-xl bg-paper p-4 text-sm">
            <p><span className="text-muted">Uang masuk ke:</span> <b className="text-heading">{pockets.find((p) => p.id === shop.pocket_id)?.label ?? "Belum dipilih"}</b></p>
            <p className="mt-1"><span className="text-muted">Mimpi:</span> <b className="text-heading">{dreams.find((d) => d.id === shop.dream_id)?.label ?? "Belum dipilih"}</b></p>
            <Link href="/bisnis/terhubung" className="mt-3 inline-flex items-center gap-1 font-semibold text-brand">Atur di Bisnis terhubung →</Link>
          </div>
        )}
      </section>

      {/* SQL 152: sebelum dijalankan, pilihannya belum tampil. */}
      {shop?.sell_empty !== undefined && (
        <section className="card p-5 lg:p-6">
          <input type="hidden" name="sell_empty_field" value="1" />
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" name="sell_empty" defaultChecked={shop.sell_empty} className="mt-1 h-5 w-5 accent-brand" />
            <span>
              <span className="block font-bold text-heading">Tetap terima pesanan saat stok habis</span>
              <span className="text-sm text-muted">Untuk barang yang bisa dibuat dulu. Kalau tidak dicentang, barang habis tampil &quot;Habis&quot; dan tidak bisa dipesan.</span>
            </span>
          </label>
        </section>
      )}

      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center lg:p-6">
        <label className="flex flex-1 cursor-pointer items-start gap-3">
          <input type="checkbox" name="published" defaultChecked={shop ? shop.published : true} className="mt-1 h-5 w-5 accent-brand" />
          <span>
            <span className="block font-bold text-heading">Tayangkan etalase</span>
            <span className="text-sm text-muted">Bisa dilihat siapa saja lewat link, dan tampil di Etalase Bisnis Member EClub.</span>
          </span>
        </label>
        <SubmitButton className="btn-primary sm:w-48">{shop ? "Simpan perubahan" : "Buat etalase"}</SubmitButton>
      </section>
      <FormMessage state={state} />
    </form>
  );
}
