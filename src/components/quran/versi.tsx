"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { ChevronRight, Lock, Sparkles } from "lucide-react";
import { TAJWID, kataArab, type Kata, type Tajwid } from "@/lib/quran";
import type { Versi } from "./store";

export const VERSI: { v: Versi; n: string; d: string }[] = [
  { v: "arab", n: "Arab saja", d: "Seperti mushaf cetak" },
  { v: "arti", n: "Arab dan arti", d: "Arti di bawah setiap ayat" },
  { v: "kata", n: "Arti per kata", d: "Arti di bawah setiap kata" },
  { v: "tajwid", n: "Per kata + tajwid", d: "Hukum bacaan berwarna" },
];
/** Versi yang memakai kata.json. */
export const perKata = (v: Versi) => v === "kata" || v === "tajwid";
/** Warna hukum bacaan sebagai variabel, mengikuti warna layar. */
export const warnaTajwid = (gelap: boolean) => Object.fromEntries(TAJWID.map((x, i) => [`--tj${i}`, x.w[gelap ? 1 : 0]])) as Record<string, string>;

/** Safari (semua browser di iPhone) memutus sambungan huruf di batas warna. Penanda sambung U+200D menyambungnya lagi. */
const apel = typeof navigator !== "undefined" && /AppleWebKit/.test(navigator.userAgent) && !/Chrom|Android/.test(navigator.userAgent);
const HARAKAT = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08f0-\u08f3]/g;
/** Dua potongan yang hurufnya bersambung: yang kiri bukan huruf pemutus, yang kanan juga huruf. */
const sambung = (kiri: string, kanan: string) => /[\u0626\u0628\u062a-\u062e\u0633-\u063a\u0640-\u0647\u064a]$/.test(kiri.replace(HARAKAT, "")) && /^[\u0622-\u064a]/.test(kanan.replace(HARAKAT, ""));

/** Potongan teks [awal, akhir] dengan huruf berhukum diwarnai. Tanpa `hukum` = teks biasa. */
export function Huruf({ t, awal, akhir, hukum }: { t: string; awal: number; akhir: number; hukum?: number[] }) {
  const zwj = (i: number) => (apel && hukum && i > awal && i < akhir && sambung(t.slice(awal, i), t.slice(i, akhir)) ? "\u200d" : "");
  const rapi = (i: number, j: number) => zwj(i) + t.slice(i, j).replace(/ /g, "\u00a0") + zwj(j);
  if (!hukum) return rapi(awal, akhir);
  const out: ReactNode[] = [];
  let kini = awal;
  for (let i = 0; i < hukum.length; i += 3) {
    const [a, b] = [Math.max(hukum[i], awal), Math.min(hukum[i + 1], akhir)];
    if (a >= b) continue;
    if (a > kini) out.push(rapi(kini, a));
    out.push(
      <span key={i} style={{ color: `var(--tj${hukum[i + 2]})` }}>
        {rapi(a, b)}
      </span>,
    );
    kini = b;
  }
  if (kini < akhir) out.push(rapi(kini, akhir));
  return out;
}

