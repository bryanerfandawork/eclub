"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Lock, Plus, TriangleAlert, X } from "lucide-react";
import { createChallenge } from "@/app/actions/challenge";
import { toast } from "@/components/toast";
import { RemindFields, type RemindInfo } from "./remind-box";
import { AT_OPTIONS, CATS, CAT_KEYS, DAY_SHORT, DURATIONS, FASTING_WARN, FEELS, MAX_DAYS, UNITS, dateLong, dateOfNth, defaultTime, describe, durLabel, goalFrom, isTime, type ChallengeCat, type ChallengeKind, type DurUnit, type Remind, type Template } from "@/lib/challenge";
import { todayJakarta } from "@/lib/format";

const EMOJI = ["🎯", "💪", "🥗", "🏃", "📿", "📖", "💰", "📚", "❤️", "🌱", "🧘", "🎨"];
/** Saran lama per kategori untuk tantangan buatan sendiri. */
const REC: Record<ChallengeCat, [number, string]> = {
  ibadah: [40, "40 hari cukup panjang untuk terasa, tapi masih terbayang ujungnya."],
  kesehatan: [90, "Perubahan badan butuh waktu, sekitar 3 bulan."],
  keuangan: [90, "3 bulan cukup untuk melihat hasil yang berarti."],
  belajar: [66, "Rata-rata orang butuh sekitar 66 hari sampai terasa otomatis."],
  keluarga: [66, "Rata-rata orang butuh sekitar 66 hari sampai terasa otomatis."],
  pekerjaan: [30, "Sebulan cukup untuk melihat hasilnya."],
  lainnya: [40, "40 hari cukup panjang untuk terasa, tapi masih terbayang ujungnya."],
};

