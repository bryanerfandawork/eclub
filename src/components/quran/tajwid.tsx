"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Square, Volume2 } from "lucide-react";
import { toast } from "@/components/toast";
import { TAJWID, namaAyat, nomor } from "@/lib/quran";
import contoh from "@/lib/quran-tajwid-contoh.json";
import { alamat } from "./audio";
import { Lembar } from "./lembar";
import { Huruf, warnaTajwid } from "./versi";

/** Penjelasan setiap hukum, urutannya sama dengan TAJWID. Contoh ayatnya dari scripts/quran/contoh_tajwid.py. */
const CARA: { kapan: string; huruf?: string; cara: string[]; ingat: string }[] = [
  {
    kapan: "Ada nun atau mim dengan tanda tasydid di atasnya.",
    huruf: "نّ مّ",
    cara: ["Tekan huruf nun atau mimnya.", "Keluarkan suara lewat hidung, seperti bergumam.", "Tahan dengungnya 2 ketukan, baru lanjut ke huruf berikutnya."],
    ingat: "Jangan buru-buru. Dengungnya harus terdengar jelas.",
  },
  {
    kapan: "Ada salah satu dari lima huruf ini dan hurufnya mati, atau dibaca mati karena berhenti di situ.",
    huruf: "ب ج د ط ق",
    cara: ["Baca hurufnya sampai tertutup rapat.", "Lepaskan dengan pantulan pendek, seperti bola yang membal sekali.", "Di tengah kata pantulannya ringan. Saat berhenti di akhir ayat pantulannya lebih jelas."],
    ingat: "Pantulannya jangan berubah menjadi bunyi e atau a yang panjang.",
  },
  {
    kapan: "Nun mati atau tanwin bertemu salah satu dari 15 huruf ini. Juga saat mim mati bertemu ba.",
    huruf: "ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك",
    cara: ["Untuk nun mati atau tanwin: ujung lidah jangan menempel, siapkan mulut ke huruf berikutnya.", "Untuk mim mati bertemu ba: bibir bertemu dengan ringan.", "Dengungkan lewat hidung 2 ketukan, lalu masuk ke huruf berikutnya."],
    ingat: "Bunyi nunnya samar, di antara jelas dan melebur.",
  },
  {
    kapan: "Nun mati atau tanwin bertemu huruf ba. Di mushaf ada tanda mim kecil.",
    huruf: "ب",
    cara: ["Ganti bunyi nun menjadi mim.", "Rapatkan bibir dengan ringan dan dengungkan 2 ketukan.", "Buka bibir untuk membaca huruf ba."],
    ingat: "Bunyi n tidak terdengar lagi. Yang terdengar bunyi m.",
  },
  {
    kapan: "Nun mati atau tanwin di akhir kata, lalu kata berikutnya diawali ya, nun, mim, atau wau. Juga saat mim mati bertemu mim.",
    huruf: "ي ن م و",
    cara: ["Lewati bunyi nun atau tanwinnya.", "Langsung masuk ke huruf berikutnya, seolah huruf itu dobel.", "Tahan sambil berdengung 2 ketukan."],
    ingat: "Kalau nun dan huruf itu ada di satu kata, seperti kata dunya, nunnya dibaca jelas.",
  },
  {
    kapan: "Nun mati atau tanwin di akhir kata, lalu kata berikutnya diawali lam atau ra.",
    huruf: "ل ر",
    cara: ["Lewati bunyi nun atau tanwinnya.", "Langsung masuk ke lam atau ra, seolah huruf itu dobel.", "Lanjutkan tanpa dengung dan tanpa ditahan."],
    ingat: "Tidak ada suara dari hidung sama sekali.",
  },
  {
    kapan: "Bacaan panjang di akhir kata, lalu kata berikutnya diawali hamzah.",
    cara: ["Panjangkan suaranya 4 atau 5 ketukan.", "Jaga suaranya rata, tidak naik turun.", "Baru masuk ke hamzah di kata berikutnya."],
    ingat: "Pilih satu panjang, 4 atau 5, lalu pakai yang sama sampai selesai membaca.",
  },
  {
    kapan: "Bacaan panjang bertemu hamzah di kata yang sama.",
    cara: ["Panjangkan suaranya 4 atau 5 ketukan.", "Jaga suaranya rata.", "Baca hamzahnya dengan jelas."],
    ingat: "Tidak boleh dibaca pendek, karena itu namanya wajib.",
  },
  {
    kapan: "Bacaan panjang bertemu huruf bertasydid atau huruf mati di kata yang sama. Juga pada huruf pembuka surat, seperti alif lam mim.",
    cara: ["Panjangkan suaranya 6 ketukan, paling panjang di antara semua bacaan.", "Jaga napas dan suara tetap rata.", "Tekan huruf bertasydid sesudahnya."],
    ingat: "Ambil napas dulu sebelum membacanya.",
  },
];

