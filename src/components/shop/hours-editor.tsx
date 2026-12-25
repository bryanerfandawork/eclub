"use client";

import { useState } from "react";
import { CalendarPlus, Clock, Copy, Plus, Trash2, X } from "lucide-react";
import { DAYS, DAY_KEYS, FULL_DAY, MORE_KINDS, emptyWeek, isFullDay, openState, parseOldHours, shopZone, type Hours, type HoursMode, type Range, type Week } from "@/lib/shop-profile";
import { todayJakarta } from "@/lib/format";

// Pilihan jam per 15 menit, seperti di Google Bisnisku.
const TIMES = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`);
const DEFAULT: Range = ["08:00", "17:00"];
const PRESETS: { label: string; days: number; range: Range }[] = [
  { label: "Setiap hari 08–20", days: 7, range: ["08:00", "20:00"] },
  { label: "Senin–Sabtu 08–17", days: 6, range: ["08:00", "17:00"] },
  { label: "Senin–Jumat 09–17", days: 5, range: ["09:00", "17:00"] },
  { label: "Buka 24 jam", days: 7, range: FULL_DAY },
];
const presetWeek = (p: (typeof PRESETS)[number]): Week => Object.fromEntries(DAY_KEYS.map((k, i) => [k, i < p.days ? [p.range] : []]));

function Time({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="appearance-none rounded-lg border border-line bg-white px-2 py-1.5 text-center text-sm font-semibold text-heading">
      {!TIMES.includes(value) && <option value={value}>{value.replace(":", ".")}</option>}
      {TIMES.map((t) => <option key={t} value={t}>{t.replace(":", ".")}</option>)}
    </select>
  );
}

/** Jam satu hari: buka/tutup, istirahat (2-3 rentang), 24 jam. */
function Ranges({ value, onChange, name }: { value: Range[]; onChange: (r: Range[]) => void; name: string }) {
  const full = isFullDay(value);
  const set = (i: number, j: 0 | 1, v: string) => onChange(value.map((r, k) => (k === i ? ((j ? [r[0], v] : [v, r[1]]) as Range) : r)));
  if (!value.length) return null;
  return (
    <div className="space-y-1.5">
      {full ? (
        <span className="inline-block rounded-lg bg-success/10 px-2.5 py-1.5 text-sm font-semibold text-success">Buka 24 jam</span>
      ) : (
        value.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center gap-1">
            <Time label={`${name} buka`} value={r[0]} onChange={(v) => set(i, 0, v)} />
            <span className="text-muted">–</span>
            <Time label={`${name} tutup`} value={r[1]} onChange={(v) => set(i, 1, v)} />
            {i > 0 && <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} aria-label="Hapus jam ini" className="p-1 text-muted hover:text-danger"><X className="h-4 w-4" /></button>}
            {r[0] === r[1] ? <span className="text-xs text-danger">Jam buka dan tutup sama</span> : r[1] < r[0] && <span className="text-xs text-muted">sampai besoknya</span>}
          </div>
        ))
      )}
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-brand">
        {!full && value.length < 3 && <button type="button" onClick={() => onChange([...value, next(value)])} className="flex items-center gap-1"><Plus className="h-3 w-3" /> Ada istirahat</button>}
        <button type="button" onClick={() => onChange(full ? [DEFAULT] : [FULL_DAY])}>{full ? "Atur jam" : "24 jam"}</button>
      </div>
    </div>
  );
}
function next(v: Range[]): Range {
  const at = Math.min(22, Number(v[v.length - 1][1].slice(0, 2)) + 1);
  return [`${String(at).padStart(2, "0")}:00`, `${String(Math.min(23, at + 4)).padStart(2, "0")}:00`];
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-success" : "bg-line"}`}>
      <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}

