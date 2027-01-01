"use client";

import { useState, useTransition } from "react";
import { Moon } from "lucide-react";
import { closeDay, reopenDay } from "@/app/actions/day-close";
import { toast } from "@/components/toast";
import { FOODS, type FoodKey } from "@/lib/avatar";
import { halfDone, type FeedPlan, type FoodPlan } from "@/lib/feed-plan";

/** Berapa lagi supaya separuhnya selesai. */
const toHalf = (p: FoodPlan) => Math.max(1, Math.ceil(p.total / 2)) - p.done;

/**
 * "Tutup hari ini" (Ridha, 1 Jan 2027): untuk malam saat jadwalnya memang tidak selesai. Yang separuhnya selesai tetap jadi makanan,
 * tugas yang tersisa boleh pindah ke besok, kebiasaan yang lewat cukup dicatat lewat. Bisa dibuka lagi sebelum hari berganti.
 */
export function CloseDay({ plan, closed, eaten, name }: { plan: FeedPlan; closed: boolean; eaten: FoodKey[]; name: string }) {
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  // Yang tidak ikut dipindah. Bawaannya semua ikut.
  const [stay, setStay] = useState<string[]>([]);
  const move = plan.rencana.items.filter((i) => !i.done && i.move);
  const fixed = plan.rencana.items.filter((i) => !i.done && !i.move);
  const passed = plan.kebiasaan.items.filter((i) => !i.done);

  const close = () =>
    start(async () => {
      const r = await closeDay(move.filter((i) => !stay.includes(i.id)).map((i) => i.id)).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof closeDay>>);
      if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      setOpen(false);
      toast(`Hari ini ditutup.${r.moved ? ` ${r.moved} tugas pindah ke besok.` : ""} Selamat istirahat 🌙`);
      if (r.closer) toast(r.closer);
      if (r.stuck) toast(`${r.stuck} tugas belum bisa dipindah. Buka tugasnya untuk mengatur jadwalnya.`, "error");
    });
  const reopen = () =>
    start(async () => {
      const r = await reopenDay().catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof reopenDay>>);
      toast(r.ok ? "Hari ini dibuka lagi." : (r.error ?? "Belum terbuka. Coba lagi."), r.ok ? "ok" : "error");
    });

  if (closed)
    return (
      <div id="tutup-hari" className="mt-3 flex scroll-mt-24 items-center gap-3 rounded-2xl bg-white p-3.5 text-ink shadow-soft">
        <span className="text-xl" aria-hidden>🌙</span>
        <p className="min-w-0 flex-1 text-sm">
          <b className="block text-heading">Hari ini sudah ditutup</b>
          <span className="text-xs text-muted">{passed.length ? `${passed.length} kebiasaan lewat hari ini. Tidak apa-apa, besok mulai lagi.` : "Selamat istirahat. Besok mulai lagi."}</span>
        </p>
        <button type="button" data-no-busy disabled={busy} onClick={reopen} className="min-h-11 shrink-0 px-2 text-xs font-semibold text-brand disabled:opacity-60">
          {busy ? "Membuka..." : "Buka lagi"}
        </button>
      </div>
    );

  if (!open)
    return (
      <button id="tutup-hari" type="button" data-no-busy onClick={() => setOpen(true)} className="mt-3 flex min-h-12 w-full scroll-mt-24 items-center justify-center gap-2 rounded-2xl bg-white/90 text-sm font-bold text-heading shadow-soft">
        <Moon className="h-4 w-4" /> Tutup hari ini
      </button>
    );

  return (
    <div id="tutup-hari" className="reveal-in mt-3 scroll-mt-24 rounded-2xl bg-white p-3.5 text-ink shadow-soft">
      <p className="text-sm font-bold text-heading">Tutup hari ini?</p>
      <p className="mt-0.5 text-xs text-muted">Yang separuhnya sudah selesai tetap jadi makanan {name}.</p>
      <ul className="mt-2 divide-y divide-line text-sm">
        {FOODS.map((f) => {
          const p = plan[f.key];
          const ate = eaten.includes(f.key);
          const ok = p.reported && halfDone(p);
          return (
            <li key={f.key} className="flex items-center gap-2 py-2">
              <span aria-hidden>{f.emoji}</span>
              <span className="min-w-0 flex-1 font-semibold">
                {f.label} {p.total > 0 && <span className="font-normal text-muted">{p.done}/{p.total}</span>}
              </span>
              <span className={`text-right text-xs font-semibold ${ate || ok ? "text-success" : "text-muted"}`}>{ate ? "Sudah disuapkan" : ok ? "Bisa disuapkan" : p.total > 1 && toHalf(p) > 0 ? `Lewat, kurang ${toHalf(p)} lagi` : "Lewat"}</span>
            </li>
          );
        })}
      </ul>
      {move.length > 0 && (
        <fieldset className="mt-2 rounded-xl bg-paper p-3">
          <legend className="sr-only">Tugas yang dipindah ke besok</legend>
          <p className="text-xs font-bold text-heading">Pindahkan ke besok</p>
          {move.map((i) => (
            <label key={i.id} className="flex min-h-11 items-center gap-2.5 text-sm">
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand" checked={!stay.includes(i.id)} onChange={(e) => setStay((s) => (e.target.checked ? s.filter((x) => x !== i.id) : [...s, i.id]))} />
              <span className="min-w-0 flex-1 break-words">
                {i.title}
                {i.note && <span className="block text-xs text-muted">{i.note}</span>}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {fixed.length > 0 && <p className="mt-2 text-xs text-muted">Tetap mengikuti jadwalnya sendiri: {fixed.map((i) => i.title).join(", ")}.</p>}
      {passed.length > 0 && <p className="mt-2 text-xs text-muted">Kebiasaan yang lewat hari ini: {passed.map((i) => i.title).join(", ")}. Besok mulai lagi.</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" data-no-busy disabled={busy} onClick={() => setOpen(false)} className="btn-ghost flex-1 py-3">Nanti dulu</button>
        <button type="button" data-no-busy disabled={busy} onClick={close} className="btn-primary flex-1 py-3 disabled:opacity-60">{busy ? "Menutup..." : "Tutup hari ini"}</button>
      </div>
      <p className="mt-2 text-center text-[11px] text-muted">Bisa dibuka lagi sebelum jam 24.00 WIB.</p>
    </div>
  );
}
