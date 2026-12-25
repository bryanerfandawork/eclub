"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { saveShopInfo } from "@/app/actions/shop-profile";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { PROVINCES, REGENCIES } from "@/lib/regions";
import { CategoryOptions } from "@/components/shop/category-options";
import { categoryInfo } from "@/lib/shop";
import { AREA_ALL, ATTR_GROUPS, MAX_AREA, MAX_FAQ, shortRegency, type Faq, type ShopProfile } from "@/lib/shop-profile";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const chip = "cursor-pointer select-none rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold text-heading transition has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white";

/** Info lengkap toko: fasilitas, area layanan, kategori tambahan, tahun buka, telepon, tanya jawab. */
export function InfoForm({ profile, category, province }: { profile: ShopProfile; category: string; province: string }) {
  const [state, action] = useActionState(saveShopInfo, undefined);
  const [attrs, setAttrs] = useState(profile.attrs);
  const [cats, setCats] = useState(profile.cats.filter((c) => c !== category));
  const [area, setArea] = useState(profile.area);
  const [prov, setProv] = useState(province);
  const [faqs, setFaqs] = useState<Faq[]>(profile.faqs);
  const all = area.includes(AREA_ALL);
  const toggle = (l: string[], k: string) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]);
  const [y, m] = profile.opened.split("-");
  return (
    <form action={action} className="space-y-5">
      <section className="card p-5 lg:p-6">
        <h2 className="font-bold text-heading">Fasilitas & pembayaran</h2>
        <p className="mt-0.5 text-sm text-muted">Pilih yang benar-benar ada. Pembeli tidak perlu bertanya lagi.</p>
        <div className="mt-4 space-y-4">
          {ATTR_GROUPS.map((g) => (
            <div key={g.title}>
              <p className="label">{g.title}</p>
              <div className="flex flex-wrap gap-2">
                {g.items.map(([k, l]) => (
                  <label key={k} className={chip}><input type="checkbox" name="attrs" value={k} checked={attrs.includes(k)} onChange={() => setAttrs(toggle(attrs, k))} className="sr-only" />{l}</label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card space-y-3 p-5 lg:p-6">
        <div>
          <h2 className="font-bold text-heading">Area layanan</h2>
          <p className="mt-0.5 text-sm text-muted">Kota yang bisa Anda antar atau datangi. Cocok untuk usaha rumahan dan jasa panggilan.</p>
        </div>
        <input type="hidden" name="area" value={JSON.stringify(area)} />
        <label className="flex items-center gap-2 text-sm font-semibold text-heading"><input type="checkbox" checked={all} onChange={(e) => setArea(e.target.checked ? [AREA_ALL] : [])} className="h-4 w-4 accent-brand" /> Seluruh Indonesia (kirim paket / online)</label>
        {!all && (
          <>
            {area.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {area.map((c) => <button key={c} type="button" onClick={() => setArea(area.filter((x) => x !== c))} className="flex items-center gap-1 rounded-full bg-brand/10 px-3 py-1 text-sm font-semibold text-brand">{shortRegency(c)} <X className="h-3.5 w-3.5" /></button>)}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <select aria-label="Provinsi area layanan" value={prov} onChange={(e) => setProv(e.target.value)} className="input">
                <option value="">Pilih provinsi</option>
                {PROVINCES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
              </select>
              <select aria-label="Tambah kota layanan" value="" disabled={!prov || area.length >= MAX_AREA} onChange={(e) => e.target.value && setArea([...new Set([...area, e.target.value])])} className="input disabled:opacity-50">
                <option value="">{area.length >= MAX_AREA ? `Sudah ${MAX_AREA} kota` : "+ Tambah kota / kabupaten"}</option>
                {REGENCIES.filter((r) => r[1] === prov && !area.includes(r[0])).map(([c, , n]) => <option key={c} value={c}>{n}</option>)}
              </select>
            </div>
          </>
        )}
      </section>

      <section className="card space-y-4 p-5 lg:p-6">
        <h2 className="font-bold text-heading">Tentang usaha</h2>
        <div>
          <p className="label">Kategori tambahan (paling banyak 3)</p>
          {cats.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {cats.map((k) => (
                <button key={k} type="button" onClick={() => setCats(toggle(cats, k))} aria-label={`Hapus ${categoryInfo(k).label}`} className="flex items-center gap-1 rounded-full bg-brand/10 px-3 py-1 text-sm font-semibold text-brand">{categoryInfo(k).emoji} {categoryInfo(k).label} <X className="h-3.5 w-3.5" /><input type="hidden" name="cats" value={k} /></button>
              ))}
            </div>
          )}
          <select aria-label="Tambah kategori" value="" disabled={cats.length >= 3} onChange={(e) => e.target.value && setCats([...cats, e.target.value])} className="input disabled:opacity-50">
            <option value="">{cats.length >= 3 ? "Sudah 3 kategori" : "+ Tambah kategori"}</option>
            <CategoryOptions skip={[category, "lainnya", ...cats]} />
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="label">Buka sejak</p>
            <div className="flex gap-2">
              <select name="opened_month" aria-label="Bulan buka" defaultValue={m ?? ""} className="input">
                <option value="">Bulan</option>
                {MONTHS.map((n, i) => <option key={n} value={String(i + 1).padStart(2, "0")}>{n}</option>)}
              </select>
              <input name="opened_year" aria-label="Tahun buka" inputMode="numeric" maxLength={4} defaultValue={y ?? ""} placeholder="Tahun" className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="phone">Telepon toko (bila beda dari WhatsApp)</label>
            <input id="phone" name="phone" inputMode="tel" maxLength={20} defaultValue={profile.phone} placeholder="0274 123456" className="input" />
          </div>
        </div>
      </section>

      <section className="card space-y-3 p-5 lg:p-6">
        <div>
          <h2 className="font-bold text-heading">Tanya jawab</h2>
          <p className="mt-0.5 text-sm text-muted">Tulis pertanyaan yang paling sering masuk ke WhatsApp Anda. Cukup dijawab sekali di sini.</p>
        </div>
        <input type="hidden" name="faqs" value={JSON.stringify(faqs)} />
        {faqs.map((x, i) => (
          <div key={i} className="rounded-xl border border-line p-3">
            <div className="flex gap-2">
              <input aria-label="Pertanyaan" value={x.q} maxLength={120} onChange={(e) => setFaqs(faqs.map((y2, k) => (k === i ? { ...y2, q: e.target.value } : y2)))} placeholder="mis. Bisa kirim hari yang sama?" className="input font-semibold" />
              <button type="button" onClick={() => setFaqs(faqs.filter((_, k) => k !== i))} aria-label="Hapus pertanyaan" className="px-2 text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button>
            </div>
            <textarea aria-label="Jawaban" value={x.a} rows={2} maxLength={500} onChange={(e) => setFaqs(faqs.map((y2, k) => (k === i ? { ...y2, a: e.target.value } : y2)))} placeholder="Jawabannya" className="input mt-2" />
          </div>
        ))}
        {faqs.length < MAX_FAQ && <button type="button" onClick={() => setFaqs([...faqs, { q: "", a: "" }])} className="flex items-center gap-1.5 text-sm font-semibold text-brand"><Plus className="h-4 w-4" /> Tambah pertanyaan</button>}
      </section>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full sm:w-56">Simpan info toko</SubmitButton>
    </form>
  );
}