function WeekEditor({ week, onChange }: { week: Week; onChange: (w: Week) => void }) {
  // Hari pertama yang buka jadi contoh untuk "samakan semua hari".
  const first = DAY_KEYS.find((k) => week[k].length);
  return (
    <div>
      <ul className="divide-y divide-line">
        {DAY_KEYS.map((k, i) => (
          <li key={k} className="flex items-start gap-2 py-2.5 sm:gap-3">
            <Switch label={`${DAYS[i]} buka`} on={week[k].length > 0} onChange={(on) => onChange({ ...week, [k]: on ? (first ? week[first].map((r) => [...r] as Range) : [DEFAULT]) : [] })} />
            <span className="w-14 shrink-0 pt-0.5 text-sm font-semibold text-heading">{DAYS[i]}</span>
            <div className="min-w-0 flex-1">{week[k].length ? <Ranges name={DAYS[i]} value={week[k]} onChange={(r) => onChange({ ...week, [k]: r })} /> : <span className="inline-block pt-0.5 text-sm text-muted">Tutup</span>}</div>
          </li>
        ))}
      </ul>
      {first && (
        <button type="button" onClick={() => onChange(Object.fromEntries(DAY_KEYS.map((k) => [k, week[k].length ? week[first].map((r) => [...r] as Range) : []])))} className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-brand">
          <Copy className="h-3.5 w-3.5" /> Samakan semua hari buka dengan {DAYS[Number(first) - 1]}
        </button>
      )}
    </div>
  );
}

const MODES: { key: HoursMode; label: string; desc: string }[] = [
  { key: "week", label: "Buka di jam tertentu", desc: "Pilih hari dan jamnya" },
  { key: "appointment", label: "Janji dulu", desc: "Tanpa jam tetap" },
  { key: "paused", label: "Tutup sementara", desc: "Libur panjang, renovasi" },
];

