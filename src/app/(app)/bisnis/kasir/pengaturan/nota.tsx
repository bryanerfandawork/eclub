"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, RotateCcw } from "lucide-react";
import { savePosSettings } from "@/app/actions/pos";
import { ReceiptActions, ReceiptPreview } from "@/components/shop/receipt-actions";
import { toast } from "@/components/toast";
import { receiptOf, receiptShop } from "@/lib/receipt";
import type { PosSettings } from "@/lib/shift";

type Shop = { name: string; logo: string | null; address: string | null; wa: string | null };
type Nota = Required<Omit<PosSettings, "require_shift" | "shift_grace">>;

const fill = (p: PosSettings): Nota => ({
  paper: p.paper === 80 ? 80 : 58,
  footer: p.footer ?? "",
  info: p.info ?? "",
  logo: p.logo !== false,
  logo_size: p.logo_size ?? "m",
  logo_look: p.logo_look ?? "clean",
  style: p.style ?? "rapi",
  name_size: p.name_size ?? "l",
  name: p.name ?? "",
  tagline: p.tagline ?? "",
  address: p.address ?? "",
  show_address: p.show_address !== false,
  show_wa: p.show_wa !== false,
  show_cashier: p.show_cashier !== false,
  show_buyer: p.show_buyer !== false,
});

function Pick<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="label">{label}</p>
      <div className="flex gap-1 rounded-2xl bg-paper p-1">
        {options.map(([k, t]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`flex-1 rounded-xl px-2 py-2 text-sm font-semibold ${value === k ? "bg-white text-heading shadow-soft" : "text-muted"}`}>{t}</button>)}
      </div>
    </div>
  );
}

