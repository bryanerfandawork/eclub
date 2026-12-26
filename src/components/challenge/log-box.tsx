"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Check, Loader2, Minus, Plus } from "lucide-react";
import { logChallenge } from "@/app/actions/challenge";
import { toast } from "@/components/toast";
import { EMPTY_LOG, FEELS, addDays, fmtVal, isDone, scheduled, templateOf, type Challenge, type DayLog } from "@/lib/challenge";
import { challengeLine } from "@/lib/challenge-words";

export type Patch = (id: string, day: string, log: DayLog, r: { count?: number; finished?: boolean }) => void;

const round = (n: number) => Math.round(n * 100) / 100;
/** Langkah tombol tambah cepat, menyesuaikan target. */
const NICE = [0.1, 0.25, 0.5, ...[1, 10, 100, 1000, 10_000, 100_000, 1_000_000].flatMap((m) => [m, 2 * m, 5 * m]), 15, 25, 250];
const near = (x: number) => NICE.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
const steps = (target: number) => [...new Set([target / 10, target / 4, target / 2].map((x) => near(x)).filter((x) => x < target && (target < 4 || x >= 1)))].sort((a, b) => a - b);

/**
 * Laporan harian satu tantangan (kurang dari 1 menit): centang / angka / per waktu, lalu perasaan + catatan (boleh dilewati).
 * dark = di atas latar merah Mode Fokus.
 */
