"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { Info } from "@/components/info";
import { feedTumbu } from "@/app/actions/game";
import { toast } from "@/components/toast";
import { FOODS, FOOD_HREF, SNACKS, sourceText, type Feed, type FoodSource, type MealKey, type Meals } from "@/lib/avatar";
import { POINT_SNACK, type SnackState } from "@/lib/game";
import { feedPraise } from "@/lib/praise";
import { todayJakarta } from "@/lib/format";

type State = "kosong" | "siap" | "makan";

/**
 * Menyuapi Teman Tumbuh (Ridha, 31 Des 2026, SQL 166). Laporan yang terisi menyiapkan makanan, member yang menyuapkannya.
 * kosong = buka isiannya, siap = ketuk untuk menyuapi, makan = sudah. Sisa dua hari terakhir ikut tombol "Suapi semua".
 */
export function MealRow({ feed, meals, sources, snacks, name, first, night, weekFilled }: { feed: Feed; meals: Meals; sources: FoodSource[]; snacks: SnackState[] | null; name: string; first: string; night: boolean; weekFilled: number }) {
  // Yang baru disuapkan, sebelum halaman selesai dimuat ulang.
  const [ate, setAte] = useState<string[]>([]);
  const [busy, start] = useTransition();
  const today = todayJakarta();
  const waiting = meals.waiting.filter((w) => !ate.includes(`${w.day}|${w.kind}`));
  const isEaten = (k: MealKey) => meals.today.includes(k) || ate.includes(`${today}|${k}`);
  const stateOf = (k: MealKey): State => (isEaten(k) ? "makan" : waiting.some((w) => w.day === today && w.kind === k) ? "siap" : "kosong");
  const fed = Math.min(4, [...FOODS, ...SNACKS].filter((f) => isEaten(f.key)).length);
  const older = waiting.filter((w) => w.day !== today).length;

  // Asal makanan: yang menunggu dan yang sudah disuapkan hari ini, supaya jelas kenapa ada (Ridha, 1 Jan 2027).
  const shown = [...FOODS, ...SNACKS].filter((f) => isEaten(f.key)).map((f) => ({ day: today, kind: f.key as MealKey })).concat(waiting);
  const origins = shown.flatMap((w) => {
    const from = sources.filter((s) => s.day === w.day && s.kind === w.kind);
    if (!from.length) return [];
    const f = [...FOODS, ...SNACKS].find((x) => x.key === w.kind)!;
    return [{ id: `${w.day}|${w.kind}`, emoji: f.emoji, label: f.label, when: w.day === today ? "" : w.day === todayJakarta(-1) ? "kemarin" : "2 hari lalu", text: sourceText(from[0]), more: from.length - 1 }];
  });

  const eat = (kind?: MealKey) =>
    start(async () => {
      const r = await feedTumbu(kind ? today : undefined, kind).catch(() => ({ ok: false, eaten: 0, points: 0, error: "Koneksi terputus. Coba lagi." }));
      if (!r.ok) return toast(r.error ?? "Belum bisa menyuapi.", "error");
      const list = kind ? waiting.filter((w) => w.day === today && w.kind === kind) : waiting;
      setAte((x) => [...x, ...list.map((w) => `${w.day}|${w.kind}`)]);
      window.dispatchEvent(new CustomEvent("eclub:avatar-mood", { detail: { mood: "girang", ms: 5000 } }));
      const reports = FOODS.filter((f) => feed[f.key]).length;
      toast(`${feedPraise(kind ?? list[0]?.kind ?? "rencana", reports, name, first)}${r.points ? ` +${r.points} poin` : ""}`);
    });

  const text = night ? "text-white/80" : "text-heading/80";
  return (
    <>
      <p className={`mb-2 flex items-center justify-between text-xs font-semibold ${text}`}>
        <span>
          Makan hari ini: {fed}/4{fed >= 4 ? " · kenyang!" : ""}
          <Info title={`Cara memberi makan ${name}`} light={night}>
            <span className="block">Makanan siap sendiri dari kegiatanmu. Kamu tinggal menyuapinya.</span>
            <span className="mt-2 block">🍚 <b>Tugas</b>: rencana selesai, tugas selesai atau di-ACC, jualan, stok, dan produksi.</span>
            <span className="mt-1.5 block">🥗 <b>Kebiasaan</b>: kebiasaan, tantangan, dan ibadah di Ikhtiar Langit.</span>
            <span className="mt-1.5 block">🍎 <b>Syukur</b>: tulis sendiri satu hal yang kamu syukuri.</span>
            <span className="mt-1.5 block">🥛 <b>Uang</b>: catat uangmu sendiri. Uang dari kasir atau tugas tercatat otomatis, jadi dihitung sebagai Tugas. Tidak ada uang hari ini? Pilih &quot;Tidak ada uang masuk atau keluar hari ini&quot;, tetap dihitung.</span>
            <span className="mt-2 block">Belum sempat menyuapi? Makanannya menunggu sampai 2 hari.</span>
          </Info>
        </span>
        <span>{weekFilled}/7 hari minggu ini</span>
      </p>
      <div className="grid grid-cols-4 gap-2">
        {FOODS.map((f) => {
          const s = stateOf(f.key);
          const cls = `relative flex min-h-16 w-full flex-col items-center rounded-2xl px-1 py-2 text-center transition active:scale-95 ${
            s === "makan" ? "bg-gold text-white shadow-soft" : s === "siap" ? "bg-white text-heading shadow-soft ring-2 ring-gold" : night ? "bg-white/10 text-white/70 hover:bg-white/20" : "bg-white/70 text-muted hover:bg-white"
          }`;
          const body = (
            <>
              <span className={`text-xl ${s === "kosong" ? "opacity-50 grayscale" : ""}`}>{f.emoji}</span>
              <span className="mt-0.5 text-[10px] leading-tight font-semibold">{f.label}</span>
              {s === "siap" && <span className="mt-1 rounded-full bg-brand px-2 py-0.5 text-[10px] leading-tight font-bold text-white">Suapi</span>}
              {s === "makan" && <Check className="absolute top-1 right-1 h-3.5 w-3.5" strokeWidth={3} aria-label="sudah disuapi" />}
            </>
          );
          return s === "siap" ? (
            <button key={f.key} type="button" data-no-busy disabled={busy} onClick={() => eat(f.key)} aria-label={`Suapi ${f.label}`} className={`${cls} disabled:opacity-60`}>
              {body}
            </button>
          ) : (
            <Link key={f.key} href={FOOD_HREF[f.key]} className={cls}>
              {body}
            </Link>
          );
        })}
      </div>
      {waiting.length > 0 && (
        <button type="button" data-no-busy disabled={busy} onClick={() => eat()} className="btn-primary mt-3 w-full py-3 disabled:opacity-60">
          {busy ? "Nyam..." : waiting.length > 1 ? `Suapi semua (${waiting.length})` : `Suapi ${name}`}
        </button>
      )}
      {older > 0 && <p className={`mt-1 text-center text-[11px] ${text}`}>Termasuk {older} makanan dari hari sebelumnya.</p>}
      {origins.length > 0 && (
        <div className={`mt-3 rounded-2xl px-3 py-2.5 text-xs ${night ? "bg-white/10 text-white/85" : "bg-white/70 text-heading/85"}`}>
          <p className="font-bold">Asal makanannya</p>
          <ul className="mt-1 space-y-1">
            {origins.map((o) => (
              <li key={o.id} className="break-words">
                {o.emoji} <b>{o.label}</b>{o.when && ` (${o.when})`}: {o.text}{o.more > 0 && ` dan ${o.more} lainnya`}
              </li>
            ))}
          </ul>
        </div>
      )}
      {snacks && (
        <div className="mt-3">
          <p className={`mb-1.5 text-xs font-semibold ${text}`}>
            🍪 Camilan
            <Info title={`Camilan ${name}`} light={night}>
              Tambahan dari belajar, langkah mimpi, dan cerita. Camilan ikut mengenyangkan, dan yang bertanda +{POINT_SNACK} memberi poin saat disuapkan.
            </Info>
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {SNACKS.map((f) => {
              const s = stateOf(f.key);
              const st = snacks.find((x) => x.key === f.key)?.state;
              const cls = `relative flex min-h-11 w-full items-center gap-1.5 rounded-xl px-2 py-1.5 text-left text-[10px] leading-tight font-semibold transition active:scale-95 ${
                s === "siap" ? "bg-white text-heading ring-2 ring-gold" : s === "makan" ? (night ? "bg-gold/30 text-white" : "bg-gold-soft text-heading") : night ? "bg-white/5 text-white/70 hover:bg-white/15" : "bg-white/50 text-muted hover:bg-white"
              }`;
              const body = (
                <>
                  <span aria-hidden className={`text-base ${s === "kosong" ? "opacity-50 grayscale" : ""}`}>{f.emoji}</span>
                  <span className="min-w-0 flex-1">{f.label}</span>
                  {s === "makan" && <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-label="sudah disuapi" />}
                  {s === "siap" && st === "ambil" && <span className="absolute -top-1.5 -right-1 rounded-full bg-brand px-1.5 py-0.5 font-bold text-white">+{POINT_SNACK}</span>}
                  {s === "siap" && st === "kunci" && <Lock className="h-3 w-3 shrink-0 text-gold" aria-label="Poinnya khusus Plus" />}
                </>
              );
              return s === "siap" ? (
                <button key={f.key} type="button" data-no-busy disabled={busy} onClick={() => eat(f.key)} aria-label={`Suapi ${f.label}`} className={`${cls} disabled:opacity-60`}>
                  {body}
                </button>
              ) : (
                <Link key={f.key} href={f.href} className={cls}>
                  {body}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