/** Mulai tantangan dalam satu halaman: apa, berapa lama, untuk apa, janji singkat. */
export function NewChallengeForm({ tpl, maxDays, dreams, info, dreamId, name = "", icon }: { dreamId?: string; /** Dari kebiasaan yang sudah ada. */ name?: string; icon?: string; tpl: Template | null; maxDays: number | null; info: RemindInfo; dreams: { id: string; title: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState(name);
  const [cat, setCat] = useState<ChallengeCat>(tpl?.cat ?? "lainnya");
  const [emoji, setEmoji] = useState(tpl?.emoji ?? (icon || "🎯"));
  const [kind, setKind] = useState<ChallengeKind>(tpl?.kind ?? "check");
  const [target, setTarget] = useState(String(tpl?.target ?? ""));
  const [unit, setUnit] = useState("menit");
  const [slots, setSlots] = useState<{ t: string; h: number }[]>([{ t: "Pagi", h: 5 }, { t: "Malam", h: 18 }]);
  const [at, setAt] = useState<number | null>(null);
  const [week, setWeek] = useState<number[]>(tpl?.weekdays ?? []);
  const [recDays, why] = tpl ? [tpl.rec, tpl.why] : REC[cat];
  const first = maxDays !== null ? Math.min(maxDays, recDays) : recDays;
  const [days, setDays] = useState<number | null>(null);
  const [custom, setCustom] = useState(false);
  const [num, setNum] = useState("");
  const [du, setDu] = useState<DurUnit>("bulan");
  const [dream, setDream] = useState(dreams.some((d) => d.id === dreamId) ? dreamId! : "");
  const [promise, setPromise] = useState("");
  const [feel, setFeel] = useState<number | null>(null);
  const [remind, setRemind] = useState<Remind>({ on: info.ready });

  const span = custom ? Math.round(Number(num) || 0) * UNITS[du] : (days ?? first);
  const over = maxDays !== null && span > maxDays;
  const bad = span < 1 || span > MAX_DAYS;
  const today = todayJakarta();
  const wd = week.length && week.length < 7 ? week : null;
  const goal = bad ? 0 : goalFrom(span, wd, today);
  const end = goal ? dateOfNth({ weekdays: wd }, today, goal) : null;
  const warn = tpl?.warn ?? (!tpl && /ocd|puasa|fasting|diet/i.test(title) && cat !== "ibadah" ? FASTING_WARN : null);
  const options = useMemo(() => [...new Set([...DURATIONS, recDays])].filter((d) => d <= 365).sort((a, b) => a - b), [recDays]);
  const ready = (tpl || title.trim()) && !bad && !over && (kind !== "number" || Number(target) > 0) && (kind !== "slots" || tpl || slots.some((s) => s.t.trim())) && !(remind.on && remind.times?.some((t) => !isTime(t)));

  const of = { tpl: tpl?.key ?? null, kind, at_hour: tpl ? (tpl.at ?? null) : at, slots: tpl?.slots ?? [] };
  const go = () =>
    start(async () => {
      const r = await createChallenge({ tpl: tpl?.key ?? null, title, emoji, category: cat, kind, unit, target: Number(target), slots, at, weekdays: week, days: span, dreamId: dream || null, promise, feel, remind: info.ready ? (remind.on && !remind.times?.length ? { ...remind, times: [defaultTime(of)] } : remind) : undefined }).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof createChallenge>>);
      if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      toast("Tantangan dimulai. Hari pertamamu hari ini! 🎯");
      // Langsung ke Hari ini: Mode Fokus terbuka sendiri bila ada yang bisa dilakukan sekarang.
      router.push(r.id ? `/today?tantangan=${r.id}` : "/today");
      router.refresh();
    });

  const chip = (on: boolean) => `rounded-full px-3 py-2 text-xs font-semibold ${on ? "bg-brand text-white" : "bg-paper text-heading ring-1 ring-line hover:ring-gold"}`;
  return (
    <div className="mt-4 space-y-5">
      <header className="flex items-center gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gold-soft text-3xl">{emoji}</span>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold text-heading">{tpl ? tpl.title : title.trim() || "Tulis tantanganmu"}</h1>
          <p className="text-sm text-muted">{tpl ? describe({ ...tpl, target: Number(target) || tpl.target, weekdays: week }) : `${CATS[cat].emoji} ${CATS[cat].label}`}</p>
        </div>
      </header>

      {!tpl && (
        <section className="card space-y-4 p-5">
          <label className="block">
            <span className="label">Aku mau…</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="Misalnya: tidak minum manis" className="input" autoFocus />
          </label>
          <div>
            <span className="label">Kategori</span>
            <div className="flex flex-wrap gap-1.5">
              {CAT_KEYS.map((k) => (
                <button key={k} type="button" data-no-busy aria-pressed={cat === k} onClick={() => setCat(k)} className={chip(cat === k)}>
                  {CATS[k].emoji} {CATS[k].label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Ikon</span>
            <div className="flex flex-wrap gap-1">
              {EMOJI.map((e) => (
                <button key={e} type="button" data-no-busy aria-pressed={emoji === e} aria-label={`Ikon ${e}`} onClick={() => setEmoji(e)} className={`grid h-10 w-10 place-items-center rounded-xl text-xl ${emoji === e ? "bg-gold-soft ring-2 ring-gold" : "bg-paper"}`}>
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Cara mengisi setiap hari</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["check", "Centang", "Sudah / belum"],
                  ["number", "Angka", "Misal 30 menit"],
                  ["slots", "Beberapa waktu", "Misal pagi, malam"],
                ] as const
              ).map(([k, l, d]) => (
                <button key={k} type="button" data-no-busy aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-xl px-2 py-2.5 text-center text-xs ${kind === k ? "bg-brand text-white" : "bg-paper text-heading ring-1 ring-line"}`}>
                  <b className="block text-sm">{l}</b>
                  <span className="opacity-75">{d}</span>
                </button>
              ))}
            </div>
          </div>
          {kind === "slots" && (
            <div className="space-y-2">
              {slots.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input value={s.t} onChange={(e) => setSlots((l) => l.map((x, n) => (n === i ? { ...x, t: e.target.value } : x)))} maxLength={20} placeholder="Nama waktu" aria-label={`Nama waktu ${i + 1}`} className="input flex-1" />
                  <select value={s.h} onChange={(e) => setSlots((l) => l.map((x, n) => (n === i ? { ...x, h: Number(e.target.value) } : x)))} aria-label={`Mulai jam ${i + 1}`} className="input w-28">
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, "0")}.00
                      </option>
                    ))}
                  </select>
                  {slots.length > 1 && (
                    <button type="button" data-no-busy aria-label="Hapus waktu ini" onClick={() => setSlots((l) => l.filter((_, n) => n !== i))} className="grid h-9 w-9 shrink-0 place-items-center text-muted">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              {slots.length < 6 && (
                <button type="button" data-no-busy onClick={() => setSlots((l) => [...l, { t: "", h: 12 }])} className="flex items-center gap-1 text-sm font-semibold text-brand">
                  <Plus className="h-4 w-4" /> Tambah waktu
                </button>
              )}
            </div>
          )}
          {kind !== "slots" && (
            <div>
              <span className="label">Biasanya dilakukan</span>
              <div className="flex flex-wrap gap-1.5">
                {AT_OPTIONS.map((o) => (
                  <button key={o.label} type="button" data-no-busy aria-pressed={at === o.v} onClick={() => setAt(o.v)} className={chip(at === o.v)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {warn && (
        <p className="flex gap-2 rounded-2xl border border-danger/30 bg-danger/5 p-4 text-sm leading-relaxed text-heading">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
          <span>{warn}</span>
        </p>
      )}

      {kind === "number" && (
        <section className="card p-5">
          <span className="label">Target per hari</span>
          <div className="flex items-center gap-2">
            {tpl?.unit === "Rp" && <span className="text-sm text-muted">Rp</span>}
            <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value.replace(",", ".").replace(/[^\d.]/g, ""))} aria-label="Target per hari" className="input w-32 text-lg font-bold" />
            {tpl ? tpl.unit !== "Rp" && <span className="text-sm text-muted">{tpl.unit}</span> : <input value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={16} aria-label="Satuan" placeholder="satuan" className="input flex-1" />}
          </div>
          <p className="mt-1.5 text-xs text-muted">Mulai dari yang terasa ringan. Bisa dinaikkan setelah selesai.</p>
        </section>
      )}

      <section className="card p-5">
        <span className="label">Hari apa saja?</span>
        <div className="grid grid-cols-7 gap-1">
          {DAY_SHORT.map((d, i) => {
            const on = !week.length || week.includes(i);
            return (
              <button
                key={d}
                type="button"
                data-no-busy
                aria-pressed={on}
                disabled={!!tpl?.wajib}
                onClick={() => {
                  const all = week.length ? week : [0, 1, 2, 3, 4, 5, 6];
                  const next = all.includes(i) ? all.filter((x) => x !== i) : [...all, i].sort((a, b) => a - b);
                  if (next.length) setWeek(next.length === 7 ? [] : next);
                }}
                className={`rounded-xl py-2.5 text-xs font-bold ${on ? "bg-brand text-white" : "bg-paper text-muted ring-1 ring-line"}`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card p-5">
        <span className="label">Berapa lama?</span>
        <p className="mb-3 text-sm text-muted">
          Saran kami <b className="text-heading">{durLabel(recDays)}</b>. {why}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {options.map((d) => {
            const lock = maxDays !== null && d > maxDays;
            const on = !custom && (days ?? first) === d;
            return lock ? (
              <Link key={d} href="/fitur-plus" className="flex items-center gap-1 rounded-full bg-paper px-3 py-2 text-xs font-semibold text-muted ring-1 ring-line">
                <Lock className="h-3 w-3" /> {durLabel(d)}
              </Link>
            ) : (
              <button key={d} type="button" data-no-busy aria-pressed={on} onClick={() => { setCustom(false); setDays(d); }} className={chip(on)}>
                {durLabel(d)}
                {d === recDays ? " ⭐" : ""}
              </button>
            );
          })}
          {maxDays === null && (
            <button type="button" data-no-busy aria-pressed={custom} onClick={() => setCustom(true)} className={chip(custom)}>
              Atur sendiri
            </button>
          )}
        </div>
        {maxDays !== null && <p className="mt-2 text-xs text-muted">Paket Gratis sampai {maxDays} hari per tantangan. Di Plus lamanya bebas: hari, bulan, atau tahun.</p>}
        {custom && (
          <div className="mt-3 flex gap-2">
            <input inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="6" aria-label="Lama" className="input w-24 text-lg font-bold" autoFocus />
            <select value={du} onChange={(e) => setDu(e.target.value as DurUnit)} aria-label="Satuan lama" className="input flex-1">
              <option value="hari">hari</option>
              <option value="bulan">bulan</option>
              <option value="tahun">tahun</option>
            </select>
          </div>
        )}
        {custom && num !== "" && bad && <p className="mt-2 text-xs font-semibold text-danger">Isi 1 hari sampai 5 tahun.</p>}
        {end && !over && (
          <p className="mt-3 text-sm text-heading">
            {wd ? `${goal} kali, ` : ""}perkiraan selesai <b>{dateLong(end)}</b>
          </p>
        )}
      </section>

      {info.ready && (
        <section className="card p-5">
          <RemindFields c={of} value={remind} onChange={setRemind} info={info} slots={tpl ? undefined : slots} />
        </section>
      )}

      <section className="card space-y-4 p-5">
        <div>
          <span className="label">Untuk apa?</span>
          <select value={dream} onChange={(e) => setDream(e.target.value)} aria-label="Untuk apa" className="input">
            <option value="">Ingin jadi lebih baik</option>
            {dreams.map((d) => (
              <option key={d.id} value={d.id}>
                Untuk mimpi: {d.title}
              </option>
            ))}
          </select>
        </div>
        <label className="block">
          <span className="label">Janji singkat untuk diri sendiri (boleh kosong)</span>
          <input value={promise} onChange={(e) => setPromise(e.target.value)} maxLength={200} placeholder="Aku melakukan ini supaya…" className="input" />
          <span className="mt-1 block text-xs text-muted">Muncul setiap hari di Mode Fokus, supaya kamu ingat alasannya.</span>
        </label>
        <div>
          <span className="label">Perasaanmu soal ini sekarang</span>
          <div className="flex justify-between gap-1">
            {FEELS.map((f, i) => (
              <button key={f} type="button" data-no-busy aria-label={`Perasaan ${i + 1} dari 5`} aria-pressed={feel === i + 1} onClick={() => setFeel(feel === i + 1 ? null : i + 1)} className={`grid h-11 flex-1 place-items-center rounded-xl text-2xl ${feel === i + 1 ? "bg-gold-soft ring-2 ring-gold" : feel ? "opacity-50" : ""}`}>
                {f}
              </button>
            ))}
          </div>
        </div>
      </section>

      <button type="button" data-no-busy disabled={!ready || pending} onClick={go} className="btn-primary w-full py-4 text-base">
        {pending ? "Menyiapkan…" : "Mulai hari ini"}
      </button>
    </div>
  );
}
