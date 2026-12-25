"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { saveConnect } from "@/app/actions/bisnis-terhubung";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { LINK_ROLES, type ShopLink } from "@/lib/biz-connect";

type Opt = { id: string; name: string; sub?: string };
type Pick = { id: string; label: string };

export function ConnectForm({ managed, auto, channels, acts, books, links, main, pockets, dreams, pocket, dream }: { managed: boolean; auto: boolean; channels: string[]; acts: Opt[]; books: Opt[]; links: ShopLink[]; main: string | null; pockets: Pick[]; dreams: Pick[]; pocket: string | null; dream: string | null }) {
  const [state, action] = useActionState(saveConnect, undefined);
  const [m, setM] = useState(managed);
  const linked = (kind: string, id: string) => links.find((l) => l.kind === kind && l.ref_id === id);
  const actLinks = (id: string) => links.filter((l) => l.kind === "activity" && l.ref_id === id);
  const [on, setOn] = useState<Set<string>>(() => new Set(acts.filter((a) => actLinks(a.id).length > 0 || a.id === main).map((a) => a.id)));
  const toggle = (id: string, v: boolean) => setOn((s) => { const n = new Set(s); if (v) n.add(id); else n.delete(id); return n; });
  return (
    <form action={action} className="space-y-5">
      <section className={`card p-5 ${m ? "border-gold" : ""}`}>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="managed_only" checked={m} onChange={(e) => setM(e.target.checked)} className="mt-1 h-5 w-5 accent-brand" />
          <span>
            <span className="block font-bold text-heading">Saya hanya mengelola bisnis ini</span>
            <span className="block text-sm text-muted">Pilih ini bila bisnisnya milik orang lain (Anda manajer/pengelola). Uang di buku bisnis, stok, katalog, dan gaji karyawan <b>tidak dihitung</b> sebagai kekayaan bersih Anda. Yang masuk ke kekayaan Anda hanya gaji atau bagi hasil yang Anda terima ke kantong pribadi.</span>
          </span>
        </label>
      </section>

      <section className="card p-5">
        <h2 className="font-bold text-heading">Uang & mimpi</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label text-xs" htmlFor="pocket_id">Uang pesanan & kasir masuk ke</label>
            <select id="pocket_id" name="pocket_id" defaultValue={pocket ?? pockets[0]?.id ?? ""} className="input">
              {pockets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label text-xs" htmlFor="dream_id">Mimpi yang didukung usaha ini</label>
            <select id="dream_id" name="dream_id" defaultValue={dream ?? ""} className="input">
              <option value="">Belum dipilih</option>
              {dreams.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold text-heading">Aktivitas yang mengerjakan bisnis ini</h2>
        <p className="mt-1 text-sm text-muted">Centang Aktivitasnya, lalu pilih perannya. Satu Aktivitas boleh punya beberapa peran sekaligus (mis. Marketing + Gudang), dan boleh ketik peran sendiri. Peran <b>Produksi</b> otomatis dapat notifikasi stok menipis dan usulan tugas produksi.</p>
        {acts.length === 0 ? (
          <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-muted">Belum ada Aktivitas milik Anda. Buat dulu di menu Aktivitas (misal &quot;Tim Toko Kue&quot;), lalu kembali ke sini.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {acts.map((a) => {
              const ls = actLinks(a.id);
              const checked = on.has(a.id);
              const custom = ls.map((l) => l.label?.trim()).filter(Boolean).join(", ");
              return (
                <li key={a.id} className="py-2.5">
                  <label className="flex min-w-0 items-center gap-2 text-sm">
                    <input type="checkbox" name="act" value={a.id} checked={checked} onChange={(e) => toggle(a.id, e.target.checked)} className="h-4 w-4 accent-brand" />
                    <span className="truncate font-semibold text-heading">{a.name}</span>
                    {a.sub && <span className="text-xs text-muted">{a.sub}</span>}
                  </label>
                  {checked && (
                    <div className="mt-2 pl-6">
                      <div className="flex flex-wrap gap-1.5">
                        {LINK_ROLES.filter((r) => r.key !== "lainnya").map((r) => (
                          <label key={r.key} className="flex cursor-pointer items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs has-[:checked]:border-brand has-[:checked]:bg-brand/5 has-[:checked]:font-bold has-[:checked]:text-brand">
                            <input type="checkbox" name={`roles_${a.id}`} value={r.key} defaultChecked={ls.some((l) => l.role === r.key)} className="sr-only" />
                            {r.emoji} {r.label}
                          </label>
                        ))}
                      </div>
                      <input name={`custom_${a.id}`} defaultValue={custom} maxLength={200} placeholder="Peran lain, pisahkan koma (mis. Operasional, Konten)" className="input mt-2 py-1.5 text-sm" />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-bold text-heading">Buku keuangan bisnis ini</h2>
        <p className="mt-1 text-sm text-muted">Biaya dari semua buku yang dicentang (sewa, listrik, gaji, iklan) ikut dihitung di laporan laba bisnis. Buku dari kantong utama toko otomatis ikut.</p>
        {books.length === 0 ? (
          <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-muted">Belum ada buku usaha. Buat di Keuangan › Buku.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {books.map((b) => (
              <li key={b.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="book" value={b.id} defaultChecked={!!linked("book", b.id)} className="h-4 w-4 accent-brand" />
                  <span className="font-semibold text-heading">{b.name}</span>
                  {b.sub && <span className="text-xs text-muted">{b.sub}</span>}
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-bold text-heading">Otomatis & pemberitahuan</h2>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" name="auto_produce" defaultChecked={auto} className="mt-0.5 h-4 w-4 accent-brand" />
          <span><b className="text-heading">Usulan produksi otomatis</b><span className="block text-muted">Saat stok produk yang dibuat sendiri turun sampai batas minimum, EClub membuat usulan produksi dan memberi tahu tim produksi.</span></span>
        </label>
        <p className="mt-4 text-sm font-semibold text-heading">Kirim pemberitahuan bisnis lewat (selain lonceng):</p>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          {[
            { k: "push", l: "Notifikasi HP" },
            { k: "wa", l: "WhatsApp" },
            { k: "email", l: "Email" },
          ].map((c) => (
            <label key={c.k} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5">
              <input type="checkbox" name="ch" value={c.k} defaultChecked={channels.includes(c.k)} className="h-4 w-4 accent-brand" /> {c.l}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Untuk stok menipis, tugas produksi baru, konfirmasi hasil, dan pengingat tenggat produksi (3 hari, 1 hari, hari H). WhatsApp hanya ke yang mengizinkan pesan WA di Profil.</p>
      </section>

      <FormMessage state={state} />
      <SubmitButton>Simpan semua</SubmitButton>
    </form>
  );
}