/** Panduan cara membaca setiap hukum. `awal` = hukum yang langsung terbuka. */
export function LembarTajwid({ awal = null, onClose, onSuara }: { awal?: number | null; onClose: () => void; /** Suara penuntun dimatikan dulu supaya tidak bertabrakan. */ onSuara?: () => void }) {
  const [buka, setBuka] = useState<number | null>(awal ?? 0);
  const [bunyi, setBunyi] = useState<string | null>(null);
  const el = useRef<HTMLAudioElement | null>(null);
  const baris = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (awal) baris.current?.scrollIntoView({ block: "start" });
    return () => el.current?.pause();
  }, [awal]);
  const henti = () => {
    el.current?.pause();
    el.current = null;
    setBunyi(null);
  };
  const putar = (k: string, g: number, alt = false) => {
    henti();
    onSuara?.();
    // Al-Husary: paling pelan dan jelas untuk belajar.
    const a = new Audio(alamat("husary", g, alt));
    el.current = a;
    setBunyi(k);
    a.onended = () => el.current === a && henti();
    a.onerror = () => {
      if (el.current !== a) return;
      if (!alt && navigator.onLine) return putar(k, g, true);
      henti();
      toast(navigator.onLine ? "Suaranya belum bisa diputar. Coba lagi sebentar." : "Suara butuh internet.", "error");
    };
    a.play().catch(() => {});
  };
  return (
    <Lembar title="Cara membaca tajwid" onClose={onClose} tall>
      <p className="text-sm leading-relaxed text-muted">Ketuk satu hukum untuk melihat caranya, lalu dengarkan contohnya dan tirukan. 1 ketukan kira-kira selama membuka satu jari.</p>
      <ul className="mt-3 space-y-2" style={warnaTajwid(false)}>
        {TAJWID.map((x, i) => {
          const c = CARA[i];
          const on = buka === i;
          return (
            <li key={i} ref={i === awal ? baris : undefined} className={`scroll-mt-2 rounded-2xl ring-1 ${on ? "bg-white ring-gold" : "bg-paper ring-line"}`}>
              <button type="button" data-no-busy aria-expanded={on} onClick={() => { henti(); setBuka(on ? null : i); }} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left">
                <span aria-hidden className="h-4 w-4 shrink-0 rounded-full" style={{ background: `var(--tj${i})` }} />
                <span className="min-w-0 flex-1">
                  <b className="block text-[15px]" style={{ color: `var(--tj${i})` }}>
                    {x.n}
                  </b>
                  {!on && <span className="block truncate text-xs text-muted">{x.d}</span>}
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-muted transition ${on ? "rotate-180" : ""}`} />
              </button>
              {on && (
                <div className="space-y-3 px-4 pb-4 text-sm leading-relaxed text-ink">
                  <div>
                    <b className="block text-heading">Kapan dibaca begini</b>
                    {c.kapan}
                    {c.huruf && (
                      <span lang="ar" dir="rtl" className="q-arab mt-1 block rounded-xl bg-paper px-3 text-center text-2xl" style={{ lineHeight: 1.9, wordSpacing: "0.35em" }}>
                        {c.huruf}
                      </span>
                    )}
                  </div>
                  <div>
                    <b className="block text-heading">Cara membacanya</b>
                    <ol className="mt-1 space-y-1.5">
                      {c.cara.map((y, n) => (
                        <li key={n} className="flex gap-2.5">
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{n + 1}</span>
                          <span>{y}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <b className="block text-heading">Contoh, ayo tirukan</b>
                    <ul className="mt-1 space-y-2">
                      {contoh[i].map((y) => {
                        const k = `${i}-${y.s}:${y.a}`;
                        return (
                          <li key={k} className="rounded-xl border border-gold/50 bg-[#fffcf2] p-3">
                            <span lang="ar" dir="rtl" className="q-arab block text-center text-3xl" style={{ lineHeight: 2 }}>
                              <Huruf t={y.t} awal={0} akhir={y.t.length} hukum={y.w} />
                            </span>
                            <span className="block text-center">
                              Dibaca: <b>{y.baca}</b>
                            </span>
                            <span className="block text-center text-xs text-muted">
                              {y.arti} · {namaAyat(y.s, y.a)}
                            </span>
                            <button type="button" data-no-busy onClick={() => (bunyi === k ? henti() : putar(k, nomor(y.s, y.a)))} className="btn-ghost mt-2 w-full">
                              {bunyi === k ? <Square className="h-4 w-4 fill-current" /> : <Volume2 className="h-4 w-4" />} {bunyi === k ? "Hentikan" : "Dengarkan ayatnya"}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <p className="rounded-xl bg-gold-soft px-3 py-2 text-heading">
                    <b>Ingat:</b> {c.ingat}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 rounded-2xl bg-paper p-4 text-xs leading-relaxed text-muted">Suara contoh: Mahmoud Al-Husary, dibacakan satu ayat utuh. Tulisan &quot;Dibaca&quot; hanya bantuan, bunyi yang tepat ikuti suara qarinya. Hukum lain, seperti mad biasa 2 ketukan, belum diwarnai. Panduan ini belum diperiksa ustadz, jadi tetap belajar bersama guru mengaji.</p>
    </Lembar>
  );
}
