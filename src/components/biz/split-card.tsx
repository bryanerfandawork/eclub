"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, HandCoins, Info, Loader2, Save } from "lucide-react";
import { applySplit, saveSplit } from "@/app/actions/bisnis-terhubung";
import { SPLIT_HINT, SPLIT_NOTE, type SplitRow } from "@/lib/biz-connect";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
type Opt = { id: string; label: string };

/**
 * Usulan pembagian laba (zakat & berbagi, dana darurat, kebutuhan harian, mimpi, modal usaha).
 * Persen bisa diubah; nominal ikut. Sekali klik → catatan transfer/pengeluaran di Keuangan (+ tabungan mimpi).
 */
export function SplitCard({ base, rows: initial, period, from, personal, dreams, defaultFrom, managed }: { base: number; rows: SplitRow[]; period: string; from: Opt[]; personal: Opt[]; dreams: Opt[]; defaultFrom: string | null; managed: boolean }) {
  const [rows, setRows] = useState(initial);
  const [amt, setAmt] = useState<Record<number, number | undefined>>({});
  const [target, setTarget] = useState<Record<number, string>>(() => Object.fromEntries(initial.map((r, i) => [i, r.key === "usaha" ? "keep" : r.key === "zakat" ? "pay" : (personal[0]?.id ?? "keep")])));
  const [dream, setDream] = useState(dreams[0]?.id ?? "");
  const [src, setSrc] = useState(defaultFrom && from.some((f) => f.id === defaultFrom) ? defaultFrom : (from[0]?.id ?? ""));
  const [msg, setMsg] = useState<{ error?: string; message?: string }>({});
  const [busy, start] = useTransition();
  const total = rows.reduce((n, r) => n + r.pct, 0);
  const amounts = useMemo(() => rows.map((r, i) => amt[i] ?? Math.round((Math.max(0, base) * r.pct) / 100)), [rows, amt, base]);
  const setPct = (i: number, v: string) => {
    setRows((x) => x.map((r, j) => (j === i ? { ...r, pct: Math.max(0, Math.min(100, Number(v.replace(",", ".")) || 0)) } : r)));
    setAmt((a) => ({ ...a, [i]: undefined }));
  };

  if (managed)
    return (
      <section id="bagi-laba" className="card p-5">
        <h2 className="flex items-center gap-2 font-bold text-heading"><HandCoins className="h-4 w-4 text-gold" /> Pembagian laba</h2>
        <p className="mt-2 text-sm text-muted">Bisnis ini Anda kelola untuk orang lain, jadi labanya milik pemilik. Gaji atau bagi hasil yang Anda terima cukup dicatat sebagai pemasukan di Keuangan pribadi.</p>
      </section>
    );

  return (
    <section id="bagi-laba" className="card p-5">
      <h2 className="flex items-center gap-2 font-bold text-heading"><HandCoins className="h-4 w-4 text-gold" /> Usulan pembagian laba · {period}</h2>
      <p className="mt-1 text-sm text-muted">Dari laba setelah perkiraan pajak <b className="text-heading">{rp(Math.max(0, base))}</b>. Ubah persennya sesuai kebutuhan.</p>
      {base <= 0 ? (
        <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-muted">Belum ada laba untuk dibagi di periode ini. Tetap semangat, catat terus penjualan dan biaya supaya angkanya akurat.</p>
      ) : (
        <>
          <ul className="mt-3 space-y-2">
            {rows.map((r, i) => (
              <li key={r.key + i} className="rounded-xl bg-paper p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 text-sm font-semibold text-heading">{r.label}</span>
                  <span className="flex items-center gap-1 text-sm"><input value={String(r.pct)} onChange={(e) => setPct(i, e.target.value)} inputMode="decimal" className="input w-16 bg-white py-1 text-right" aria-label={`Persen ${r.label}`} />%</span>
                  <input value={amounts[i] ? amounts[i].toLocaleString("id-ID") : ""} onChange={(e) => setAmt((a) => ({ ...a, [i]: Number(e.target.value.replace(/\D/g, "")) || 0 }))} inputMode="numeric" className="input w-32 bg-white py-1 text-right font-bold" aria-label={`Nominal ${r.label}`} />
                </div>
                <p className="mt-1 text-[11px] text-muted">{r.key === "zakat" && !/zakat/i.test(r.label) ? "Sisihkan sebagian laba untuk berbagi, sesuai kemampuan." : SPLIT_HINT[r.key]}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <select value={target[i] ?? "keep"} onChange={(e) => setTarget((t) => ({ ...t, [i]: e.target.value }))} className="input w-auto bg-white py-1 text-xs">
                    <option value="keep">Biarkan di kas usaha</option>
                    <option value="pay">Langsung dibayarkan (catat pengeluaran)</option>
                    {personal.map((p) => <option key={p.id} value={p.id}>Pindah ke {p.label}</option>)}
                  </select>
                  {r.key === "mimpi" && dreams.length > 0 && target[i] !== "keep" && target[i] !== "pay" && (
                    <select value={dream} onChange={(e) => setDream(e.target.value)} className="input w-auto bg-white py-1 text-xs">
                      {dreams.map((d) => <option key={d.id} value={d.id}>Untuk mimpi: {d.label}</option>)}
                    </select>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className={`mt-2 text-xs font-semibold ${Math.abs(total - 100) < 0.01 ? "text-success" : "text-danger"}`}>Total {Math.round(total * 10) / 10}%{Math.abs(total - 100) < 0.01 ? " ✓" : " (sebaiknya 100%)"}</p>
          {from.length > 0 && (
            <label className="mt-3 block text-xs">Uang diambil dari
              <select value={src} onChange={(e) => setSrc(e.target.value)} className="input mt-1">{from.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
            </label>
          )}
          {(msg.error || msg.message) && <p className={`mt-3 rounded-xl px-3 py-2 text-sm ${msg.error ? "bg-danger/8 text-danger" : "bg-success/10 text-success"}`}>{msg.error ?? msg.message}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !src}
              onClick={() =>
                start(async () => {
                  const res = await applySplit({ from: src, period, rows: rows.map((r, i) => ({ key: r.key, label: r.label, amount: amounts[i], target: target[i] ?? "keep", dreamId: r.key === "mimpi" ? dream : null })) }).catch(() => ({ error: "Gagal. Coba lagi." }));
                  setMsg(res);
                })
              }
              className="btn-primary"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Buat catatan di Keuangan
            </button>
            <button type="button" disabled={busy} onClick={() => start(async () => setMsg((await saveSplit(rows).catch(() => ({ error: "Gagal." }))).error ? { error: "Gagal menyimpan persen." } : { message: "Persen tersimpan ✓ Dipakai lagi bulan depan." }))} className="btn-ghost text-sm">
              <Save className="h-4 w-4" /> Simpan persen
            </button>
          </div>
        </>
      )}
      <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {SPLIT_NOTE} Catatan yang dibuat bisa diubah atau dihapus di Keuangan › Riwayat.</p>
    </section>
  );
}
