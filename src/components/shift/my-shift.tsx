"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Loader2, LogOut, Play, Wallet, X } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { toast } from "@/components/toast";
import { PomodoroList } from "@/components/pomodoro/list";
import { PomodoroStarter } from "@/components/pomodoro/starter";
import { stopPomodoro, type Pomodoro } from "@/lib/pomodoro";
import { passGeo } from "@/lib/geo-client";
import { sambungShift } from "@/lib/shift-bridge";
import { endShift, moveCash, startShift } from "@/app/actions/shift";
import { EndTime, type EndAt } from "./end-time";
import { CASH_LABEL, clockAt, diffText, diffTone, durText, overdue, payEmoji, type MyShiftShop, type Shift, type ShiftStats } from "@/lib/shift";

const rp = (n: number) => (n < 0 ? "-" : "") + "Rp" + Math.abs(Math.round(n)).toLocaleString("id-ID");

/** Tombol Mulai shift. Kasir mengisi uang di laci, yang lain cukup satu ketukan. */
export function StartShift({ shop, planId, label, compact, onDone }: { shop: Pick<MyShiftShop, "id" | "name" | "kasir" | "last_cash">; planId: string | null; label: string; compact?: boolean; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  const [cash, setCash] = useState(shop.last_cash ?? 0);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const go = (opening: number | null) =>
    start(async () => {
      setErr("");
      if (!(await passGeo("shop", shop.id))) return;
      const r = await startShift(shop.id, planId, opening);
      if (r.error) return setErr(r.error);
      toast("Shift dimulai. Semangat! 💪");
      onDone?.();
      sambungShift("shift-mulai", shop.id);
      router.refresh();
    });
  if (open)
    return (
      <div className="w-full space-y-2 rounded-2xl bg-paper p-3 text-left">
        <p className="text-sm font-bold text-heading">Berapa uang di laci sekarang?</p>
        <MoneyInput zero name="opening" defaultValue={cash} onValue={setCash} placeholder="Uang kembalian awal" />
        <p className="text-xs text-muted">{cash === 0 ? "Rp0 berarti Anda mulai tanpa uang laci. " : "Hitung uang fisiknya. "}{shop.last_cash != null ? `Shift sebelumnya menutup dengan ${rp(shop.last_cash)}.` : "Nanti dicocokkan saat shift selesai."}</p>
        {err && <p className="text-sm font-semibold text-danger">{err}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => go(cash || null)} className="btn-start flex-1">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {cash === 0 ? "Mulai tanpa uang laci" : "Mulai"}</button>
          {cash > 0 && <button type="button" disabled={busy} onClick={() => go(null)} className="btn-ghost">Saya tidak pegang laci</button>}
        </div>
      </div>
    );
  return (
    <span className={compact ? "" : "block w-full"}>
      <button type="button" disabled={busy} onClick={() => (shop.kasir ? setOpen(true) : go(null))} className={`btn-start ${compact ? "px-4 py-2 text-sm" : "w-full py-3"}`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {label}
      </button>
      {err && <span className="mt-1 block text-xs font-semibold text-danger">{err}</span>}
    </span>
  );
}

/** Shift yang sedang berjalan: rincian langsung, uang laci, dan tombol Selesai. */
export function RunningShift({ shift, shopName, stats, tz, cash, kasir, ending, pomos, pomoPlus = false }: { /** null = SQL 180 belum dijalankan. */ pomos?: Pomodoro[] | null; pomoPlus?: boolean; kasir?: boolean; /** Langsung buka isian Selesai shift. */ ending?: boolean; shift: Shift; shopName: string; stats: ShiftStats; tz: string; cash: { id: string; kind: "in" | "out" | "drop"; amount: number; note: string }[] }) {
  const [view, setView] = useState<"cash" | "end" | null>(ending ? "end" : null);
  const [kind, setKind] = useState<"in" | "out" | "drop">("out");
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const [counted, setCounted] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const drawer = shift.opening_cash != null;
  // Mulai tanpa uang laci tapi menerima uang tunai: uangnya tetap dihitung saat pulang.
  const count = drawer || stats.cash > 0;
  const [notMine, setNotMine] = useState(false);
  // Jadwal sudah lewat: jam selesai yang sebenarnya wajib dipilih.
  const late = overdue(shift, 10);
  const [endAt, setEndAt] = useState<EndAt>(late ? undefined : null);

  return (
    <section className="card overflow-hidden">
      <div className="bg-gradient-to-br from-success to-emerald-600 p-5 text-white">
        <p className="flex items-center gap-2 text-sm text-white/85"><span className="h-2 w-2 animate-pulse rounded-full bg-white" /> Sedang bertugas di {shopName}</p>
        <h2 className="mt-1 text-xl font-bold">Shift {shift.plan_name}{shift.duty ? ` · ${shift.duty}` : ""}</h2>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-white/85"><Clock className="h-4 w-4" /> Mulai {clockAt(shift.started_at, tz)} · {durText(shift.started_at)}{shift.plan_end ? ` · jadwal selesai ${clockAt(shift.plan_end, tz)}` : ""}</p>
      </div>
      <div className="space-y-4 p-4">
        <ShiftNumbers s={stats} opening={shift.opening_cash} hideExpected />
        {pomos && <PomodoroStarter shift plus={pomoPlus} />}
        {!!pomos?.length && <PomodoroList list={pomos} title="Pomodoro shift ini" />}
        {cash.length > 0 && (
          <ul className="divide-y divide-line rounded-xl border border-line text-sm">
            {cash.map((c) => <li key={c.id} className="flex justify-between gap-3 px-3 py-2"><span className="min-w-0"><b className="text-heading">{CASH_LABEL[c.kind]}</b> <span className="text-muted">{c.note}</span></span><span className={c.kind === "in" ? "text-success" : "text-danger"}>{c.kind === "in" ? "+" : "-"}{rp(c.amount)}</span></li>)}
          </ul>
        )}
        {view === "cash" && (
          <div className="space-y-2 rounded-2xl bg-paper p-3">
            <div className="flex items-center justify-between"><p className="text-sm font-bold text-heading">Uang laci</p><button type="button" onClick={() => setView(null)} aria-label="Tutup"><X className="h-4 w-4 text-muted" /></button></div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1">
              {(["out", "drop", "in"] as const).map((k) => <button key={k} type="button" onClick={() => setKind(k)} className={`rounded-lg px-1 py-2 text-xs font-semibold ${kind === k ? "bg-brand text-white" : "text-muted"}`}>{CASH_LABEL[k]}</button>)}
            </div>
            <MoneyInput name="amount" onValue={setAmount} />
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} className="input" placeholder={kind === "out" ? "Untuk apa? mis. es batu" : kind === "drop" ? "Disetor ke siapa? mis. Ibu Rina" : "Dari mana? mis. tambah kembalian"} />
            <p className="text-xs text-muted">{kind === "out" ? "Otomatis tercatat sebagai uang keluar di Keuangan usaha." : "Hanya mengubah hitungan uang di laci."}</p>
            {err && <p className="text-sm font-semibold text-danger">{err}</p>}
            <button type="button" disabled={busy || !amount || !note.trim()} onClick={() => start(async () => { setErr(""); const r = await moveCash(shift.id, kind, amount, note); if (r.error) return setErr(r.error); toast("Tercatat ✓"); setNote(""); setAmount(0); setView(null); router.refresh(); })} className="btn-primary w-full disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Simpan</button>
          </div>
        )}
        {view === "end" && (
          <div className="space-y-2 rounded-2xl bg-paper p-3">
            <div className="flex items-center justify-between"><p className="text-sm font-bold text-heading">Selesai shift</p><button type="button" onClick={() => setView(null)} aria-label="Tutup"><X className="h-4 w-4 text-muted" /></button></div>
            {count && !notMine && (
              <>
                <p className="label">{drawer ? "Hitung uang tunai di laci, lalu isi jumlahnya" : "Anda menerima uang tunai. Hitung, lalu isi jumlahnya"}</p>
                <MoneyInput zero name="counted" onValue={setCounted} placeholder="Uang tunai yang ada" />
                <p className="text-xs text-muted">Tidak ada uangnya? Isi 0.</p>
              </>
            )}
            {!drawer && count && <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={notMine} onChange={(e) => { setNotMine(e.target.checked); setCounted(null); }} className="h-4 w-4 accent-brand" /> Uangnya dipegang kasir lain</label>}
            <EndTime started={shift.started_at} planEnd={shift.plan_end} tz={tz} late={late} value={endAt} onChange={setEndAt} />
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="input" placeholder="Pesan untuk shift berikutnya / pemilik (opsional)" />
            {err && <p className="text-sm font-semibold text-danger">{err}</p>}
            <button type="button" disabled={busy || endAt === undefined || (count && !notMine && counted === null)} onClick={() => start(async () => { setErr(""); await stopPomodoro(); const r = await endShift(shift.id, count && !notMine ? counted : null, note, endAt); if (r.error) return setErr(r.error); toast("Shift selesai. Terima kasih! 🙏"); sambungShift("shift-selesai", shift.shop_id); router.refresh(); })} className="btn-primary w-full disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />} Selesai shift</button>
          </div>
        )}
        {!view && (
          <div className="flex flex-wrap gap-2">
            {(drawer || kasir) && <Link href={`/api/bisnis/pilih?id=${shift.shop_id}&ke=kasir`} prefetch={false} className="btn-primary flex-1">Buka Kasir</Link>}
            {drawer && <button type="button" onClick={() => { setErr(""); setView("cash"); }} className="btn-ghost"><Wallet className="h-4 w-4" /> Uang laci</button>}
            <button type="button" onClick={() => { setErr(""); setView("end"); }} className="btn-ghost flex-1"><LogOut className="h-4 w-4" /> Selesai shift</button>
          </div>
        )}
      </div>
    </section>
  );
}

/** Ringkasan setelah menekan Selesai shift. Dirender dari data tersimpan, jadi tetap ada saat halaman dimuat ulang. */
export function ShiftDone({ shift, pomos }: { shift: Shift; pomos?: Pomodoro[] }) {
  const s = shift.summary;
  const diff = shift.counted_cash == null ? null : shift.counted_cash - (shift.expected_cash ?? 0);
  return (
    <section className="card mb-5 p-6 text-center">
      <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
      <h2 className="mt-2 text-lg font-bold text-heading">Shift selesai. Terima kasih!</h2>
      <p className="text-sm text-muted">Bekerja {durText(shift.started_at, shift.ended_at)}{s?.orders ? ` · ${s.orders} transaksi · ${rp(s.sales)}` : ""}{s?.tasks.length ? ` · ${s.tasks.length} tugas selesai` : ""}</p>
      {diff != null && (
        <div className="mx-auto mt-4 max-w-xs rounded-2xl bg-paper p-4 text-sm">
          <p className="text-muted">Seharusnya di laci {rp(shift.expected_cash ?? 0)}</p>
          <p className={`mt-1 text-xl font-extrabold ${diffTone(diff)}`}>{diff === 0 ? "Uang laci pas 👏" : diffText(diff)}</p>
        </div>
      )}
      {!!pomos?.length && <div className="mt-4 rounded-2xl bg-paper p-4"><PomodoroList list={pomos} /></div>}
      <p className="mt-3 text-xs text-muted">Ringkasannya tersimpan dan bisa dilihat pemilik.</p>
    </section>
  );
}

/** Angka satu shift. Dipakai di Shift saya dan rincian untuk pemilik. */
export function ShiftNumbers({ s, opening, hideExpected }: { s: ShiftStats; opening: number | null; /** Kasir menghitung dulu tanpa melihat angka seharusnya, supaya hitungannya jujur. */ hideExpected?: boolean }) {
  const none = !s.orders && !s.tasks.length && !s.stock_buy && !s.stock_fix && opening == null && !s.methods.length;
  if (none) return <p className="text-sm text-muted">Belum ada catatan di shift ini. Tugas yang selesai, stok, dan penjualan muncul di sini otomatis.</p>;
  return (
    <div className="space-y-3 text-sm">
      {(s.orders > 0 || s.methods.length > 0) && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-paper p-3"><p className="text-xs text-muted">Penjualan</p><p className="text-lg font-extrabold text-heading">{rp(s.sales)}</p><p className="text-xs text-muted">{s.orders} transaksi</p></div>
          <div className="space-y-1 rounded-xl bg-paper p-3">{s.methods.map((m) => <p key={m.name} className="flex justify-between gap-2 text-xs"><span className="truncate text-muted">{payEmoji(m.kind)} {m.name}</span><b className="text-heading">{rp(m.amount)}</b></p>)}{s.unpaid > 0 && <p className="flex justify-between gap-2 text-xs"><span className="text-muted">🧾 Belum dibayar</span><b className="text-danger">{rp(s.unpaid)}</b></p>}</div>
        </div>
      )}
      {opening != null && !hideExpected && (
        <dl className="space-y-1 rounded-xl border border-line p-3">
          {([["Uang laci awal", opening], ["Penjualan tunai", s.cash], ["Tambah uang laci", s.cash_in], ["Dipakai belanja", -s.cash_out], ["Disetor", -s.cash_drop]] as [string, number][]).filter(([, v], i) => i < 2 || v !== 0).map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-muted">{k}</dt><dd className="font-semibold text-heading">{rp(v)}</dd></div>)}
          <div className="flex justify-between border-t border-line pt-1"><dt className="font-bold text-heading">Seharusnya di laci</dt><dd className="font-extrabold text-heading">{rp(s.expected ?? 0)}</dd></div>
        </dl>
      )}
      {s.stock_buy + s.stock_fix > 0 && <p className="text-muted">📦 {[s.stock_buy && `${s.stock_buy} belanja stok`, s.stock_fix && `${s.stock_fix} penyesuaian stok`].filter(Boolean).join(" · ")}</p>}
      {s.tasks.length > 0 && (
        <div>
          <p className="font-semibold text-heading">✅ {s.tasks.length} tugas selesai</p>
          <ul className="mt-1 space-y-0.5 text-muted">{s.tasks.slice(0, 12).map((t) => <li key={t.id} className="truncate">• {t.title}{t.wait && <span className="font-semibold text-gold"> · menunggu ACC</span>}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
