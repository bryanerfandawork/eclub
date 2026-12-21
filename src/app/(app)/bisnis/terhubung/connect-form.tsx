"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { saveConnect } from "@/app/actions/bisnis-terhubung";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { LINK_ROLES, type ShopLink } from "@/lib/biz-connect";

type Opt = { id: string; name: string; sub?: string };

export function ConnectForm({ managed, auto, channels, acts, books, links }: { managed: boolean; auto: boolean; channels: string[]; acts: Opt[]; books: Opt[]; links: ShopLink[] }) {
  const [state, action] = useActionState(saveConnect, undefined);
  const [m, setM] = useState(managed);
  const linked = (kind: string, id: string) => links.find((l) => l.kind === kind && l.ref_id === id);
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
        <h2 className="font-bold text-heading">Aktivitas yang mengerjakan bisnis ini</h2>
        <p className="mt-1 text-sm text-muted">Boleh lebih dari satu, misal tim Produksi, tim Marketing, tim Penjualan. Pilih jenis peran, lalu boleh ketik nama peran sendiri (mis. &quot;Tim Konten&quot;, &quot;Cabang Sleman&quot;). Jenis <b>Produksi</b> otomatis dapat notifikasi stok menipis dan usulan tugas produksi.</p>
        {acts.length === 0 ? (
          <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-muted">Belum ada Aktivitas milik Anda. Buat dulu di menu Aktivitas (misal &quot;Produksi Toko Kue&quot;), lalu kembali ke sini.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {acts.map((a) => {
              const l = linked("activity", a.id);
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                    <input type="checkbox" name="act" value={a.id} defaultChecked={!!l} className="h-4 w-4 accent-brand" />
                    <span className="truncate font-semibold text-heading">{a.name}</span>
                    {a.sub && <span className="text-xs text-muted">{a.sub}</span>}
                  </label>
                  <div className="flex w-full gap-2 sm:w-auto">
                    <select name={`role_${a.id}`} defaultValue={l?.role ?? "produksi"} className="input w-auto py-1.5 text-sm" aria-label="Jenis peran">
                      {LINK_ROLES.map((r) => <option key={r.key} value={r.key}>{r.emoji} {r.label}</option>)}
                    </select>
                    <input name={`label_${a.id}`} defaultValue={l?.label ?? ""} maxLength={40} placeholder="Nama peran sendiri (opsional)" className="input min-w-0 flex-1 py-1.5 text-sm sm:w-52" />
                  </div>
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