/** Satu ayat: setiap kata satu kotak, tulisan Arab di atas dan artinya di bawah. `akhir` = nomor ayat. */
export function AyatPerKata({ t, arti, kamus, hukum, nyala, size, akhir }: { t: string; arti: number[]; kamus: string[]; hukum?: number[]; nyala: boolean; size: number; akhir: ReactNode }) {
  const kata = kataArab(t);
  const kecil = Math.min(16, Math.max(11.5, size * 0.42));
  return kata.map(([i, j], n) => (
    <Fragment key={n}>
      <span data-w className={`mb-1.5 inline-block rounded-lg px-0.5 text-center align-top ${nyala ? "bg-[var(--q-hot)]" : ""}`}>
        <span className="q-arab block whitespace-nowrap" style={{ fontSize: size, lineHeight: 1.95 }}>
          <Huruf t={t} awal={i} akhir={j} hukum={hukum} />
          {n === kata.length - 1 && (
            <>
              {"\u00a0"}
              {akhir}
            </>
          )}
        </span>
        <span lang="id" dir="ltr" className="mx-auto block w-min max-w-[8.5em] min-w-full px-0.5 leading-tight text-balance text-[var(--q-arti)]" style={{ fontSize: kecil }}>
          {(kamus[arti[n]] ?? "").replace(/\//g, "/\u200b")}
        </span>
      </span>{" "}
    </Fragment>
  ));
}

/** Hukum bacaan di satu ayat, digabung per tempat: hukum yang melewati dua kata ditulis sekali. */
function daftarHukum(t: string, hukum: number[]) {
  const out: [number, number, number][] = [];
  for (let i = 0; i < hukum.length; i += 3) {
    const o = out.at(-1);
    if (o && o[2] === hukum[i + 2] && (o[2] === 4 || o[2] === 5) && /^[ \u0627\u0649]*$/.test(t.slice(o[1], hukum[i])) && t.slice(o[1], hukum[i]).includes(" ")) o[1] = hukum[i + 1];
    else out.push([hukum[i], hukum[i + 1], hukum[i + 2]]);
  }
  const kata = kataArab(t);
  return out.map(([a, b, h]) => {
    const k = kata.filter(([i, j]) => i < b && j > a);
    return { h, awal: k[0][0], akhir: k[k.length - 1][1], a, b };
  });
}
export function HukumAyat({ t, hukum, onPick }: { t: string; hukum: number[]; /** Buka cara membaca hukum ini. */ onPick: (h: number) => void }) {
  const l = daftarHukum(t, hukum);
  if (!l.length) return null;
  return (
    <details className="rounded-2xl bg-paper px-4 ring-1 ring-line" style={warnaTajwid(false)}>
      <summary className="flex min-h-13 cursor-pointer items-center text-[15px] font-semibold text-heading">Hukum bacaan di ayat ini ({l.length})</summary>
      <ul className="divide-y divide-line pb-2">
        {l.map((x, n) => (
          <li key={n}>
            <button type="button" data-no-busy onClick={() => onPick(x.h)} aria-label={`${TAJWID[x.h].n}, lihat cara membacanya`} className="flex w-full items-center gap-3 py-1.5 text-left">
            <span className="min-w-0 flex-1">
              <b className="block text-sm" style={{ color: `var(--tj${x.h})` }}>
                {TAJWID[x.h].n}
              </b>
              <span className="block text-xs leading-snug text-muted">{TAJWID[x.h].d}</span>
            </span>
            <span lang="ar" dir="rtl" className="q-arab shrink-0 text-xl" style={{ lineHeight: 2 }}>
              <Huruf t={t} awal={x.awal} akhir={x.akhir} hukum={[x.a, x.b, x.h]} />
            </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Petunjuk warna di bawah halaman, hanya hukum yang ada di halaman itu. Ketuk satu = cara membacanya. */
export function PetunjukWarna({ ada, onPick }: { ada: number[]; onPick: (h: number) => void }) {
  return (
    <section aria-label="Arti warna" className="mt-3 rounded-2xl border border-[var(--q-line)] bg-[var(--q-card)] px-4 py-3">
      <b className="block text-sm">Ketuk warnanya untuk belajar cara membaca</b>
      <div className="mt-2 flex flex-wrap gap-2 text-[13px] font-semibold">
        {ada.map((i) => (
          <button key={i} type="button" data-no-busy onClick={() => onPick(i)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-current px-3" style={{ color: `var(--tj${i})` }}>
            <span aria-hidden className="h-3 w-3 rounded-full bg-current" />
            {TAJWID[i].n}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Empat versi dengan contoh asli dari QS. Al-Ikhlas ayat 1. */
export function PilihVersi({ value, ayat, terbuka, onPick }: { value: Versi; ayat: string; terbuka: boolean; onPick: (v: Versi) => void }) {
  const [a, b] = kataArab(ayat).slice(-2);
  // Contoh warna: qalqalah di huruf dal terakhir.
  const dal = ayat.lastIndexOf("\u062f");
  return (
    <div className="grid grid-cols-2 gap-2" style={warnaTajwid(false)}>
      {VERSI.map((x, i) => (
        <button key={x.v} type="button" data-no-busy aria-pressed={value === x.v} onClick={() => onPick(x.v)} className={`relative rounded-2xl p-2 text-left ${value === x.v ? "bg-gold-soft ring-2 ring-gold" : "bg-paper ring-1 ring-line"}`}>
          <span aria-hidden className="grid h-[5.6rem] content-center justify-items-center rounded-xl border-2 border-[#7a1d1c] bg-[#fffcf2] text-[#2a1d1c] outline-1 -outline-offset-4 outline-gold/60">
            <span dir="rtl" className="flex justify-center gap-2 text-center">
              {[
                [a, "Allah"],
                [b, "Esa"],
              ].map(([k, n]) => (
                <span key={n as string}>
                  <span className="q-arab block text-xl" style={{ lineHeight: 1.75 }}>
                    <Huruf t={ayat} awal={(k as [number, number])[0]} akhir={(k as [number, number])[1]} hukum={x.v === "tajwid" ? [dal, dal + 2, 1] : undefined} />
                  </span>
                  {perKata(x.v) && <span className="block text-[10px] leading-none text-[#7a1d1c]">{n as string}</span>}
                </span>
              ))}
            </span>
            {x.v === "arti" && <span className="mt-0.5 text-[10px] leading-none text-[#7a1d1c]">Allah Yang Maha Esa</span>}
          </span>
          <b className="mt-2 block px-1 text-sm text-heading">
            {i + 1}. {x.n}
          </b>
          <span className="block px-1 text-xs text-muted">{x.d}</span>
          {perKata(x.v) && !terbuka && (
            <span className="mt-1 flex items-center gap-1 px-1 text-[11px] font-semibold text-[#8A6414]">
              <Lock className="h-3 w-3 shrink-0" /> Coba di Al-Fatihah & juz 30
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Halaman di luar contoh untuk paket Gratis: ayatnya tetap terbaca, arti per katanya ditawarkan. */
export function TawaranVersi({ v, onCoba }: { v: Versi; onCoba: () => void }) {
  return (
    <div className="mb-2 rounded-2xl border border-gold bg-gold-soft px-4 py-3 text-heading">
      <p className="flex items-start gap-2 text-sm leading-snug">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
        <span>
          <b>{v === "tajwid" ? "Arti per kata dan warna tajwid" : "Arti per kata"}</b> di halaman ini terbuka di Plus. Sekarang tampil Arab saja.
        </span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link href="/fitur-plus" className="btn-gold !min-h-10 !px-4 !py-2 !text-sm">
          Lihat Plus
        </Link>
        <button type="button" data-no-busy onClick={onCoba} className="btn-ghost !min-h-10 !px-4 !py-2 !text-sm">
          Coba gratis di juz 30
        </button>
      </div>
    </div>
  );
}
export type { Kata, Tajwid };
