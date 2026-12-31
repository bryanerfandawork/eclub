"use client";

import { Info } from "@/components/info";
import { useMemo, useState } from "react";
import { useActionState } from "@/lib/action-state";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { ArrowRight, Lock, Plus, Trash2 } from "lucide-react";
import { addDaily } from "@/app/actions/growth";
import { saveTarget } from "@/app/actions/target";
import type { DailyTarget } from "@/lib/target-server";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/app/actions/auth";

export type DreamLite = { id: string; title: string; target: number; saved: number; date: string };
/** pid = produk Bisnisku: progresnya dihitung dari Kasir. */
export type ProductLite = { id: string; pid: string | null; name: string; hpp: number; price: number };
export type SourceLite = { key: string; label: string };
type Row = { pid: string | null; name: string; hpp: number; price: number };

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const num = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;
const fmt = (n: number) => (n ? n.toLocaleString("id-ID") : "");

function jakartaToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

type Place = { id: string; name: string; solo: boolean };
/** Isian awal dari Peta Income atau halaman mimpi. */
export type Start = { kind: "sell" | "money"; name: string; amount: number; dreamId: string | null };

/** Setelah tersimpan: isian ditutup dan daftar target tampil dari atas. */
function useSaveTarget() {
  const router = useRouter();
  return useActionState<FormState, FormData>(async (p: FormState, f: FormData) => {
    const r = await saveTarget(p, f);
    if (r?.message) {
      toast(r.message);
      router.replace("/target");
    }
    return r;
  }, {});
}

/** Buat atau ubah satu target. Dua pilihan: jualan per hari, atau uang masuk per bulan (untuk yang tidak berjualan). */
export function TargetMaker(p: { start: Start; edit: DailyTarget | null; /** Paket penuh: target ini yang diganti. */ replace: DailyTarget | null; allDreams: { id: string; title: string }[]; sources: SourceLite[]; dreams: DreamLite[]; products: ProductLite[]; profitPerDay: number | null; places: Place[]; autoAllowed: boolean }) {
  const [kind, setKind] = useState(p.start.kind);
  const target = p.edit ?? p.replace;
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Jenis target">
        {(
          [
            ["sell", "🛒", "Jualan", "Jual berapa per hari"],
            ["money", "💰", "Uang masuk", "Gaji, sampingan, usaha"],
          ] as const
        ).map(([k, e, l, d]) => (
          <button key={k} type="button" data-no-busy aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-2xl border p-3 text-left text-sm transition ${kind === k ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-line bg-card"}`}>
            <b className="block text-heading">{e} {l}</b>
            <span className="text-xs text-muted">{d}</span>
          </button>
        ))}
      </div>
      {p.replace && !p.edit && (
        <p className="mb-4 rounded-xl border border-gold/50 bg-gold-soft/60 p-3 text-xs text-heading">
          Paket Gratis memakai 1 target. Bila disimpan, target <b>{p.replace.product}</b> diganti dengan yang baru.{" "}
          <Link href="/fitur-plus" className="font-semibold text-brand underline">Mau beberapa target? Lihat Plus</Link>
        </p>
      )}
      {kind === "money" ? <MoneyForm start={p.start} current={target} fresh={!p.edit} dreams={p.allDreams} sources={p.sources} /> : <TargetPlanner dreams={p.dreams} products={p.products} profitPerDay={p.profitPerDay} current={target} editing={!!p.edit} startDream={p.start.dreamId} places={p.places} autoAllowed={p.autoAllowed} />}
    </>
  );
}