export function LogBox({ c, day: today, hour, patch, dark = false, plus = true }: { c: Challenge; day: string; hour: number; patch: Patch; dark?: boolean; plus?: boolean }) {
  const [day, setDay] = useState(today);
  const [pending, start] = useTransition();
  const [line, setLine] = useState("");
  const [allSlots, setAllSlots] = useState(false);
  /** Waktu yang baru saja ditekan tetap terlihat, yang sudah terisi sejak tadi disembunyikan. */
  const [touched, setTouched] = useState<string[]>([]);
  const log = c.logs[day] ?? EMPTY_LOG;
  const [num, setNum] = useState(log.value === null ? "" : String(log.value));
  const [note, setNote] = useState(log.note ?? "");
  useEffect(() => {
    const l = c.logs[day] ?? EMPTY_LOG;
    setNum(l.value === null ? "" : String(l.value));
    setNote(l.note ?? "");
    // Hanya saat berganti tantangan / hari; ketikan yang sedang ditulis tidak ditimpa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id, day]);

  // Kiriman terakhir yang menang: jawaban lama yang datang belakangan diabaikan.
  const seq = useRef(0);
  const save = (next: DayLog, word = true) => {
    const before = log;
    const full = { ...next, done: isDone(c, next) };
    const n = ++seq.current;
    const delta = Number(full.done) - Number(before.done);
    patch(c.id, day, full, { count: c.done_count + delta });
    if (word) setLine(full.done ? challengeLine("selesai") : challengeLine(c.category === "ibadah" ? "sebagian" : "sebagianUmum"));
    start(async () => {
      const r = await logChallenge({ id: c.id, date: day, done: next.done, value: next.value, slots: next.slots, feel: next.feel, note: next.note }).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof logChallenge>>);
      if (n !== seq.current) return;
      if (!r.ok) {
        patch(c.id, day, before, { count: c.done_count });
        setLine("");
        toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
        return;
      }
      patch(c.id, day, full, { count: r.count, finished: r.finished });
    });
  };

  const yesterday = addDays(today, -1);
  const canYesterday = c.start_date <= yesterday && c.resumed_on <= yesterday && scheduled(c, yesterday) && !(c.logs[yesterday]?.done ?? false);
  const tpl = templateOf(c.tpl);
  const target = c.target ?? 1;
  const val = log.value ?? 0;
  const soft = dark ? "bg-white/10 text-white" : "bg-paper text-heading";
  const sub = dark ? "text-white/70" : "text-muted";
  const link = dark ? "text-gold" : "text-brand";
  const late = day === today ? c.slots.filter((s) => s.h <= hour) : c.slots;
  const wait = late.filter((s) => !log.slots.includes(s.k) || touched.includes(s.k));
  const shown = allSlots ? c.slots : wait.length ? wait : late.length ? late.slice(-1) : c.slots.slice(0, 1);
  const setValue = (v: number) => {
    const x = Math.max(0, round(v));
    setNum(String(x));
    save({ ...log, value: x });
  };

  return (
    <div>
      {day !== today && <p className={`mb-2 text-xs font-semibold ${link}`}>Mengisi untuk kemarin</p>}

      {c.kind === "check" && (
        <button
          type="button"
          data-no-busy
          onClick={() => save({ ...log, done: !log.done }, !log.done)}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-extrabold transition active:scale-[0.98] ${log.done ? (dark ? "bg-white/15 text-gold" : "bg-success/10 text-success") : "bg-gold text-brand-deep shadow-soft"}`}
          aria-pressed={log.done}
        >
          <Check className="h-5 w-5" strokeWidth={3} /> {log.done ? "Sudah dilakukan" : day === today ? "Sudah kulakukan" : "Kemarin sudah kulakukan"}
        </button>
      )}

      {c.kind === "slots" && (
        <>
          <div className={`grid gap-2 ${shown.length === 1 ? "" : "grid-cols-2"}`}>
            {[...shown].reverse().map((s, i) => {
              const on = log.slots.includes(s.k);
              // Waktu yang sedang berjalan paling menonjol, yang sebelumnya lebih kecil.
              const now = i === 0 && !allSlots && !on;
              return (
                <button
                  key={s.k}
                  type="button"
                  data-no-busy
                  onClick={() => { setTouched((t) => [...t, s.k]); save({ ...log, slots: on ? log.slots.filter((k) => k !== s.k) : [...log.slots, s.k] }, !on); }}
                  className={`flex items-center justify-center gap-2 rounded-2xl font-extrabold transition active:scale-[0.98] ${i === 0 && !allSlots ? "col-span-full py-4 text-lg" : "py-3 text-sm"} ${on ? (dark ? "bg-white/15 text-gold" : "bg-success/10 text-success") : now ? "bg-gold text-brand-deep shadow-soft" : dark ? "bg-white/10 text-white ring-1 ring-white/20" : "border border-line bg-white text-heading"}`}
                  aria-pressed={on}
                >
                  {on ? <Check className="h-5 w-5" strokeWidth={3} /> : <span className={`h-4 w-4 rounded-full border-2 ${now ? "border-brand-deep/60" : dark ? "border-white/50" : "border-line"}`} />}
                  {s.t}
                  {s.at && <span className="text-sm font-semibold opacity-75">{s.at}</span>}
                </button>
              );
            })}
          </div>
          {c.slots.length > wait.length && (
            <button type="button" data-no-busy onClick={() => setAllSlots((v) => !v)} className={`mt-2 text-xs font-semibold ${link}`}>
              {allSlots ? "Tampilkan yang sekarang saja" : `Lihat semua waktu (${log.slots.length} dari ${c.slots.length})`}
            </button>
          )}
        </>
      )}

      {c.kind === "number" && (
        <div>
          <div className="flex items-center gap-2">
            <button type="button" data-no-busy aria-label="Kurangi" onClick={() => setValue(val - (steps(target)[0] ?? 1))} disabled={!val} className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl disabled:opacity-40 ${soft}`}>
              <Minus className="h-5 w-5" />
            </button>
            <label className={`flex min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl px-3 py-2 ${soft}`}>
              {c.unit === "Rp" && <span className={`text-sm ${sub}`}>Rp</span>}
              <input
                inputMode="decimal"
                value={num}
                onChange={(e) => setNum(e.target.value.replace(/[^\d.,]/g, "").slice(0, 12))}
                onBlur={() => {
                  // Rupiah: titik = pemisah ribuan. Selain itu koma/titik = desimal.
                  const v = Number(c.unit === "Rp" ? num.replace(/\D/g, "") : num.replace(",", "."));
                  if (num !== "" && !Number.isNaN(v) && v !== val) setValue(v);
                }}
                placeholder="0"
                aria-label={`Jumlah ${c.unit ?? ""}`}
                className="w-20 min-w-0 flex-1 bg-transparent text-center text-2xl font-extrabold outline-none placeholder:opacity-40"
              />
              <span className={`shrink-0 text-xs ${sub}`}>dari {fmtVal(target, c.unit)}</span>
            </label>
            <button type="button" data-no-busy aria-label="Tambah" onClick={() => setValue(val + (steps(target)[0] ?? 1))} className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${soft}`}>
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {steps(target).slice(1).map((s) => (
              <button key={s} type="button" data-no-busy onClick={() => setValue(val + s)} className={`flex-1 rounded-xl py-2 text-sm font-bold ${soft}`}>
                +{s.toLocaleString("id-ID")}
              </button>
            ))}
            {!log.done && (
              <button type="button" data-no-busy onClick={() => setValue(target)} className="flex-[2] rounded-xl bg-gold py-2.5 text-sm font-extrabold whitespace-nowrap text-brand-deep">
                <Check className="mr-1 inline h-4 w-4" strokeWidth={3} />
                Capai {fmtVal(target, c.unit)}
              </button>
            )}
          </div>
        </div>
      )}

      {line && (
        <p className={`mt-3 text-center text-sm font-semibold animate-rise ${link}`} aria-live="polite">
          {pending && <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" />}
          {line}
        </p>
      )}

      {/* Perasaan + catatan: muncul setelah tercentang, boleh dilewati. */}
      {(log.done || !!line) && (
        <div className={`mt-3 rounded-2xl p-3 ${dark ? "bg-black/15" : "bg-paper"}`}>
          <p className={`text-xs font-semibold ${sub}`}>Bagaimana rasanya? (boleh dilewati)</p>
          <div className="mt-1.5 flex justify-between gap-1">
            {FEELS.map((f, i) => (
              <button key={f} type="button" data-no-busy onClick={() => save({ ...log, note: note.trim() || null, feel: log.feel === i + 1 ? null : i + 1 }, false)} aria-label={`Perasaan ${i + 1} dari 5`} aria-pressed={log.feel === i + 1} className={`grid h-11 flex-1 place-items-center rounded-xl text-2xl transition ${log.feel === i + 1 ? "scale-110 bg-gold/30 ring-2 ring-gold" : log.feel ? "opacity-50" : ""}`}>
                {f}
              </button>
            ))}
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => (note.trim() || null) !== log.note && save({ ...log, note: note.trim() || null }, false)}
            maxLength={500}
            placeholder="Catatan singkat, misalnya: hari ini lebih tenang"
            className={`mt-2 w-full rounded-xl px-3 py-2.5 text-sm outline-none ${dark ? "bg-white/10 text-white placeholder:text-white/50" : "border border-line bg-white"}`}
          />
        </div>
      )}

      {/* Sambungan ke fitur yang sudah ada, supaya tidak dobel. */}
      {tpl?.link === "uang" && log.done && c.unit === "Rp" && (
        <Link href={`/keuangan?catat=${encodeURIComponent(`${c.title} ${Math.round(val || target)}`)}`} className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          💰 Catat juga di Keuangan <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
      {tpl?.key === "catat_uang" && !log.done && (
        <Link href="/today#keuangan" className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          💰 Buka catatan uang hari ini <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
      {tpl?.key === "nabung" && !log.done && (
        <Link href="/keuangan" className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          ✨ Tabung untuk mimpi di Keuangan, isinya masuk sendiri <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
      {tpl?.link === "tasbih" && !log.done && (
        <Link href="/amalan" className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          📿 Dzikir dengan tasbih, hitungan masuk sendiri <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
      {tpl?.link === "quran" && !log.done && (
        <Link href="/quran" className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          📖 Baca di EClub, halamannya masuk sendiri <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
      {tpl?.link === "belajar" && !log.done && (
        <Link href="/learn" className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          🎓 Buka Belajar <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
      {tpl?.link === "pelanggan" && plus && !log.done && (
        <Link href="/bisnis/pelanggan" className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          📇 Buka daftar pelanggan di Bisnisku <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
      {tpl?.link === "promosi" && plus && !log.done && (
        <Link href="/bisnis" className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          🛍️ Ambil link etalase di Bisnisku <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
      {tpl?.link === "tim" && !log.done && (
        <Link href="/today#rencana" className={`mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${soft}`}>
          ✅ Lihat daftar tugas hari ini <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}

      {day === today && canYesterday && (
        <button type="button" data-no-busy onClick={() => { setLine(""); setDay(yesterday); }} className={`mt-3 block w-full text-center text-xs font-semibold underline underline-offset-4 ${sub}`}>
          Kemarin sudah dilakukan tapi lupa mengisi?
        </button>
      )}
      {day !== today && (
        <button type="button" data-no-busy onClick={() => { setLine(""); setDay(today); }} className={`mt-3 block w-full text-center text-xs font-semibold underline underline-offset-4 ${sub}`}>
          Kembali ke hari ini
        </button>
      )}
    </div>
  );
}
