"use client";

import { Info } from "@/components/info";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { removePlan, savePlan, setDay } from "@/app/actions/shift";
import { DAY_LABEL, daysText, hm, type RosterRow, type ShiftPlan } from "@/lib/shift";

export type Person = { id: string; name: string; hint: string };
type Draft = { id: string | null; name: string; start: string; end: string; days: number[]; note: string; people: Record<string, string> };
const PRESET: Pick<Draft, "name" | "start" | "end">[] = [{ name: "Pagi", start: "07:00", end: "15:00" }, { name: "Siang", start: "15:00", end: "22:00" }, { name: "Malam", start: "22:00", end: "07:00" }];
const DUTIES = ["Kasir", "Stok", "Dapur", "Pelayan", "Kurir", "Kebersihan"];
const ALL = [1, 2, 3, 4, 5, 6, 7];

export function Schedule({ plans, people, roster, week, today }: { plans: ShiftPlan[]; people: Person[]; roster: RosterRow[]; week: string[]; today: string }) {
  const [draft, setDraft] = useState<Draft | null>(plans.length ? null : { id: null, ...PRESET[0], days: ALL, note: "", people: {} });
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const [cell, setCell] = useState<{ plan: string; day: string } | null>(null);
  const router = useRouter();
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? "Anggota";
  const act = (f: () => Promise<{ error?: string }>, ok: string, after?: () => void) =>
    start(async () => {
      setErr("");
      const r = await f();
      if (r.error) return setErr(r.error);
      toast(ok);
      after?.();
      router.refresh();
    });
  const d = draft;
  const set = (p: Partial<Draft>) => setDraft((x) => (x ? { ...x, ...p } : x));
  const openCell = cell ? plans.find((p) => p.id === cell.plan) : null;

  return (
    <div className="space-y-5">
      <section className="card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-heading">Jadwal shift</h2>
          {!d && <button type="button" onClick={() => { const p = PRESET[Math.min(plans.length, 2)]; setErr(""); setDraft({ id: null, ...p, days: ALL, note: "", people: {} }); }} className="btn-primary px-3 py-2 text-sm"><Plus className="h-4 w-4" /> Tambah shift</button>}
        </div>
        {!d && (
          <ul className="mt-3 divide-y divide-line">
            {plans.map((p) => (
              <li key={p.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-heading">{p.name} <span className="font-normal text-muted">{hm(p.start_time)}–{hm(p.end_time)} · {daysText(p.days)}</span></p>
                  <p className="text-sm text-muted">{p.people.length ? p.people.map((x) => `${nameOf(x.user_id)}${x.duty ? ` (${x.duty})` : ""}`).join(", ") : "Belum ada orangnya"}</p>
                </div>
                <button type="button" aria-label={`Ubah ${p.name}`} onClick={() => { setErr(""); setDraft({ id: p.id, name: p.name, start: p.start_time.slice(0, 5), end: p.end_time.slice(0, 5), days: p.days, note: p.note ?? "", people: Object.fromEntries(p.people.map((x) => [x.user_id, x.duty ?? ""])) }); }} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-brand"><Pencil className="h-4 w-4" /></button>
                <button type="button" aria-label={`Hapus ${p.name}`} disabled={busy} onClick={async () => { if (await askConfirm(`Yakin hapus shift ${p.name}? Riwayat shift yang sudah lewat tetap tersimpan.`)) act(() => removePlan(p.id), "Jadwal dihapus"); }} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
        {d && (
          <div className="mt-3 space-y-4">
            {!d.id && <div className="flex flex-wrap gap-2">{PRESET.map((p) => <button key={p.name} type="button" onClick={() => set(p)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${d.name === p.name ? "border-brand bg-brand text-white" : "border-line text-heading"}`}>{p.name}</button>)}</div>}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className="col-span-2 text-xs text-muted">Nama shift<input value={d.name} onChange={(e) => set({ name: e.target.value })} maxLength={40} className="input" /></label>
              <label className="text-xs text-muted">Mulai<input type="time" value={d.start} onChange={(e) => set({ start: e.target.value })} className="input" /></label>
              <label className="text-xs text-muted">Selesai<input type="time" value={d.end} onChange={(e) => set({ end: e.target.value })} className="input" /></label>
            </div>
            {d.end <= d.start && d.end && <p className="text-xs text-muted">Selesai keesokan harinya.</p>}
            <div>
              <p className="label">Hari</p>
              <div className="flex flex-wrap gap-1.5">{ALL.map((n) => <button key={n} type="button" aria-pressed={d.days.includes(n)} onClick={() => set({ days: d.days.includes(n) ? d.days.filter((x) => x !== n) : [...d.days, n].sort() })} className={`rounded-xl border px-3 py-2 text-xs font-semibold ${d.days.includes(n) ? "border-brand bg-brand/5 text-brand" : "border-line text-muted"}`}>{DAY_LABEL[n - 1]}</button>)}</div>
            </div>
            <div>
              <p className="label">Siapa saja di shift ini</p>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {people.map((p) => {
                  const on = p.id in d.people;
                  return (
                    <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
                      <label className="flex min-w-0 flex-1 items-center gap-3 text-sm">
                        <input type="checkbox" checked={on} onChange={() => setDraft((x) => { if (!x) return x; const n = { ...x.people }; if (on) delete n[p.id]; else n[p.id] = ""; return { ...x, people: n }; })} className="h-5 w-5" />
                        <span className="min-w-0"><b className="block truncate text-heading">{p.name}</b><span className="block truncate text-xs text-muted">{p.hint}</span></span>
                      </label>
                      {on && <input list="duties" value={d.people[p.id]} onChange={(e) => set({ people: { ...d.people, [p.id]: e.target.value } })} maxLength={40} placeholder="Tugasnya, mis. Kasir" className="input w-40 py-2 text-sm" aria-label={`Tugas ${p.name}`} />}
                    </li>
                  );
                })}
              </ul>
              <datalist id="duties">{DUTIES.map((x) => <option key={x} value={x} />)}</datalist>
              <p className="mt-1.5 text-xs text-muted">Orangnya belum ada? Tambahkan dulu di <Link href="/bisnis/tim" className="font-semibold text-brand">Tim</Link>. Yang membuka Kasir perlu peran Kasir di sana.</p>
            </div>
            <label className="block text-xs text-muted">Yang perlu dikerjakan di shift ini (opsional)<textarea value={d.note} onChange={(e) => set({ note: e.target.value })} maxLength={500} rows={3} className="input" placeholder={"mis.\nBuka toko dan nyalakan mesin kopi\nCek stok susu"} /></label>
            {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={busy || !d.name.trim() || !d.days.length} onClick={() => act(() => savePlan({ ...d, people: Object.entries(d.people).map(([user, duty]) => ({ user, duty })) }), "Jadwal tersimpan ✓", () => setDraft(null))} className="btn-primary flex-1 disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Simpan jadwal</button>
              {plans.length > 0 && <button type="button" onClick={() => { setErr(""); setDraft(null); }} className="btn-ghost">Batal</button>}
            </div>
          </div>
        )}
      </section>

      {plans.length > 0 && !d && (
        <section className="card p-5">
          <h2 className="font-bold text-heading">7 hari ke depan<Info>Ketuk satu kotak untuk meliburkan atau menukar orang di tanggal itu saja.</Info></h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] border-separate border-spacing-1 text-xs">
              <thead><tr><th className="w-20" />{week.map((x) => <th key={x} className={`pb-1 font-semibold ${x === today ? "text-brand" : "text-muted"}`}>{DAY_LABEL[(new Date(`${x}T00:00:00Z`).getUTCDay() || 7) - 1]} {Number(x.slice(8))}</th>)}</tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id}>
                    <th className="pr-1 text-left align-top font-semibold text-heading">{p.name}</th>
                    {week.map((x) => {
                      const who = roster.filter((r) => r.plan_id === p.id && r.day === x);
                      const on = cell?.plan === p.id && cell.day === x;
                      return (
                        <td key={x} className="align-top">
                          <button type="button" onClick={() => { setErr(""); setCell(on ? null : { plan: p.id, day: x }); }} className={`min-h-12 w-full rounded-lg px-1.5 py-1 text-left leading-tight ${on ? "ring-2 ring-brand" : ""} ${who.length ? "bg-gold-soft/60 text-heading" : "bg-paper text-muted"}`}>
                            {who.length ? who.map((w) => <span key={w.user_id} className="block truncate">{w.name.split(" ")[0]}</span>) : "–"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cell && openCell && (
            <div className="mt-3 rounded-2xl bg-paper p-3">
              <p className="text-sm font-bold text-heading">{openCell.name}, {DAY_LABEL[(new Date(`${cell.day}T00:00:00Z`).getUTCDay() || 7) - 1]} {Number(cell.day.slice(8))}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {people.map((p) => {
                  const on = roster.some((r) => r.plan_id === cell.plan && r.day === cell.day && r.user_id === p.id);
                  return <button key={p.id} type="button" disabled={busy} aria-pressed={on} onClick={() => act(() => setDay(cell.plan, cell.day, p.id, !on), on ? `${p.name.split(" ")[0]} libur di tanggal ini` : `${p.name.split(" ")[0]} masuk di tanggal ini`)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{on ? "✓ " : "+ "}{p.name.split(" ")[0]}</button>;
                })}
              </div>
              <p className="mt-2 text-xs text-muted">Orangnya langsung dapat pemberitahuan.</p>
              {err && <p className="mt-1 text-xs font-semibold text-danger">{err}</p>}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