/** Pemilik mengatur desain dan tulisan nota. Contohnya langsung berubah saat diatur. */
export function NotaForm({ pos, shop }: { pos: PosSettings; shop: Shop }) {
  const [v, setV] = useState<Nota>(() => fill(pos));
  const [saved, setSaved] = useState(() => JSON.stringify(fill(pos)));
  const [view, setView] = useState<"thermal" | "wa">("thermal");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const set = (x: Partial<Nota>) => setV((o) => ({ ...o, ...x }));
  const dirty = JSON.stringify(v) !== saved;
  const sample = receiptOf(
    { code: "CONTOH", at: "2026-12-25T03:30:00Z", status: "done", cashier: "Sari", shift: null, name: "Ibu Ani", member_no: null, items: [{ name: "Kopi susu", price: 15000, qty: 2 }, { name: "Roti bakar cokelat keju", price: 18000, qty: 1 }], subtotal: 48000, discount_pct: 0, discount: 0, extra: 0, total: 48000, pays: [{ name: "Tunai", kind: "cash", amount: 48000 }], paid: 50000, left: 0 },
    receiptShop({ name: shop.name, whatsapp: shop.wa, address: shop.address, logo_url: shop.logo, pos: v }, { tz: "Asia/Jakarta", label: "WIB" }, null),
  );
  const save = () => start(async () => { setErr(""); const now = JSON.stringify(v); const r = await savePosSettings(v); if (r.error) return setErr(r.error); setSaved(now); toast("Nota tersimpan ✓"); });
  const check = (k: "logo" | "show_address" | "show_wa" | "show_cashier" | "show_buyer", t: string, off = false) => (
    <label className={`flex items-center gap-2 text-sm ${off ? "text-muted" : "text-heading"}`}><input type="checkbox" checked={v[k] && !off} disabled={off} onChange={(e) => set({ [k]: e.target.checked })} className="h-5 w-5" /> {t}</label>
  );
  return (
    <section id="nota" className="card mt-5 scroll-mt-20 p-5">
      <h2 className="text-lg font-bold text-heading">Desain nota</h2>
      <p className="text-sm text-muted">Berlaku untuk nota cetak dan nota WhatsApp. Contohnya langsung berubah.</p>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-heading">Tampilan</h3>
            <Pick label="Gaya" value={v.style} options={[["rapi", "Rapi"], ["tegas", "Tegas"], ["polos", "Polos"]]} onChange={(style) => set({ style })} />
            <Pick label="Nama toko" value={v.name_size} options={[["l", "Besar"], ["m", "Sedang"]]} onChange={(name_size) => set({ name_size })} />
            {shop.logo && v.logo && (
              <>
                <Pick label="Ukuran logo" value={v.logo_size} options={[["s", "Kecil"], ["m", "Sedang"], ["l", "Besar"]]} onChange={(logo_size) => set({ logo_size })} />
                <Pick label="Logo saat dicetak" value={v.logo_look} options={[["clean", "Tanpa latar"], ["full", "Apa adanya"]]} onChange={(logo_look) => set({ logo_look })} />
              </>
            )}
            <Pick label="Lebar kertas printer" value={v.paper} options={[[58, "58 mm"], [80, "80 mm"]]} onChange={(paper) => set({ paper })} />
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-heading">Tulisan</h3>
            <label className="block text-xs text-muted">Nama di nota<input value={v.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} className="input" placeholder={shop.name} /></label>
            <label className="block text-xs text-muted">Slogan (opsional)<input value={v.tagline} onChange={(e) => set({ tagline: e.target.value })} maxLength={80} className="input" placeholder="mis. Segar setiap hari" /></label>
            {v.show_address && <label className="block text-xs text-muted">Alamat di nota (boleh versi pendek)<textarea value={v.address} onChange={(e) => set({ address: e.target.value })} maxLength={200} rows={2} className="input" placeholder={shop.address ?? "Alamat toko"} /></label>}
            <label className="block text-xs text-muted">Ucapan penutup<textarea value={v.footer} onChange={(e) => set({ footer: e.target.value })} maxLength={200} rows={2} className="input" placeholder={"Terima kasih sudah berbelanja!\nSampai jumpa lagi"} /></label>
            <label className="block text-xs text-muted">Info tambahan (opsional)<textarea value={v.info} onChange={(e) => set({ info: e.target.value })} maxLength={300} rows={2} className="input" placeholder={"IG @tokosaya\nTukar barang maksimal 3 hari"} /></label>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-heading">Yang ditampilkan</h3>
            <div className="grid grid-cols-2 gap-2">
              {check("logo", "Logo", !shop.logo)}
              {check("show_address", "Alamat")}
              {check("show_wa", "Nomor WhatsApp")}
              {check("show_cashier", "Nama kasir")}
              {check("show_buyer", "Nama pelanggan")}
            </div>
            {!shop.logo && <p className="text-xs text-muted">Belum ada logo. <Link href="/bisnis/toko" className="font-semibold text-brand">Pasang di Pengaturan toko</Link></p>}
          </div>
          {err && <p className="text-sm font-semibold text-danger">{err}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={busy || !dirty} onClick={save} className="btn-primary flex-1 disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />} {dirty ? "Simpan nota" : "Tersimpan"}</button>
            <button type="button" onClick={() => setV(fill({ paper: v.paper }))} className="btn-ghost"><RotateCcw className="h-4 w-4" /> Bawaan</button>
          </div>
        </div>
        <div className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          <Pick label="Contoh" value={view} options={[["thermal", "Hasil cetak"], ["wa", "Gambar WhatsApp"]]} onChange={setView} />
          <div className="rounded-2xl bg-paper p-4"><ReceiptPreview data={sample} paper={v.paper} thermal={view === "thermal"} /></div>
          <ReceiptActions data={sample} paper={v.paper} />
          <p className="text-xs text-muted">Sambungkan dulu printernya di Bluetooth HP atau tablet, lalu tekan Cetak nota dan pilih Printer yang sudah tersambung. Pakai Chrome versi terbaru di Android atau laptop. Di iPhone belum bisa langsung, jadi kirim nota lewat WhatsApp.</p>
        </div>
      </div>
    </section>
  );
}