/** Jam buka seperti Google Bisnisku (SQL 133). Mengirim JSON di input tersembunyi "hours_json". */
export function HoursEditor({ value, old, province }: { value: Hours | null; /** Tulisan jam lama sebelum fitur ini. */ old: string | null; province: string }) {
  const [h, setH] = useState<Hours | null>(value ?? parseOldHours(old));
  const zone = shopZone(province).label;
  if (!h)
    return (
      <div className="rounded-2xl border border-dashed border-line p-4">
        <p className="text-sm text-muted">{old ? <>Jam lama Anda: <b className="text-heading">{old}</b>. Pilih yang paling mirip supaya pembeli melihat &ldquo;Buka sekarang&rdquo;.</> : "Pilih yang paling mirip, lalu ubah bila perlu."}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => setH({ mode: "week", week: presetWeek(p), special: [], more: [], reopen: "" })} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold text-heading hover:border-brand/40">{p.label}</button>
          ))}
          <button type="button" onClick={() => setH({ mode: "appointment", week: emptyWeek(), special: [], more: [], reopen: "" })} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold text-heading hover:border-brand/40">Janji dulu</button>
        </div>
      </div>
    );
  const today = todayJakarta();
  const st = openState(h, province);
  const unused = Object.keys(MORE_KINDS).filter((k) => !h.more.some((m) => m.kind === k));
  return (
    <div className="space-y-4">
      <input type="hidden" name="hours_json" value={JSON.stringify(h)} />
      <div className="grid grid-cols-3 gap-2">
        {MODES.map((m) => (
          <button key={m.key} type="button" onClick={() => setH({ ...h, mode: m.key })} className={`rounded-xl border p-2.5 text-left transition ${h.mode === m.key ? "border-brand bg-brand/5 ring-2 ring-brand/15" : "border-line bg-white"}`}>
            <span className="block text-xs font-bold leading-tight text-heading sm:text-sm">{m.label}</span>
            <span className="mt-0.5 block text-[11px] leading-tight text-muted">{m.desc}</span>
          </button>
        ))}
      </div>
      <p className="flex items-center gap-1.5 text-sm" suppressHydrationWarning>
        <Clock className="h-4 w-4 text-gold" /> <span className="text-muted">Pembeli melihat sekarang:</span> <b className={st.open === false ? "text-danger" : "text-success"} suppressHydrationWarning>{st.label}</b> <span className="text-xs text-muted">({zone})</span>
      </p>
      {h.mode === "paused" && (
        <div>
          <label className="label" htmlFor="reopen">Buka lagi tanggal (boleh kosong)</label>
          <input id="reopen" type="date" min={today} value={h.reopen} onChange={(e) => setH({ ...h, reopen: e.target.value })} className="input" />
          <p className="mt-1 text-xs text-muted">Diisi: toko otomatis buka lagi di tanggal itu sesuai jam biasa.</p>
        </div>
      )}
      {h.mode !== "appointment" && (
        <>
          {h.mode === "week" && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              {PRESETS.map((p) => <button key={p.label} type="button" onClick={() => setH({ ...h, week: presetWeek(p) })} className="shrink-0 rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold text-heading hover:border-brand/40">{p.label}</button>)}
            </div>
          )}
          <WeekEditor week={h.week} onChange={(week) => setH({ ...h, week })} />
          <div className="rounded-2xl bg-paper p-3">
            <p className="text-sm font-bold text-heading">Tanggal khusus</p>
            <p className="text-xs text-muted">Libur Lebaran, tanggal merah, atau buka lebih lama. Jam biasa tidak berubah.</p>
            <ul className="mt-2 space-y-2">
              {h.special.map((s, i) => {
                const set = (x: Partial<typeof s>) => setH({ ...h, special: h.special.map((y, k) => (k === i ? { ...y, ...x } : y)) });
                return (
                  <li key={i} className={`rounded-xl border border-line bg-white p-3 ${s.to < today ? "opacity-60" : ""}`}>
                    <div className="flex items-end gap-2">
                      <label className="min-w-0 flex-1 text-xs text-muted">Dari<input type="date" value={s.from} onChange={(e) => set({ from: e.target.value, to: s.to < e.target.value ? e.target.value : s.to })} className="input mt-0.5 py-1.5 text-sm" /></label>
                      <label className="min-w-0 flex-1 text-xs text-muted">Sampai<input type="date" min={s.from} value={s.to} onChange={(e) => set({ to: e.target.value })} className="input mt-0.5 py-1.5 text-sm" /></label>
                      <button type="button" onClick={() => setH({ ...h, special: h.special.filter((_, k) => k !== i) })} aria-label="Hapus tanggal khusus" className="p-2 text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    <input value={s.note} maxLength={60} onChange={(e) => set({ note: e.target.value })} placeholder="Keterangan, mis. Libur Lebaran" className="input mt-2 py-1.5 text-sm" />
                    <div className="mt-2 flex items-start gap-3">
                      <Switch label="Buka di tanggal ini" on={s.ranges.length > 0} onChange={(on) => set({ ranges: on ? [DEFAULT] : [] })} />
                      {s.ranges.length ? <Ranges name="Tanggal khusus" value={s.ranges} onChange={(ranges) => set({ ranges })} /> : <span className="pt-0.5 text-sm font-semibold text-danger">Tutup</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
            {h.special.length < 40 && <button type="button" onClick={() => setH({ ...h, special: [...h.special, { from: today, to: today, ranges: [], note: "" }] })} className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-brand"><CalendarPlus className="h-4 w-4" /> Tambah tanggal khusus</button>}
          </div>
          <details className="rounded-2xl bg-paper p-3" open={h.more.length > 0}>
            <summary className="cursor-pointer text-sm font-bold text-heading">Jam layanan lain (pesan antar, dapur, janji temu)</summary>
            <div className="mt-2 space-y-3">
              {h.more.map((m, i) => (
                <div key={m.kind} className="rounded-xl border border-line bg-white p-3">
                  <div className="flex items-center justify-between"><p className="text-sm font-bold text-heading">{MORE_KINDS[m.kind]}</p><button type="button" onClick={() => setH({ ...h, more: h.more.filter((_, k) => k !== i) })} aria-label="Hapus jam layanan" className="p-1 text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button></div>
                  <WeekEditor week={m.week} onChange={(week) => setH({ ...h, more: h.more.map((x, k) => (k === i ? { ...x, week } : x)) })} />
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                {unused.map((k) => <button key={k} type="button" onClick={() => setH({ ...h, more: [...h.more, { kind: k, week: structuredClone(h.week) }] })} className="flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-heading hover:border-brand/40"><Plus className="h-3 w-3" /> {MORE_KINDS[k]}</button>)}
              </div>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