function MoneyForm({ start, current, fresh, dreams, sources }: { start: Start; current: DailyTarget | null; fresh: boolean; dreams: { id: string; title: string }[]; sources: SourceLite[] }) {
  const [state, action] = useSaveTarget();
  const [amount, setAmount] = useState(start.amount);
  const [dreamId, setDreamId] = useState(start.dreamId ?? "");
  const old = fresh ? null : current;
  return (
    <form action={action} className="card space-y-4 p-5">
      <input type="hidden" name="kind" value="money" />
      <input type="hidden" name="id" value={current?.id ?? ""} />
      <input type="hidden" name="dream_title" value={dreams.find((d) => d.id === dreamId)?.title ?? ""} />
      <label className="block">
        <span className="label">Nama target</span>
        <input name="product" required maxLength={80} className="input" defaultValue={start.name} placeholder="Misal: Uang sampingan" />
      </label>
      <label className="block">
        <span className="label">Uang masuk per bulan</span>
        <span className="relative block">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted">Rp</span>
          <input name="amount" required inputMode="numeric" className="input pl-9 text-lg font-bold" value={fmt(amount)} onChange={(e) => setAmount(num(e.target.value))} placeholder="1.500.000" />
        </span>
        {amount > 0 && <span className="mt-1 block text-xs text-muted">Kira-kira {rp(Math.ceil(amount / 30))} per hari.</span>}
      </label>
      <label className="block">
        <span className="label">Uang mana yang dihitung?<Info title="Uang mana yang dihitung?">Pilih Semua uang masuk pribadi bila targetnya untuk seluruh penghasilan. Pilih satu jenis saja, misalnya sampingan, supaya gaji tidak ikut terhitung. Pilih usaha bila targetnya uang masuk usaha.</Info></span>
        <select name="source" className="input" defaultValue={old?.source ?? "personal"}>
          {sources.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-muted">Terisi sendiri setiap Anda mencatat uang masuk di Keuangan.</span>
      </label>
      {dreams.length > 0 && (
        <label className="block">
          <span className="label">Untuk mimpi apa? (boleh kosong)</span>
          <select name="dream_id" className="input" value={dreamId} onChange={(e) => setDreamId(e.target.value)}>
            <option value="">Tidak dihubungkan</option>
            {dreams.map((d) => (
              <option key={d.id} value={d.id}>{d.title}</option>
            ))}
          </select>
        </label>
      )}
      {state?.message ? <p className="text-sm font-semibold text-success">{state.message}</p> : <SubmitButton className="btn-primary w-full">Simpan target</SubmitButton>}
      {state?.error && <p className="text-xs text-danger">{state.error}</p>}
    </form>
  );
}

function TargetPlanner({
  dreams,
  products,
  profitPerDay,
  current,
  editing,
  startDream,
  places,
  autoAllowed,
}: {
  dreams: DreamLite[];
  products: ProductLite[];
  profitPerDay: number | null;
  current: DailyTarget | null;
  editing: boolean;
  startDream: string | null;
  places: Place[];
  autoAllowed: boolean;
}) {
  const [dreamId, setDreamId] = useState(dreams.find((d) => d.id === startDream)?.id ?? dreams[0]?.id ?? "manual");
  const [manual, setManual] = useState({ title: "Umroh 2 orang", target: 60_000_000, years: 5 });
  const [rows, setRows] = useState<Row[]>(() => {
    // Mengubah target: mulai dari produknya sendiri. Baru: 3 produk pertama.
    const own = editing && current?.kind === "sell" ? (products.find((p) => (current.product_id ? p.pid === current.product_id : p.name === current.product)) ?? { pid: null, name: current.product, hpp: 0, price: current.price }) : null;
    const from = own ? [own] : products.slice(0, 3);
    return from.length ? from.map((p) => ({ pid: p.pid, name: p.name, hpp: p.hpp, price: p.price })) : [{ pid: null, name: "Keripik", hpp: 0, price: 5000 }];
  });
  // Produk yang dipilih, dan jumlah per hari bila member menulisnya sendiri.
  const [pick, setPick] = useState<number | null>(null);
  const [own, setOwn] = useState<string | null>(editing && current?.kind === "sell" ? String(current.units) : null);
  const [state, action] = useActionState<FormState, FormData>(addDaily, {});
  const [tState, tAction] = useSaveTarget();
  const [auto, setAuto] = useState(autoAllowed && editing && !!current?.repeat_id);

  const dream = dreams.find((d) => d.id === dreamId);
  const calc = useMemo(() => {
    const today = new Date(jakartaToday() + "T00:00:00Z").getTime();
    let remaining: number, days: number, title: string;
    if (dream) {
      remaining = Math.max(0, dream.target - dream.saved);
      days = Math.max(1, Math.round((new Date(dream.date + "T00:00:00Z").getTime() - today) / 86_400_000));
      title = dream.title;
    } else {
      remaining = manual.target;
      days = Math.max(1, Math.round(manual.years * 365));
      title = manual.title;
    }
    const perDay = Math.ceil(remaining / days);
    const items = rows
      .map((r, row) => ({ ...r, row }))
      .filter((r) => r.price > 0)
      .map((r) => {
        const assumed = r.hpp <= 0;
        const profit = assumed ? r.price : r.price - r.hpp;
        return { ...r, assumed, profit, units: profit > 0 ? Math.ceil(perDay / profit) : null };
      });
    return { remaining, days, perDay, perMonth: perDay * 30, title, items };
  }, [dream, manual, rows]);

  const able = calc.items.filter((i) => i.units);
  const best = able.find((i) => i.row === pick) ?? [...able].sort((a, b) => (a.units ?? 0) - (b.units ?? 0))[0];
  const units = own === null ? (best?.units ?? 0) : Number(own) || 0;
  const setRow = (i: number, p: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));

  return (
    <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
      <div className="space-y-5 lg:col-span-3">
        <section className="card p-5 lg:p-6">
          <p className="eyebrow">Langkah 1</p>
          <h2 className="mt-1 font-bold text-heading">Mimpi apa yang ingin Anda wujudkan?</h2>
          <div className="mt-4 space-y-2">
            {dreams.map((d) => (
              <label key={d.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${dreamId === d.id ? "border-brand bg-brand/5" : "border-line hover:bg-paper"}`}>
                <input type="radio" name="dream" checked={dreamId === d.id} onChange={() => setDreamId(d.id)} className="accent-brand" />
                <span className="flex-1 text-sm">
                  <b className="block text-heading">{d.title}</b>
                  <span className="text-muted">
                    {rp(d.target)} · target {new Date(d.date + "T00:00:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" })}
                  </span>
                </span>
              </label>
            ))}
            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${dreamId === "manual" ? "border-brand bg-brand/5" : "border-line hover:bg-paper"}`}>
              <input type="radio" name="dream" checked={dreamId === "manual"} onChange={() => setDreamId("manual")} className="mt-1 accent-brand" />
              <span className="flex-1 text-sm">
                <b className="block text-heading">{dreams.length ? "Coba hitung mimpi lain" : "Tulis mimpi Anda"}</b>
                {dreamId === "manual" && (
                  <span className="mt-2 grid gap-2 sm:grid-cols-3">
                    <input className="input sm:col-span-3" value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} placeholder="Misal: Umroh 2 orang" />
                    <span className="relative sm:col-span-2">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted">Rp</span>
                      <input inputMode="numeric" className="input pl-9" value={fmt(manual.target)} onChange={(e) => setManual({ ...manual, target: num(e.target.value) })} />
                    </span>
                    <select className="input" value={manual.years} onChange={(e) => setManual({ ...manual, years: Number(e.target.value) })}>
                      {[0.5, 1, 2, 3, 4, 5, 7, 10].map((y) => (
                        <option key={y} value={y}>
                          {y < 1 ? "6 bulan" : `${y} tahun`}
                        </option>
                      ))}
                    </select>
                  </span>
                )}
              </span>
            </label>
          </div>
          {dreamId === "manual" && (
            <Link href="/goals/baru" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand">
              Simpan sebagai mimpi <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </section>

        <section className="card p-5 lg:p-6">
          <p className="eyebrow">Langkah 2</p>
          <h2 className="mt-1 font-bold text-heading">Produk apa yang Anda jual?<Info>Isi modal (HPP) agar hasilnya akurat. Belum tahu HPP? Hitung di Kalkulator HPP. Yang muncul hanya produk dari usaha milik Anda. Ada usaha yang hanya Anda kelola tetapi masih muncul? Buka Bisnisku, Bisnis terhubung, lalu nyalakan &quot;Saya hanya mengelola&quot;.</Info></h2>
          <div className="mt-4 space-y-2">
            <div className="hidden grid-cols-[1fr_120px_120px_36px] gap-2 px-1 text-[11px] font-semibold text-muted sm:grid">
              <span>Produk</span>
              <span>Modal / pcs</span>
              <span>Harga jual</span>
              <span />
            </div>
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-xl bg-paper p-2 sm:grid-cols-[1fr_120px_120px_36px] sm:bg-transparent sm:p-0">
                <input className="input col-span-2 sm:col-span-1" value={r.name} onChange={(e) => setRow(i, { name: e.target.value, pid: null })} placeholder="Nama produk" />
                <input inputMode="numeric" className="input" value={fmt(r.hpp)} onChange={(e) => setRow(i, { hpp: num(e.target.value) })} placeholder="Modal" />
                <input inputMode="numeric" className="input" value={fmt(r.price)} onChange={(e) => setRow(i, { price: num(e.target.value) })} placeholder="Harga jual" />
                <button type="button" onClick={() => { setPick(null); setRows(rows.filter((_, j) => j !== i)); }} className="col-span-2 grid h-9 place-items-center rounded-lg text-muted hover:text-danger sm:col-span-1" aria-label="Hapus">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            <button type="button" onClick={() => setRows([...rows, { pid: null, name: "", hpp: 0, price: 0 }])} className="flex items-center gap-1 font-semibold text-brand/80 hover:text-brand">
              <Plus className="h-4 w-4" /> Tambah produk
            </button>
            {products
              .filter((p) => !rows.some((r) => r.name === p.name))
              .slice(0, 4)
              .map((p) => (
                <button key={p.id} type="button" onClick={() => setRows([...rows, { pid: p.pid, name: p.name, hpp: p.hpp, price: p.price }])} className="rounded-full border border-line px-3 py-1 text-xs font-semibold hover:border-gold">
                  + {p.name}
                </button>
              ))}
            <Link href="/keuangan/hpp" className="ml-auto text-xs font-semibold text-muted hover:text-heading">
              🧮 Kalkulator HPP
            </Link>
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:col-span-2">
        <section className="relative overflow-hidden rounded-2xl bg-brand p-6 text-white shadow-lift">
          <div className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-gold/25 blur-3xl" />
          <p className="text-xs font-semibold text-gold">Untuk “{calc.title || "mimpi Anda"}”</p>
          <p className="mt-2 text-sm text-white/70">Anda perlu menyisihkan</p>
          <p className="text-4xl font-bold tracking-tight">
            {rp(calc.perDay)}
            <span className="text-base font-medium text-white/70">/hari</span>
          </p>
          <p className="mt-1 text-xs text-white/60">
            ≈ {rp(calc.perMonth)}/bulan · sisa {rp(calc.remaining)} dalam {calc.days.toLocaleString("id-ID")} hari
          </p>
          {calc.items.length > 0 && (
            <div className="mt-5 space-y-2 border-t border-white/15 pt-4">
              <p className="text-sm text-white/70">Artinya, setiap hari jual salah satu. Ketuk yang mau dijadikan target:</p>
              {calc.items.map((it, i) => (
                <button key={i} type="button" data-no-busy disabled={!it.units} aria-pressed={best?.row === it.row} onClick={() => { setPick(it.row); setOwn(null); }} className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left ${best?.row === it.row ? "bg-white/20 ring-2 ring-gold" : "bg-white/10"}`}>
                  <span className="text-sm">
                    <b>{it.name || "Produk"}</b>
                    <span className="block text-[11px] text-white/60">
                      untung {rp(it.profit)}/pcs{it.assumed ? " (modal belum diisi)" : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <b className="text-2xl text-gold">{it.units ?? "–"}</b>
                    <span className="block text-[11px] text-white/60">pcs/hari</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          {profitPerDay !== null && (
            <p className="mt-4 rounded-xl bg-white/10 p-3 text-xs text-white/80">
              Dari catatan Keuangan, laba kas usaha Anda 30 hari terakhir rata-rata <b className="text-white">{rp(profitPerDay)}/hari</b>.{" "}
              {profitPerDay >= calc.perDay ? "Sudah cukup! Tinggal disiplin menyisihkan setiap hari. 💪" : `Masih kurang ${rp(calc.perDay - profitPerDay)}/hari. Yuk tingkatkan penjualan.`}
            </p>
          )}
        </section>
        {best?.units && (
          <form action={tAction} className="card space-y-3 p-4">
            <input type="hidden" name="product" value={best.name || "produk"} />
            <input type="hidden" name="kind" value="sell" />
            <input type="hidden" name="id" value={current?.id ?? ""} />
            <input type="hidden" name="product_id" value={best.pid ?? ""} />
            <input type="hidden" name="price" value={best.price} />
            <input type="hidden" name="per_day" value={calc.perDay} />
            <input type="hidden" name="dream_id" value={dream?.id ?? ""} />
            <input type="hidden" name="dream_title" value={calc.title} />
            <div className="flex items-center gap-2 text-sm text-heading">
              <b className="shrink-0">Jual</b>
              <input name="units" inputMode="numeric" aria-label="Jumlah per hari" className="input w-20 text-center font-bold" value={own ?? String(best.units)} onChange={(e) => setOwn(e.target.value.replace(/\D/g, "").slice(0, 6))} />
              <b className="min-w-0 truncate">{best.name || "produk"} per hari</b>
            </div>
            <p className="text-xs text-muted">{best.pid ? "Terisi sendiri dari penjualan di Kasir." : "Terisi sendiri dari uang masuk usaha hari ini."}</p>
            <label className={`flex items-start gap-2 rounded-xl p-3 text-sm ${autoAllowed ? "bg-paper" : "bg-paper/60 text-muted"}`}>
              <input type="checkbox" name="auto" checked={auto} disabled={!autoAllowed} onChange={(e) => setAuto(e.target.checked)} className="mt-0.5 accent-brand" />
              <span>
                <b className="text-heading">Buat tugas otomatis setiap hari</b> di Aktivitas usaha
                {!autoAllowed && (
                  <Link href="/fitur-plus" className="ml-1 inline-flex items-center gap-0.5 text-xs font-semibold text-gold">
                    <Lock className="h-3 w-3" /> Plus
                  </Link>
                )}
              </span>
            </label>
            {auto && autoAllowed && (
              <select name="workspace_id" defaultValue={current?.workspace_id ?? places[0]?.id ?? "new"} className="input">
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.solo ? " (sendiri)" : ""}
                  </option>
                ))}
                <option value="new">+ Buat Aktivitas baru “Usaha saya”</option>
              </select>
            )}
            {tState?.message ? <p className="text-sm font-semibold text-success">{tState.message}</p> : <SubmitButton className="btn-primary w-full">Simpan target</SubmitButton>}
            {tState?.error && <p className="text-xs text-danger">{tState.error}</p>}
          </form>
        )}
        {best?.units && (
          <form action={action} className="px-1">
            <input type="hidden" name="title" value={`Jual ${units} ${best.name || "produk"} hari ini (target ${calc.title})`} />
            <input type="hidden" name="dream_id" value={dream?.id ?? ""} />
            {state?.message ? (
              <p className="text-xs font-semibold text-success">✓ Ditambahkan ke rencana Hari ini.</p>
            ) : (
              <button className="text-xs font-semibold text-muted hover:text-brand">Cukup tambahkan sekali ke rencana hari ini ›</button>
            )}
            {state?.error && <p className="mt-2 text-xs text-danger">{state.error}</p>}
          </form>
        )}
      </aside>
    </div>
  );
}
