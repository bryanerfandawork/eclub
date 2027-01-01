"use client";

import Link from "next/link";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Bookmark, BookmarkCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, GraduationCap, Headphones, LayoutTemplate, Lock, NotebookPen, Pause, Play, Square, Star, Type, WifiOff, X } from "lucide-react";
import { toast } from "@/components/toast";
import { DATA_URL, JUZ_30, PAGES, SOURCES, SURAT, ayatKe, cobaVersi, gabungLain, juzOf, keyOf, namaAyat, nomor, pageOf, pageRange, pagesOn, resumeAt, targetOf, validAyat, type Kata, type Log, type QData, type Tajwid } from "@/lib/quran";
import { todayJakarta } from "@/lib/format";
import { QARI, qariOf, useAudio } from "./audio";
import { Lembar } from "./lembar";
import { Pilih } from "./pilih";
import { LembarTajwid } from "./tajwid";
import { HURUF_MAX, HURUF_MIN, simpanOffline, usePref, useQuran, type Pref, type Tema, type Versi } from "./store";
import { AyatPerKata, HukumAyat, PetunjukWarna, PilihVersi, TawaranVersi, perKata, warnaTajwid } from "./versi";

type Arti = { latin: string[][]; arti: string[][]; catatan: Record<string, string> };
type Buka = null | "pilih" | "tampilan" | "suara" | "berhenti" | "rutin" | "akhir" | "halaman" | { ayat: number } | { /** Cara membaca tajwid, dibuka di hukum ini. */ hukum: number | null };

const TEMA: Record<Tema, { label: string; bg: string; card: string; ink: string; muted: string; line: string; hot: string; /** Kertas halaman mushaf. */ kertas: string; /** Arti per kata. */ arti: string }> = {
  terang: { label: "Terang", bg: "#faf7f5", card: "#ffffff", ink: "#2a1d1c", muted: "#6d6461", line: "#ece5e1", hot: "#fbe9bd", kertas: "#fffcf2", arti: "#7a1d1c" },
  krem: { label: "Krem", bg: "#f3e9d2", card: "#faf3e1", ink: "#33261a", muted: "#6f5f4b", line: "#e2d3b3", hot: "#f0dba6", kertas: "#fbf3dd", arti: "#6f2a1c" },
  gelap: { label: "Gelap", bg: "#171413", card: "#211d1b", ink: "#f2ebe4", muted: "#b0a59d", line: "#38312e", hot: "#4a3a1c", kertas: "#211d1b", arti: "#e3c98f" },
};
const arab = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
/** Tanda waqaf menempel pada kata sebelumnya, supaya tidak jatuh sendirian di baris baru. */
const rapat = (t: string) => t.replace(/ (?=[\u06d6-\u06ed])/g, "\u00a0");
/** Jarak baris di tampilan halaman. */
const LARIK = 2.1;
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)));
const ambil = async <T,>(f: string): Promise<T> => {
  const r = await fetch(`${DATA_URL}/${f}`);
  if (!r.ok) throw new Error(f);
  return (await r.json()) as T;
};
/** Besar huruf arti dan Latin mengikuti huruf Arabnya. */
const hurufArti = (n: number) => Math.min(24, Math.max(12, n * 0.5));
/** Halaman depan Al-Qur'an di Ikhtiar Langit. */
const DEPAN = "/amalan?tab=quran";
/** Tempat satu ayat di layar. Di tampilan per kata, tingginya dihitung dari kotak-kotak katanya. */
const kotak = (el: Element) => {
  const w = el.querySelectorAll("[data-w]");
  return w.length ? { top: w[0].getBoundingClientRect().top, bottom: w[w.length - 1].getBoundingClientRect().bottom } : el.getBoundingClientRect();
};
/** Duduk membaca yang sama selama jedanya di bawah 30 menit. */
const DIAM = 30 * 60_000;

export function Reader() {
  const router = useRouter();
  const q = useSearchParams();
  const [pref, setPref] = usePref();
  const { data, status, limits, tahu, change, sync } = useQuran({ onPoints: (n) => toast(`+${n} poin. Barakallah 🌿`) });
  const [teks, setTeks] = useState<string[][] | null>(null);
  const [arti, setArti] = useState<Arti | null>(null);
  const [kata, setKata] = useState<Kata | null>(null);
  const [tajwid, setTajwid] = useState<Tajwid | null>(null);
  const [siap, setSiap] = useState(false);
  const [salah, setSalah] = useState(false);
  const [page, setPage] = useState<number | null>(null);
  const [buka, setBuka] = useState<Buka>(null);
  /** Sedang memilih ayat tempat berhenti. */
  const [pilihStop, setPilihStop] = useState(false);
  const [sorot, setSorot] = useState<number | null>(null);
  const t = TEMA[pref.tema];

  // ---------- Teks ----------
  const muat = useCallback(() => {
    setSalah(false);
    ambil<string[][]>("arab.json").then(setTeks).catch(() => setSalah(true));
    // Arti dan huruf ditunggu sebentar (paling lama 4 detik), supaya layar tidak bergeser dari ayat yang dituju.
    const isi = ambil<Arti>("arti.json").then(setArti).catch(() => {});
    const huruf = document.fonts?.load('30px "LPMQ"', "\u0628").catch(() => {});
    void Promise.race([Promise.all([isi, huruf]), new Promise((r) => setTimeout(r, 4000))]).then(() => setSiap(true));
  }, []);
  useEffect(muat, [muat]);
  // Arti per kata dan warna tajwid baru diambil saat versinya dipilih.
  const [macet, setMacet] = useState(false);
  const butuhKata = perKata(pref.mode) && !kata;
  const butuhTajwid = pref.mode === "tajwid" && !tajwid;
  useEffect(() => {
    if (macet) return;
    if (butuhKata) ambil<Kata>("kata.json").then(setKata).catch(() => setMacet(true));
    if (butuhTajwid) ambil<Tajwid>("tajwid.json").then(setTajwid).catch(() => setMacet(true));
  }, [butuhKata, butuhTajwid, macet]);
  useEffect(() => {
    if (!teks || !arti) return;
    const id = setTimeout(simpanOffline, 4000);
    return () => clearTimeout(id);
  }, [teks, arti]);

  // ---------- Bacaan rutin dan surat lain (Ridha, 1 Jan 2027) ----------
  /** null = sedang membaca rutin. Angka = surat lain yang dipilih, bacaan rutin tidak ikut bergeser. */
  const [lain, setLain] = useState<number | null>(null);
  const suratLain = useRef<number | null>(null);
  /** Ayat tempat bacaan ini dibuka. */
  const dibuka = useRef<number | null>(null);
  const bergerak = useRef(false);
  /** Halaman yang baru ditandai selesai: tempat rutin sudah di halaman sesudahnya. */
  const tamat = useRef<number | null>(null);
  /** Ayat yang diberi tanda di layar: tempat berhenti terakhir. */
  const [tanda, setTanda] = useState<number | null>(null);
  /** Di halaman yang dibuka, catatan tidak mundur ke ayat pertama halaman hanya karena layarnya disentuh. */
  const jaga = useCallback((g: number) => {
    const o = dibuka.current;
    return o && pageOf(...ayatKe(o)) === pageOf(...ayatKe(g)) ? Math.max(o, g) : g;
  }, []);

  // ---------- Riwayat duduk membaca ----------
  const ses = useRef<(Log & { seen: number }) | null>(null);
  /** Dicatat bila ada halaman selesai, tanda berhenti, atau membaca paling sedikit 20 detik. */
  const catat = useCallback(
    (g: number, x: { page?: number; mark?: boolean } = {}, more?: (d: QData, at: string) => Partial<QData>) => {
      const ms = Date.now();
      const at = new Date(ms).toISOString();
      const [s, a] = ayatKe((g = jaga(g)));
      const day = todayJakarta();
      const o = ses.current;
      if (!o || ms - o.seen > DIAM || o.day !== day) ses.current = { id: uuid(), day, start: at, end: at, f: [s, a], t: [s, a], p: [], m: false, seen: ms };
      const c = ses.current!;
      c.seen = ms;
      c.end = at;
      c.t = [s, a];
      if (x.page && !c.p.includes(x.page)) c.p = [...c.p, x.page];
      c.m = !!x.mark;
      const real = c.p.length > 0 || c.m || ms - Date.parse(c.start) >= 20_000;
      const log: Log = { id: c.id, day: c.day, start: c.start, end: c.end, f: c.f, t: c.t, p: c.p, m: c.m, n: true };
      const k = suratLain.current;
      // Bacaan rutin ikut maju. Selama belum berpindah dari tempat dibuka, catatannya dibiarkan, supaya catatan baru dari HP lain tidak tertimpa.
      if (k === null && g !== dibuka.current) bergerak.current = true;
      const maju = k === null && bergerak.current && tamat.current !== pageOf(s, a);
      change((d) => ({
        ...d,
        last: { s, a, at },
        // Membuka surat lain tidak pernah menggeser bacaan rutin.
        stop: maju ? { s, a, at }  : d.stop,
        lain: k !== null && real ? gabungLain(d.lain, [{ k, s, a, at }]) : d.lain,
        logs: real ? [log, ...d.logs.filter((l) => l.id !== c.id)] : d.logs,
        ...more?.(d, at),
      }));
    },
    [change, jaga],
  );
  // ---------- Ayat yang dipilih selalu paling atas ----------
  /** Ayat yang harus berada tepat di bawah kepala halaman. Dilepas begitu layar disentuh. */
  const jangkar = useRef<number | null>(null);
  const kepala = useRef<HTMLElement>(null);
  const isi = useRef<HTMLDivElement>(null);
  const ekor = useRef<HTMLDivElement>(null);
  const ratakan = useCallback((behavior: ScrollBehavior = "instant") => {
    const g = jangkar.current;
    if (!g || !kepala.current || !ekor.current) return;
    const [s, a] = ayatKe(g);
    const ayat = document.querySelector<HTMLElement>(`[data-g="${g}"]`);
    const el = a === 1 ? ayat?.closest("section") : ayat;
    if (!el) return;
    const y = g === pageRange(pageOf(s, a))[0] ? 0 : Math.max(0, window.scrollY + kotak(el).top - kepala.current.offsetHeight - 12);
    // Ayat di ujung halaman tetap bisa naik ke atas: ruang kosong ditambah secukupnya di bawah.
    const bawah = window.scrollY + ekor.current.getBoundingClientRect().top;
    ekor.current.style.height = `${y ? Math.max(0, Math.ceil(y + window.innerHeight - bawah)) : 0}px`;
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior });
  }, []);
  const terbuka = !!teks && !!page && !!data;
  useEffect(() => {
    if (!terbuka || !isi.current) return;
    // Arti atau huruf yang datang belakangan mengubah tinggi halaman: diratakan lagi.
    const ro = new ResizeObserver(() => ratakan());
    ro.observe(isi.current);
    const lepas = () => (jangkar.current = null);
    const macam = ["touchstart", "wheel", "pointerdown", "keydown"] as const;
    macam.forEach((k) => window.addEventListener(k, lepas, { capture: true, passive: true }));
    return () => {
      ro.disconnect();
      macam.forEach((k) => window.removeEventListener(k, lepas, { capture: true }));
    };
  }, [terbuka, ratakan]);
  useEffect(() => {
    // Browser mengembalikan posisi gulir lama saat lembar pilihan ditutup, sehingga ayatnya bergeser.
    const lama = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = lama;
    };
  }, []);

  /** Ayat paling atas yang sedang terlihat. */
  const terlihat = useCallback((): number | null => {
    if (jangkar.current) return jangkar.current;
    for (const el of document.querySelectorAll<HTMLElement>("[data-g]")) if (kotak(el).bottom > 110) return Number(el.dataset.g);
    return null;
  }, []);
  const pageRef = useRef(page);
  pageRef.current = page;
  const simpanTempat = useCallback(() => {
    if (!pageRef.current || !ses.current) return;
    const c = ses.current;
    const g = jaga(terlihat() ?? pageRange(pageRef.current)[0]);
    // Tanda berhenti yang baru dipasang tidak digeser oleh layar yang masih terbuka.
    if (c.m || (nomor(c.t[0], c.t[1]) === g && Date.now() - c.seen < 20_000)) return;
    catat(g);
  }, [catat, jaga, terlihat]);
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && simpanTempat();
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      simpanTempat();
    };
  }, [simpanTempat]);

  // ---------- Pindah tempat ----------
  const goto = useCallback(
    (g: number, mark = true) => {
      const [s, a] = ayatKe(g);
      const p = pageOf(s, a);
      const awal = g === pageRange(p)[0];
      tamat.current = null;
      setPage(p);
      setSorot(awal && !mark ? null : g);
      catat(g);
      jangkar.current = g;
      requestAnimationFrame(() => requestAnimationFrame(() => ratakan()));
    },
    [catat, ratakan],
  );
  const masuk = useCallback((k: number | null, di: number, t: number | null) => {
    suratLain.current = k;
    setLain(k);
    dibuka.current = di;
    bergerak.current = false;
    ses.current = null;
    setTanda(t);
  }, []);
  // Catatan akun ditunggu dulu bila HP ini belum mengenal bacaan rutinnya, paling lama 5 detik. Tanpa ini, surat yang
  // dibuka di HP baru bisa disangka bacaan rutin dan menimpa yang ada di akun.
  const [lewat, setLewat] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLewat(true), 5000);
    return () => clearTimeout(id);
  }, []);
  const kenal = status === "synced" || status === "local";
  /** Buka tempat yang dipilih. Di luar halaman bacaan rutin = surat lain, kecuali memang belum punya bacaan rutin. */
  const bukaDi = useCallback(
    (d: QData, g: number, mark: boolean, k = ayatKe(g)[0]) => {
      const l = d.last && nomor(d.last.s, d.last.a) > 1 ? d.last : null;
      const r = d.stop ?? l;
      const rutin = r && nomor(r.s, r.a);
      // Catatan lama yang belum punya tanda: tempat terakhir dibuka dijadikan bacaan rutin sebelum surat lain dibuka.
      if (!d.stop && l) change((x) => ({ ...x, stop: x.stop ?? l }));
      if (!rutin && kenal) {
        masuk(null, g, null);
        bergerak.current = true;
      } else if (rutin && pageOf(...ayatKe(rutin)) === pageOf(...ayatKe(g))) masuk(null, rutin, rutin);
      else {
        const x = d.lain.find((y) => y.k === k);
        masuk(k, g, x ? nomor(x.s, x.a) : null);
      }
      goto(g, mark);
    },
    [change, goto, kenal, masuk],
  );
  const bukaRutin = useCallback(
    (d: QData) => {
      const r = resumeAt(d);
      const g = nomor(r.s, r.a);
      masuk(null, g, d.stop ? g : null);
      goto(g, !!d.stop);
    },
    [goto, masuk],
  );
  // Tempat awal: alamat (?s=2&a=255 atau ?hal=10), lalu bacaan rutin.
  const mulai = useRef(false);
  useEffect(() => {
    if (mulai.current || !data || !teks || !siap || (!data.stop && !kenal && status !== "offline" && !lewat)) return;
    mulai.current = true;
    const [s, a, hal] = [Number(q.get("s")), Number(q.get("a") ?? 1), Number(q.get("hal"))];
    const k = Number(q.get("k"));
    if (validAyat(s, a)) bukaDi(data, nomor(s, a), a > 1, validAyat(k, 1) ? k : s);
    else if (hal >= 1 && hal <= PAGES) bukaDi(data, pageRange(Math.round(hal))[0], false);
    else bukaRutin(data);
  }, [data, teks, siap, q, bukaDi, bukaRutin, kenal, status, lewat]);
  // Bacaan rutin yang lebih baru datang dari HP lain selagi layar belum disentuh: langsung ke sana.
  useEffect(() => {
    if (!mulai.current || suratLain.current !== null || bergerak.current || !jangkar.current || !data?.stop) return;
    if (nomor(data.stop.s, data.stop.a) !== dibuka.current) bukaRutin(data);
  }, [data, bukaRutin]);
  /** Mushaf dibuka dari kanan ke kiri: halaman berikutnya datang dari kiri. */
  const geser = useCallback(
    (n: number) => {
      if (!page || page + n < 1 || page + n > PAGES) return;
      goto(pageRange(page + n)[0], false);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) isi.current?.animate([{ transform: `translateX(${n > 0 ? -48 : 48}px)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 200, easing: "ease-out" });
    },
    [page, goto],
  );

  // ---------- Menandai selesai & berhenti ----------
  const day = todayJakarta();
  const today = data ? pagesOn(data.logs, day) : 0;
  const target = data ? targetOf(data, day) : 1;
  const selesai = useCallback(
    (p: number, lanjut = true) => {
      if (!data) return;
      const n = pagesOn(data.logs, day) + (data.logs.some((l) => l.day === day && l.p.includes(p)) ? 0 : 1);
      const all = new Set([...data.read, p]);
      const rutin = suratLain.current === null;
      const khatam = rutin && all.size >= PAGES && data.read.length < PAGES;
      const next = p < PAGES ? pageRange(p + 1)[0] : 1;
      catat(pageRange(p)[1], { page: p }, (d, at) => {
        // Surat lain masuk target harian dan riwayat, tetapi tidak mengubah tempat rutin dan hitungan khatam.
        if (!rutin) return {};
        const [s, a] = ayatKe(next);
        return { stop: { s, a, at }, ...(khatam ? { read: [], round: d.round + 1, khatam: d.khatam + 1, finish: null, prefsAt: at } : { read: [...new Set([...d.read, p])].sort((x, y) => x - y) }) };
      });
      if (rutin) {
        dibuka.current = next;
        bergerak.current = true;
        setTanda(next);
      }
      tamat.current = p;
      if (khatam) toast(`Alhamdulillah, khatam ke-${data.khatam + 1} 🤲`);
      else if (n === target) toast(`Target hari ini tercapai, ${n} halaman 🌿`);
      else toast(n > target ? `${n} halaman hari ini 🌿` : `${n} dari ${target} halaman hari ini`);
      if (p === PAGES) setBuka("akhir");
      else if (lanjut) goto(next, false);
    },
    [catat, data, day, goto, target],
  );

  // ---------- Suara ----------
  /** Versi yang benar-benar tampil: di luar contoh Gratis atau selagi datanya dimuat, ayatnya tampil Arab saja. */
  const terkunci = perKata(pref.mode) && tahu && !limits.full && !!page && !cobaVersi(page);
  const versi: Versi = perKata(pref.mode) && (terkunci || butuhKata || butuhTajwid) ? "arab" : pref.mode;
  const modeRef = useRef(versi);
  modeRef.current = versi;
  const dariAwal = useRef<number | null>(null);
  const selesaiRef = useRef(selesai);
  selesaiRef.current = selesai;
  const onAyat = useCallback(
    (g: number) => {
      const p = pageOf(...ayatKe(g));
      const lama = pageRef.current;
      if (g === pageRange(p)[0]) {
        // Satu halaman didengar utuh dari ayat pertama sampai terakhir = halaman itu selesai.
        if (lama && lama === p - 1 && dariAwal.current === lama) selesaiRef.current(lama, false);
        dariAwal.current = p;
      } else if (dariAwal.current !== p) dariAwal.current = null;
      if (p !== lama) goto(g);
      else {
        setSorot(g);
        requestAnimationFrame(() => {
          // Halaman yang pas satu layar tidak perlu bergerak selama ayatnya terlihat.
          const el = document.querySelector(`[data-g="${g}"]`);
          const r = el && kotak(el);
          if (modeRef.current !== "arti" && r && r.top > 60 && r.bottom < window.innerHeight - 170) return;
          jangkar.current = g;
          ratakan("smooth");
        });
      }
    },
    [goto, ratakan],
  );
  /** Suara sampai An-Nas ayat terakhir. */
  const onAkhir = () => {
    if (dariAwal.current === PAGES) selesai(PAGES);
    else setBuka("akhir");
  };
  const audio = useAudio(pref, onAyat, onAkhir, () => toast(navigator.onLine ? "Suaranya belum bisa diputar. Coba qari lain." : "Suara butuh internet. Teksnya tetap bisa dibaca.", "error"));
  const putar = (g: number) => {
    setPilihStop(false);
    dariAwal.current = null;
    audio.play(g);
  };

  const berhenti = useCallback(
    (g: number) => {
      audio.stop();
      setPilihStop(false);
      setSorot(g);
      dibuka.current = g;
      bergerak.current = true;
      tamat.current = null;
      setTanda(g);
      catat(g, { mark: true });
      setBuka("berhenti");
      navigator.vibrate?.(30);
    },
    [audio, catat],
  );
  const tekanBerhenti = () => {
    if (audio.now) return berhenti(audio.now);
    setPilihStop(!pilihStop);
  };
  const ketuk = (g: number) => (pilihStop ? berhenti(g) : setBuka({ ayat: g }));

  // Layar HP tidak mati sendiri selama membaca.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const on = () => document.visibilityState === "visible" && navigator.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    void on();
    document.addEventListener("visibilitychange", on);
    return () => {
      document.removeEventListener("visibilitychange", on);
      void lock?.release().catch(() => {});
    };
  }, []);

  // ---------- Satu halaman mushaf pas satu layar ----------
  const lembarMushaf = useRef<HTMLDivElement>(null);
  const kaki = useRef<HTMLElement>(null);
  const [pasnya, setPasnya] = useState(20);
  /** Besar huruf selama layar dicubit. Baru disimpan saat jari diangkat. */
  const [cubit, setCubit] = useState<number | null>(null);
  const besar = cubit ?? (pref.pas ? pasnya : pref.sizeArab);
  const ukuran = cubit ?? pref.size;
  const mencubit = cubit !== null;
  useLayoutEffect(() => {
    if (!terbuka || versi !== "arab" || !pref.pas || mencubit) return;
    const ukur = () => {
      const el = lembarMushaf.current;
      if (!el || !kepala.current || !kaki.current) return;
      const ruang = window.innerHeight - kepala.current.offsetHeight - kaki.current.offsetHeight - 16;
      // Huruf terbesar yang masih muat. Di bawah 17 sudah sulit dibaca, jadi halamannya digulir saja.
      let [lo, hi] = [17, 34];
      while (hi - lo > 0.25) {
        const m = (lo + hi) / 2;
        el.style.fontSize = `${m}px`;
        if (el.offsetHeight <= ruang) lo = m;
        else hi = m;
      }
      el.style.fontSize = `${lo}px`;
      setPasnya(lo);
    };
    ukur();
    window.addEventListener("resize", ukur);
    return () => window.removeEventListener("resize", ukur);
  }, [terbuka, page, siap, versi, pref.pas, mencubit, lain]);

  // Cubit dua jari: huruf mengecil atau membesar, dan kata di antara kedua jari tetap di tempatnya.
  const tahan = useRef<{ el: Element; bagian: number; y: number } | null>(null);
  const kini0 = useRef(besar);
  kini0.current = versi === "arab" ? besar : ukuran;
  const simpanCubit = useRef<(n: number) => void>(() => {});
  simpanCubit.current = (n) => setPref(versi === "arab" ? { sizeArab: n, pas: false } : { size: n });
  useLayoutEffect(() => {
    const h = tahan.current;
    if (cubit === null || !h?.el.isConnected) return;
    const r = h.el.getBoundingClientRect();
    window.scrollBy({ top: r.top + r.height * h.bagian - h.y, behavior: "instant" });
  }, [cubit]);
  useEffect(() => {
    const el = isi.current;
    if (!terbuka || !el) return;
    let awal: { jarak: number; n: number } | null = null;
    let baru: number | null = null;
    let raf = 0;
    const jarak = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const mulai = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      const [x, y] = [(e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2];
      const di = document.elementFromPoint(x, y);
      const kata = di?.closest("[data-w],[data-k],[data-g]") ?? (e.touches[0].target as Element).closest?.("[data-w],[data-k],[data-g]");
      const r = kata?.getBoundingClientRect();
      tahan.current = kata && r ? { el: kata, bagian: r.height ? (y - r.top) / r.height : 0, y } : null;
      awal = { jarak: Math.max(20, jarak(e.touches)), n: kini0.current };
    };
    const gerak = (e: TouchEvent) => {
      if (!awal || e.touches.length < 2) return;
      // Tanpa ini browser ikut memperbesar seluruh layar.
      if (e.cancelable) e.preventDefault();
      const rasio = jarak(e.touches) / awal.jarak;
      // Dua jari yang hanya bergoyang belum dianggap mencubit.
      if (baru === null && Math.abs(rasio - 1) < 0.04) return;
      baru = Math.round(Math.min(HURUF_MAX, Math.max(HURUF_MIN, awal.n * rasio)) * 2) / 2;
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          if (baru !== null) setCubit(baru);
        });
    };
    const selesaiCubit = (e: TouchEvent) => {
      if (!awal || e.touches.length > 1) return;
      cancelAnimationFrame(raf);
      raf = 0;
      if (baru !== null) simpanCubit.current(baru);
      awal = null;
      baru = null;
      setCubit(null);
    };
    el.addEventListener("touchstart", mulai, { passive: true });
    el.addEventListener("touchmove", gerak, { passive: false });
    el.addEventListener("touchend", selesaiCubit);
    el.addEventListener("touchcancel", selesaiCubit);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("touchstart", mulai);
      el.removeEventListener("touchmove", gerak);
      el.removeEventListener("touchend", selesaiCubit);
      el.removeEventListener("touchcancel", selesaiCubit);
    };
  }, [terbuka]);

  // Geser jari, arahnya seperti membalik mushaf: ke kanan = halaman berikutnya.
  const jari = useRef<{ x: number; y: number } | null>(null);

  // ---------- Kembali: selalu ke halaman depan Al-Qur'an ----------
  // Tombol kembali HP, geser, dan panah di atas lewat jalan yang sama. Layar penutup tampil seketika dan
  // menahan ketukan kedua, supaya tidak ikut menekan tombol kembali di halaman berikutnya.
  const [menutup, setMenutup] = useState(false);
  const pergi = useRef(false);
  const bukaRef = useRef(buka);
  bukaRef.current = buka;
  const keDepan = useRef(() => {});
  keDepan.current = () => {
    if (!pergi.current) {
      pergi.current = true;
      setMenutup(true);
      simpanTempat();
      void sync();
      router.replace(DEPAN);
    }
    // Kembali ditekan lagi sebelum halamannya terbuka: tetap ke halaman depan Al-Qur'an.
    else if (window.location.pathname !== "/quran") router.push(DEPAN);
  };
  useEffect(() => {
    if (!window.history.state?.eclubQuran) window.history.pushState({ eclubQuran: true }, "");
    // Selama ada lembar terbuka, kembali hanya menutup lembarnya (use-back-guard).
    const pop = () => !bukaRef.current && keDepan.current();
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      if (!pergi.current) return;
      const tahan = document.createElement("div");
      tahan.style.cssText = "position:fixed;inset:0;z-index:9999";
      document.body.append(tahan);
      setTimeout(() => tahan.remove(), 600);
    };
  }, []);
  const keluar = () => {
    if (menutup) return;
    setMenutup(true);
    window.history.back();
    // Jaga-jaga bila browser tidak mengabari perpindahan riwayatnya.
    setTimeout(() => !pergi.current && keDepan.current(), 700);
  };
  // Halaman depannya disiapkan selagi membaca, supaya kembali terasa langsung.
  useEffect(() => {
    if (page) router.prefetch(DEPAN, { kind: PrefetchKind.FULL });
  }, [page, router]);
  /** Dijalankan sesudah lembar benar-benar tertutup, supaya riwayat browser tidak bertabrakan. */
  const sesudah = useRef<(() => void) | null>(null);
  const tutup = () => {
    setBuka(null);
    bukaRef.current = null;
    const f = sesudah.current;
    sesudah.current = null;
    f?.();
  };

  const kelompok = useMemo(() => {
    if (!page) return [];
    const [a, b] = pageRange(page);
    const out: { s: number; list: number[] }[] = [];
    for (let g = a; g <= b; g++) {
      const [s] = ayatKe(g);
      if (out.at(-1)?.s === s) out.at(-1)!.list.push(g);
      else out.push({ s, list: [g] });
    }
    return out;
  }, [page]);
  const rutinDi = data?.stop ?? null;
  /** Tempat rutin ikut diberi tanda saat membaca surat lain. */
  const stop = (g: number) => g === tanda || (lain !== null && !!rutinDi && g === nomor(rutinDi.s, rutinDi.a));
  const marks = useMemo(() => new Set(data?.marks.map((m) => nomor(m.s, m.a))), [data?.marks]);
  const vars = { "--q-bg": t.bg, "--q-card": t.card, "--q-ink": t.ink, "--q-muted": t.muted, "--q-line": t.line, "--q-hot": t.hot, "--q-kertas": t.kertas, "--q-arti": t.arti, ...warnaTajwid(pref.tema === "gelap") } as React.CSSProperties;

  if (!teks || !page || !data)
    return (
      <main className="grid min-h-dvh place-items-center bg-paper p-6 text-center">
        {salah ? (
          <div>
            <p className="font-bold text-heading">Teks Al-Qur&apos;an belum termuat</p>
            <p className="mt-1 text-sm text-muted">Periksa internet sebentar. Setelah sekali terbuka, bisa dibaca tanpa internet.</p>
            <button type="button" data-no-busy onClick={muat} className="btn-primary mt-4">
              Coba lagi
            </button>
            <Link href={DEPAN} replace className="mt-3 block text-sm font-semibold text-brand">
              Kembali
            </Link>
          </div>
        ) : (
          <p className="text-sm text-muted" role="status">
            Membuka Al-Qur&apos;an…
          </p>
        )}
      </main>
    );

  const [awal] = pageRange(page);
  const [s0, a0] = ayatKe(awal);
  const kini = sorot && pageOf(...ayatKe(sorot)) === page ? ayatKe(sorot) : ([s0, a0] as [number, number]);
  const gantiVersi = (mode: Versi) => {
    // Ayat yang menyala atau yang awalnya terlihat di bagian atas didahulukan. Kata pertamanya bisa sebaris
    // dengan akhir ayat sebelumnya, jadi "ayat teratas" saja akan mundur satu ayat setiap kali berganti.
    const atas = kepala.current?.getBoundingClientRect().bottom ?? 0;
    const tampak = [...document.querySelectorAll<HTMLElement>("[data-g]")].filter((el) => {
      const y = kotak(el).top;
      return y >= atas - 8 && y < window.innerHeight * 0.45;
    });
    const el = tampak.find((x) => Number(x.dataset.g) === sorot) ?? tampak[0];
    const g = el ? Number(el.dataset.g) : terlihat();
    setPref({ mode });
    // Tetap di ayat yang sama saat tampilannya berganti.
    if (g) {
      jangkar.current = g;
      requestAnimationFrame(() => requestAnimationFrame(() => ratakan()));
    }
  };
  const keRutin = () => {
    audio.stop();
    simpanTempat();
    bukaRutin(data);
  };
  /** Ayat yang sedang dibaca, untuk dijadikan bacaan rutin. */
  const diSini = () => jaga(audio.now ?? terlihat() ?? awal);
  const sudah = data.logs.some((l) => l.day === day && l.p.includes(page));

  return (
    <main style={vars} className="min-h-dvh bg-[var(--q-bg)] text-[var(--q-ink)]">
      {menutup && (
        <div role="status" className="fixed inset-0 z-[60] grid place-items-center bg-paper text-sm font-semibold text-muted">
          Kembali ke halaman Al-Qur&apos;an…
        </div>
      )}
      <header ref={kepala} className="sticky top-0 z-30 bg-brand pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 py-1.5">
          <button type="button" data-no-busy onClick={keluar} aria-label="Kembali ke halaman depan Al-Qur'an" className="grid h-11 w-11 shrink-0 place-items-center rounded-full">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button type="button" data-no-busy onClick={() => setBuka("pilih")} aria-label="Pilih surat, ayat, juz, atau halaman" className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-white/12 px-3">
            <span className="min-w-0 text-center leading-tight">
              <b className="block truncate text-[15px]">{SURAT[kini[0] - 1].n}</b>
              <span className="block text-xs text-white/80">
                Juz {juzOf(...kini)} · Halaman {page}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0" />
          </button>
          <button type="button" data-no-busy onClick={() => setBuka("tampilan")} aria-label="Atur huruf dan tampilan" className="grid h-11 w-11 shrink-0 place-items-center rounded-full">
            <Type className="h-5 w-5" />
          </button>
        </div>
        {lain !== null && (
          <div className="bg-gold text-heading">
            <div className="mx-auto flex max-w-2xl items-center gap-2 px-3 py-1">
              <p className="min-w-0 flex-1 text-xs leading-tight">
                <b className="block">Bacaan lain</b>
                <span className="block truncate">
                  {rutinDi ? `Rutin: ${SURAT[rutinDi.s - 1].n} ${rutinDi.a}` : "Bacaan rutinmu tidak berubah"}
                </span>
              </p>
              <button type="button" data-no-busy onClick={keRutin} className="min-h-10 shrink-0 rounded-full bg-brand px-3 text-xs font-bold text-white">
                Ke rutin
              </button>
              <button type="button" data-no-busy onClick={() => setBuka("rutin")} className="min-h-10 shrink-0 rounded-full bg-white px-3 text-xs font-bold">
                Jadikan rutin
              </button>
            </div>
          </div>
        )}
        <div className="h-1 bg-white/15" role="progressbar" aria-label="Target hari ini" aria-valuenow={Math.min(today, target)} aria-valuemax={target}>
          <div className="h-full bg-gold transition-[width]" style={{ width: `${Math.min(100, (today / target) * 100)}%` }} />
        </div>
      </header>

      {pilihStop && (
        <div className={`sticky ${lain === null ? "top-[calc(env(safe-area-inset-top)+3.9rem)]" : "top-[calc(env(safe-area-inset-top)+6.9rem)]"} z-20 mx-auto flex max-w-2xl items-center justify-between gap-3 bg-gold px-4 py-2.5 text-heading`}>
          <b className="text-sm">Ketuk ayat terakhir yang kamu baca</b>
          <button type="button" data-no-busy onClick={() => setPilihStop(false)} className="min-h-9 text-sm font-semibold underline">
            Batal
          </button>
        </div>
      )}

      <div
        ref={isi}
        className="mx-auto max-w-2xl px-2 pt-2 pb-52"
        style={{ touchAction: "pan-x pan-y" }}
        onTouchStart={(e) => (jari.current = e.touches.length > 1 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          const j = jari.current;
          jari.current = null;
          if (!j || buka) return;
          const [dx, dy] = [e.changedTouches[0].clientX - j.x, e.changedTouches[0].clientY - j.y];
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) geser(dx > 0 ? 1 : -1);
        }}
      >
        {terkunci && <TawaranVersi v={pref.mode} onCoba={() => (simpanTempat(), bukaDi(data, pageRange(JUZ_30)[0], false))} />}
        {versi === "tajwid" && (
          <button type="button" data-no-busy onClick={() => setBuka({ hukum: null })} className="mb-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gold bg-[var(--q-card)] text-sm font-semibold">
            <GraduationCap className="h-5 w-5 text-gold" /> Cara membaca warnanya
          </button>
        )}
        {perKata(pref.mode) && !terkunci && versi === "arab" && (
          <p role="status" className="mb-2 text-center text-sm text-[var(--q-muted)]">
            {macet ? "Arti per kata belum termuat. Periksa internet sebentar. " : "Menyiapkan arti per kata…"}
            {macet && (
              <button type="button" data-no-busy onClick={() => setMacet(false)} className="min-h-10 px-2 font-semibold underline">
                Coba lagi
              </button>
            )}
          </p>
        )}
        <div ref={lembarMushaf} className="q-bingkai bg-[var(--q-kertas)] px-2 py-1" style={{ fontSize: versi === "arab" ? besar : undefined }}>
        {kelompok.map(({ s, list }) => (
          <section key={s} aria-label={`Surat ${SURAT[s - 1].n}`} className={versi === "arab" ? "" : "mb-1"}>
            {ayatKe(list[0])[1] === 1 && <KepalaSurat s={s} besar={versi !== "arab"} basmalah={teks[0][0]} />}
            {/* Tiap kata berdiri sendiri (inline-block), jadi rata dua sisi hanya merenggangkan jarak antarkata.
                Tanpa itu, Chrome merenggangkan huruf di tengah kata Arab. */}
            {versi === "arab" ? (
              <p lang="ar" dir="rtl" className="q-arab" style={{ lineHeight: LARIK, textAlign: page <= 2 ? "center" : "justify", textAlignLast: "center" }}>
                {list.map((g) => {
                  const [, a] = ayatKe(g);
                  return (
                    <span key={g}>
                      <span data-g={g} role="button" tabIndex={0} aria-label={`Ayat ${a}, buka pilihan`} onClick={() => ketuk(g)} onKeyDown={(e) => e.key === "Enter" && ketuk(g)} className={`cursor-pointer scroll-mt-28 rounded-lg box-decoration-clone ${audio.now === g || (sorot === g && !audio.now) ? "bg-[var(--q-hot)]" : ""}`}>
                        <Berangka kata t={rapat(teks[s - 1][a - 1])}>
                          <Nomor a={a} stop={stop(g)} mark={marks.has(g)} />
                        </Berangka>
                      </span>{" "}
                    </span>
                  );
                })}
              </p>
            ) : perKata(versi) && kata ? (
              <div lang="ar" dir="rtl" className="pt-1" style={{ textAlign: page <= 2 ? "center" : "justify", textAlignLast: "center" }}>
                {list.map((g) => {
                  const [, a] = ayatKe(g);
                  return (
                    <span key={g} data-g={g} role="button" tabIndex={0} aria-label={`Ayat ${a}, buka pilihan`} onClick={() => ketuk(g)} onKeyDown={(e) => e.key === "Enter" && ketuk(g)} className="cursor-pointer">
                      <AyatPerKata t={teks[s - 1][a - 1]} arti={kata.k[s - 1][a - 1]} kamus={kata.d} hukum={versi === "tajwid" ? tajwid?.[s - 1][a - 1] : undefined} nyala={audio.now === g || (sorot === g && !audio.now)} size={ukuran} akhir={<Nomor a={a} stop={stop(g)} mark={marks.has(g)} />} />
                    </span>
                  );
                })}
              </div>
            ) : (
              <ul>
                {list.map((g, n) => {
                  const [, a] = ayatKe(g);
                  const ar = teks[s - 1][a - 1];
                  const catatan = arti?.catatan[`${s}:${a}`];
                  const nyala = audio.now === g || (sorot === g && !audio.now);
                  return (
                    <li key={g} data-g={g} className={`scroll-mt-28 rounded-xl px-1.5 pt-1 pb-3 transition-colors ${nyala ? "bg-[var(--q-hot)]" : ""}`}>
                      {n > 0 && <span aria-hidden className="q-garis mb-1 block" />}
                      <button type="button" data-no-busy onClick={() => ketuk(g)} aria-label={`Ayat ${a}, buka pilihan`} className="block w-full text-left">
                        <span lang="ar" dir="rtl" className="q-arab block" style={{ fontSize: ukuran, lineHeight: 2.15, textAlign: "justify" }}>
                          <Berangka kata t={rapat(ar)}>
                            <Nomor a={a} stop={stop(g)} mark={marks.has(g)} />
                          </Berangka>
                        </span>
                        {pref.latin && arti && <span className="mt-1 block leading-relaxed text-[var(--q-muted)] italic" style={{ fontSize: hurufArti(ukuran) }}>{arti.latin[s - 1][a - 1]}</span>}
                        {arti && (
                          <span className="mt-1.5 flex gap-2 leading-relaxed" style={{ fontSize: hurufArti(ukuran) }}>
                            <b className="text-[var(--q-arti)]">{a}.</b>
                            <span>{artiRapi(arti.arti[s - 1][a - 1], catatan)}</span>
                          </span>
                        )}
                      </button>
                      {stop(g) && (
                        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-xs font-bold text-heading">
                          <BookmarkCheck className="h-3.5 w-3.5" /> {lain !== null && g !== tanda ? "Bacaan rutinmu di sini" : "Berhenti di sini"}
                        </p>
                      )}
                      {ar.includes("۩") && <p className="mt-2 text-xs font-semibold text-[var(--q-arti)]">Ayat sajdah</p>}
                      {catatan && (
                        <details className="mt-1 text-sm text-[var(--q-muted)]">
                          <summary className="cursor-pointer py-1 text-xs font-semibold">Catatan Kemenag</summary>
                          <p className="mt-1 leading-relaxed">{catatan}</p>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}

        </div>
        {versi === "tajwid" && tajwid && <PetunjukWarna ada={warnaAda(tajwid, page)} onPick={(hukum) => setBuka({ hukum })} />}
        {versi !== "arab" && <p className="mt-3 text-center text-sm text-[var(--q-muted)]">Ketuk ayat untuk mendengarkan, menandai berhenti, atau menyimpannya.</p>}
        {versi !== "arab" && <button type="button" data-no-busy onClick={() => selesai(page)} className="btn-gold mt-3 w-full !rounded-2xl !py-4 !text-base">
          <Check className="h-5 w-5" strokeWidth={3} /> {page === PAGES ? "Selesai, tutup Al-Qur'an" : sudah ? "Sudah selesai, lanjut halaman berikutnya" : "Selesai halaman ini, lanjut"}
        </button>}
        <p className="mt-3 text-center text-sm text-[var(--q-muted)]">
          {today > target ? today : `${today} dari ${target}`} halaman hari ini
        </p>
        {status === "offline" && (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-[var(--q-muted)]">
            <WifiOff className="h-3.5 w-3.5" /> Tersimpan di HP ini. Disamakan ke akunmu saat ada internet.
          </p>
        )}
        <p className="mt-6 text-center text-xs leading-relaxed text-[var(--q-muted)]">
          Teks: Mushaf Standar Indonesia, Kementerian Agama RI.{" "}
          <button type="button" data-no-busy onClick={() => setBuka("tampilan")} className="font-semibold underline">
            Lihat semua sumber
          </button>
        </p>
      </div>
      <div ref={ekor} aria-hidden />

      {mencubit && (
        <p role="status" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.6rem)] z-40 mx-auto w-fit rounded-full bg-black/75 px-5 py-2 text-base font-bold text-white">
          Huruf {Math.round(cubit)}
        </p>
      )}
      <nav ref={kaki} aria-label="Tombol membaca" className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--q-line)] bg-[var(--q-card)]">
        {audio.now && (
          <div className="mx-auto flex max-w-2xl items-center gap-2 border-b border-[var(--q-line)] px-4 py-2">
            <button type="button" data-no-busy onClick={() => setBuka("suara")} className="min-w-0 flex-1 text-left">
              <b className="block truncate text-sm">{namaAyat(...ayatKe(audio.now))}</b>
              <span className="block truncate text-xs text-[var(--q-muted)]">{audio.state === "wait" ? "Giliranmu menirukan" : `${qariOf(pref.qari).name}. Ketuk untuk mengatur.`}</span>
            </button>
            <button type="button" data-no-busy onClick={audio.state === "play" || audio.state === "wait" ? audio.pause : audio.resume} aria-label={audio.state === "pause" ? "Lanjutkan suara" : "Jeda suara"} className="grid h-11 w-11 place-items-center rounded-full bg-brand text-white">
              {audio.state === "pause" ? <Play className="h-5 w-5 fill-current" /> : <Pause className="h-5 w-5 fill-current" />}
            </button>
            <button type="button" data-no-busy onClick={audio.stop} aria-label="Matikan suara" className="grid h-11 w-11 place-items-center rounded-full border border-[var(--q-line)]">
              <Square className="h-4 w-4 fill-current" />
            </button>
          </div>
        )}
        <div className="mx-auto grid max-w-2xl grid-cols-[1fr_auto_1fr] items-center border-b border-[var(--q-line)] px-1">
          <button type="button" data-no-busy onClick={() => (page === PAGES ? keluar() : geser(1))} className="flex min-h-11 items-center gap-1 text-sm font-semibold">
            {page === PAGES ? <X className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />} {page === PAGES ? "Tutup" : "Berikutnya"}
          </button>
          <button type="button" data-no-busy onClick={() => setBuka("halaman")} aria-label={`Halaman ${page} dari ${PAGES}, pilih halaman lain`} className="min-h-11 px-2 text-sm font-bold whitespace-nowrap">
            {page} / {PAGES}
          </button>
          <button type="button" data-no-busy disabled={page === 1} onClick={() => geser(-1)} className="flex min-h-11 items-center justify-end gap-1 text-sm font-semibold disabled:opacity-30">
            Sebelumnya <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <div className="pb-safe mx-auto grid max-w-2xl grid-cols-4 gap-1 px-1 pt-1">
          <Bawah label="Dengarkan" onClick={() => (audio.now ? setBuka("suara") : putar(sorot && pageOf(...ayatKe(sorot)) === page ? sorot : awal))} icon={<Headphones className="h-5 w-5" />} on={!!audio.now} />
          <Bawah label="Tampilan" onClick={() => setBuka("tampilan")} icon={<LayoutTemplate className="h-5 w-5" />} />
          <Bawah label="Berhenti" onClick={tekanBerhenti} icon={<Bookmark className="h-5 w-5" />} on={pilihStop} />
          <Bawah label="Selesai" onClick={() => selesai(page)} icon={<Check className="h-5 w-5" strokeWidth={3} />} on={sudah} />
        </div>
      </nav>

      {(buka === "pilih" || buka === "halaman") && (
        <Pilih
          first={buka === "halaman" ? "halaman" : "surat"}
          now={{ s: kini[0], a: kini[1], p: page, j: juzOf(s0, a0) }}
          onClose={tutup}
          onPick={(s, a) => {
            audio.stop();
            // Pindah bacaan = catatan riwayat baru (masuk), bukan sambungan dari bacaan tadi.
            simpanTempat();
            sesudah.current = () => bukaDi(data, nomor(s, a), a > 1 && nomor(s, a) !== pageRange(pageOf(s, a))[0]);
          }}
        />
      )}
      {buka && typeof buka === "object" && "hukum" in buka && <LembarTajwid awal={buka.hukum} onClose={() => setBuka(null)} onSuara={audio.stop} />}
      {buka === "tampilan" && (
        <Tampilan
          pref={{ ...pref, size: versi === "arab" ? besar : ukuran }}
          versi={versi}
          terbuka={limits.full || !tahu}
          set={setPref}
          onVersi={(v) => (sesudah.current = () => gantiVersi(v))}
          onTajwid={() => (sesudah.current = () => setBuka({ hukum: null }))}
          onClose={tutup}
          contoh={teks[111][0]}
        />
      )}
      {buka === "suara" && <Suara pref={pref} set={setPref} onClose={() => setBuka(null)} />}
      {buka === "rutin" && (
        <JadikanRutin
          di={diSini}
          lama={rutinDi && namaAyat(rutinDi.s, rutinDi.a)}
          onClose={tutup}
          onYa={(g) => {
            const [s, a] = ayatKe(g);
            simpanTempat();
            masuk(null, g, g);
            bergerak.current = true;
            change((d) => ({ ...d, stop: { s, a, at: new Date().toISOString() } }));
            toast(`Bacaan rutinmu sekarang di ${namaAyat(s, a)}.`);
          }}
        />
      )}
      {buka === "berhenti" && tanda && (
        <Lembar title="Tanda berhenti terpasang" onClose={tutup}>
          {(close) => (
            <>
              <p className="text-ink">
                Kamu berhenti di <b>{namaAyat(...ayatKe(tanda))}</b>.{" "}
                {lain === null ? "Nanti tekan Lanjut bacaan rutin, langsung kembali ke ayat ini." : `Tersimpan di Bacaan lain. Bacaan rutinmu ${rutinDi ? `tetap di ${namaAyat(rutinDi.s, rutinDi.a)}` : "tidak berubah"}.`}
              </p>
              <p className="mt-2 rounded-2xl bg-gold-soft px-4 py-3 text-sm text-heading">
                {today >= target ? `Hari ini ${today} halaman. Target tercapai, semoga berkah 🤲` : today ? `Hari ini ${today} dari ${target} halaman. Sedikit tetapi rutin itu baik sekali.` : "Berapa pun ayat yang dibaca hari ini, sudah tercatat."}
              </p>
              <button
                type="button"
                data-no-busy
                onClick={() => {
                  sesudah.current = keluar;
                  close();
                }}
                className="btn-primary mt-4 w-full !py-3.5"
              >
                Selesai dulu
              </button>
              <button type="button" data-no-busy onClick={close} className="btn-ghost mt-2 w-full !py-3.5">
                Lanjut baca
              </button>
            </>
          )}
        </Lembar>
      )}
      {buka === "akhir" && (
        <Lembar title="Sampai akhir Al-Qur'an 🤲" onClose={tutup}>
          {(close) => (
            <>
              <p className="text-ink">
                Alhamdulillah, bacaanmu sudah sampai An-Nas, akhir juz 30.{data.khatam > 0 && !data.read.length ? ` Ini khatam ke-${data.khatam}, semoga berkah.` : ""}
              </p>
              <button
                type="button"
                data-no-busy
                onClick={() => {
                  sesudah.current = keluar;
                  close();
                }}
                className="btn-primary mt-4 w-full !py-3.5"
              >
                Tutup Al-Qur&apos;an
              </button>
              <button
                type="button"
                data-no-busy
                onClick={() => {
                  sesudah.current = () => goto(1, false);
                  close();
                }}
                className="btn-ghost mt-2 w-full !py-3.5"
              >
                Baca lagi dari Al-Fatihah
              </button>
            </>
          )}
        </Lembar>
      )}
      {buka && typeof buka === "object" && "ayat" in buka && (
        <Ayat
          g={buka.ayat}
          ar={teks[ayatKe(buka.ayat)[0] - 1][ayatKe(buka.ayat)[1] - 1]}
          arti={arti?.arti[ayatKe(buka.ayat)[0] - 1][ayatKe(buka.ayat)[1] - 1]}
          hukum={versi === "tajwid" ? tajwid?.[ayatKe(buka.ayat)[0] - 1][ayatKe(buka.ayat)[1] - 1] : undefined}
          data={data}
          limits={limits}
          change={change}
          onStop={berhenti}
          onPlay={putar}
          onHukum={(hukum) => (sesudah.current = () => setBuka({ hukum }))}
          onClose={() => bukaRef.current && typeof bukaRef.current === "object" && tutup()}
        />
      )}
    </main>
  );
}

/** Surat lain dijadikan bacaan rutin. Ditanya dulu, karena tempat rutin yang lama diganti. */
function JadikanRutin({ di, lama, onYa, onClose }: { di: () => number; lama: string | null; onYa: (g: number) => void; onClose: () => void }) {
  const [g] = useState(di);
  return (
    <Lembar title="Jadikan bacaan rutin?" onClose={onClose}>
      {(close) => (
        <>
          <p className="text-ink">
            Bacaan rutinmu pindah ke <b>{namaAyat(...ayatKe(g))}</b>.{lama && ` Tempat yang lama, ${lama}, diganti.`}
          </p>
          <button
            type="button"
            data-no-busy
            onClick={() => {
              onYa(g);
              close();
            }}
            className="btn-primary mt-4 w-full !py-3.5"
          >
            Ya, lanjut rutin dari sini
          </button>
          <button type="button" data-no-busy onClick={close} className="btn-ghost mt-2 w-full !py-3.5">
            Tidak, tetap yang lama
          </button>
        </>
      )}
    </Lembar>
  );
}

/** Hukum bacaan yang ada di satu halaman. */
function warnaAda(tajwid: Tajwid, page: number): number[] {
  const [a, b] = pageRange(page);
  const ada = new Set<number>();
  for (let g = a; g <= b; g++) {
    const [s, y] = ayatKe(g);
    tajwid[s - 1][y - 1].forEach((x, i) => i % 3 === 2 && ada.add(x));
  }
  return [...ada].sort((x, y) => x - y);
}

/** Angka catatan "1)" di dalam arti dijadikan kecil di atas. */
function artiRapi(t: string, note?: string): ReactNode {
  if (!note) return t;
  return t.split(/(\d{1,4}\))/).map((x, i) => (/^\d{1,4}\)$/.test(x) && note.includes(x) ? <sup key={i} className="text-[10px] text-[var(--q-muted)]">{x}</sup> : x));
}

/** Nomor ayat selalu sebaris dengan kata terakhirnya. */
function Berangka({ t, children, kata }: { t: string; children: ReactNode; /** Tiap kata satu kotak, untuk tepi rata. */ kata?: boolean }) {
  const i = t.lastIndexOf(" ") + 1;
  return (
    <>
      {kata
        ? t
            .slice(0, i)
            .split(" ")
            .filter(Boolean)
            .map((k, n) => (
              <Fragment key={n}>
                <span data-k className="inline-block">{k}</span>{" "}
              </Fragment>
            ))
        : t.slice(0, i)}
      <span className={`whitespace-nowrap ${kata ? "inline-block" : ""}`}>
        {t.slice(i)}
        {"\u00a0"}
        {children}
      </span>
    </>
  );
}

/** Kepala surat seperti mushaf cetak: nama di tengah, jumlah ayat dan tempat turun di kedua sisinya. */
function KepalaSurat({ s, besar, basmalah }: { s: number; besar: boolean; basmalah: string }) {
  const S = SURAT[s - 1];
  const sisi = "grid h-full min-w-[3.9rem] content-center justify-items-center rounded-lg border border-gold bg-[#fffaf0] px-1 text-center font-sans text-[#5a1514]";
  return (
    <div className={besar ? "mb-3 text-[1.6rem]" : "mb-0.5"}>
      <div className="q-pita grid grid-cols-[auto_1fr_auto] items-stretch gap-1.5 p-1.5" style={{ height: besar ? "4.6rem" : "2.7em", minHeight: "3.1rem" }}>
        <span className={sisi}>
          <b className="text-sm leading-none">{S.c}</b>
          <span className="mt-0.5 text-[10px] leading-none font-semibold">ayat</span>
        </span>
        <span className="q-pelat grid min-w-0 content-center justify-items-center bg-[#fffaf0] px-5 text-center text-[#5a1514]">
          <span lang="ar" dir="rtl" className="q-arab leading-[1.35]">
            سُوْرَةُ {S.ar}
          </span>
          <span className="max-w-full truncate font-sans text-[10px] leading-tight font-semibold">
            {S.n} · {S.arti}
          </span>
        </span>
        <span className={sisi}>
          <span className="text-[10px] leading-none font-semibold">turun di</span>
          <b className="mt-0.5 text-[11px] leading-none">{S.k === "Makkiyah" ? "Makkah" : "Madinah"}</b>
        </span>
      </div>
      {s !== 1 && s !== 9 && (
        <p lang="ar" dir="rtl" className="q-arab text-center leading-[2]">
          {basmalah}
        </p>
      )}
    </div>
  );
}

/** Nomor ayat di dalam bunga emas. Merah penuh = tanda berhenti, emas = tersimpan. */
function Nomor({ a, stop, mark }: { a: number; stop: boolean; mark: boolean }) {
  return (
    <span aria-hidden className={`q-bunga inline-grid h-[1.35em] w-[1.35em] place-items-center align-middle leading-none ${stop ? "q-bunga-stop" : mark ? "q-bunga-simpan" : ""}`}>
      <b style={{ fontFamily: "system-ui, sans-serif", fontSize: a > 99 ? "0.4em" : "0.52em" }}>{arab(a)}</b>
    </span>
  );
}
function Bawah({ label, icon, onClick, disabled, on }: { label: string; icon: ReactNode; onClick: () => void; disabled?: boolean; on?: boolean }) {
  return (
    <button type="button" data-no-busy onClick={onClick} disabled={disabled} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold disabled:opacity-30 ${on ? "bg-gold text-heading" : ""}`}>
      {icon}
      {label}
    </button>
  );
}
function Pilihan<T extends string | number>({ label, value, list, onPick }: { label: string; value: T; list: { v: T; t: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold text-heading">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {list.map((x) => (
          <button key={x.v} type="button" data-no-busy aria-pressed={value === x.v} onClick={() => onPick(x.v)} className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${value === x.v ? "bg-brand text-white" : "bg-paper text-heading ring-1 ring-line"}`}>
            {x.t}
          </button>
        ))}
      </div>
    </div>
  );
}
function Saklar({ label, hint, on, onClick }: { label: string; hint?: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" data-no-busy role="switch" aria-checked={on} onClick={onClick} className="mt-3 flex w-full items-center justify-between gap-3 py-1 text-left">
      <span>
        <b className="block text-sm text-heading">{label}</b>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-line"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

function Tampilan({ pref, versi, terbuka, set, onVersi, onTajwid, onClose, contoh }: { pref: Pref; versi: Versi; terbuka: boolean; set: (p: Partial<Pref>) => void; onVersi: (v: Versi) => void; onTajwid: () => void; onClose: () => void; contoh: string }) {
  const ubah = (n: number) => {
    const size = Math.min(HURUF_MAX, Math.max(HURUF_MIN, Math.round(pref.size) + n));
    set(versi === "arab" ? { sizeArab: size, pas: false } : { size });
  };
  return (
    <Lembar title="Pilih tampilan" onClose={onClose}>
      {(close) => (
        <>
          <PilihVersi
            value={pref.mode}
            ayat={contoh}
            terbuka={terbuka}
            onPick={(v) => {
              onVersi(v);
              close();
            }}
          />
          <button
            type="button"
            data-no-busy
            onClick={() => {
              onTajwid();
              close();
            }}
            className="mt-3 flex min-h-13 w-full items-center gap-3 rounded-2xl bg-paper px-4 py-2.5 text-left ring-1 ring-line"
          >
            <GraduationCap className="h-5 w-5 shrink-0 text-brand" />
            <span className="flex-1">
              <b className="block text-sm text-heading">Cara membaca tajwid</b>
              <span className="block text-xs text-muted">9 hukum bacaan, dengan contoh dan suara</span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted" />
          </button>
          <p className="mt-5 text-sm font-semibold text-heading">Besar huruf Arab</p>
          <div className="mt-1.5 flex items-center gap-3">
            <button type="button" data-no-busy aria-label="Huruf lebih kecil" disabled={pref.size <= HURUF_MIN} onClick={() => ubah(-2)} className="btn-ghost flex-1 !text-base">
              A−
            </button>
            <span className="w-10 text-center text-sm font-bold text-heading">{Math.round(pref.size)}</span>
            <button type="button" data-no-busy aria-label="Huruf lebih besar" disabled={pref.size >= HURUF_MAX} onClick={() => ubah(2)} className="btn-ghost flex-1 !text-xl">
              A+
            </button>
          </div>
          <p className="mt-1.5 text-xs text-muted">Bisa juga langsung di halaman baca: cubit layar dengan dua jari.</p>
          {versi === "arab" && <Saklar label="Satu halaman pas satu layar" hint="Besar huruf menyesuaikan layar HP" on={pref.pas} onClick={() => set({ pas: !pref.pas })} />}
          {versi === "arti" && <Saklar label="Tulisan Latin" hint="Membantu yang belum lancar membaca Arab" on={pref.latin} onClick={() => set({ latin: !pref.latin })} />}
          <Pilihan label="Warna layar" value={pref.tema} list={(Object.keys(TEMA) as Tema[]).map((v) => ({ v, t: TEMA[v].label }))} onPick={(tema) => set({ tema })} />
          <div className="mt-5 rounded-2xl bg-paper p-4 text-xs leading-relaxed text-muted">
            <b className="text-sm text-heading">Sumber</b>
            <dl className="mt-1 space-y-1">
              {SOURCES.map(([a, b]) => (
                <div key={a}>
                  <dt className="inline font-semibold text-heading">{a}: </dt>
                  <dd className="inline">{b}.</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2">Isi setiap halaman sama dengan mushaf cetak 604 halaman. Panjang barisnya menyesuaikan lebar layar. Arti per kata dan warna tajwid belum diperiksa ustadz. Menemukan yang keliru? Beri tahu kami lewat Kontak.</p>
          </div>
        </>
      )}
    </Lembar>
  );
}

function Suara({ pref, set, onClose }: { pref: Pref; set: (p: Partial<Pref>) => void; onClose: () => void }) {
  return (
    <Lembar title="Suara penuntun" onClose={onClose}>
      <ul className="space-y-2">
        {QARI.map((x) => (
          <li key={x.key}>
            <button type="button" data-no-busy aria-pressed={pref.qari === x.key} onClick={() => set({ qari: x.key })} className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left ${pref.qari === x.key ? "bg-gold-soft ring-1 ring-gold" : "bg-paper ring-1 ring-line"}`}>
              <span>
                <b className="block text-sm text-heading">{x.name}</b>
                <span className="block text-xs text-muted">{x.hint}</span>
              </span>
              {pref.qari === x.key && <Check className="h-5 w-5 text-brand" />}
            </button>
          </li>
        ))}
      </ul>
      <Pilihan label="Kecepatan" value={pref.speed} list={[{ v: 0.75, t: "Pelan" }, { v: 1, t: "Biasa" }, { v: 1.25, t: "Cepat" }]} onPick={(speed) => set({ speed })} />
      <Pilihan label="Ulangi setiap ayat" value={pref.ulang} list={[{ v: 1, t: "1x" }, { v: 2, t: "2x" }, { v: 3, t: "3x" }, { v: 5, t: "5x" }]} onPick={(ulang) => set({ ulang })} />
      <Saklar label="Beri waktu menirukan" hint="Suara diam sebentar setelah tiap ayat, giliranmu membaca" on={pref.tiru} onClick={() => set({ tiru: !pref.tiru })} />
      <p className="mt-4 text-xs text-muted">Suara butuh internet. Tekan Berhenti kapan saja, tandanya terpasang di ayat yang sedang dibacakan.</p>
    </Lembar>
  );
}

function Ayat({ g, ar, arti, hukum, data, limits, change, onStop, onPlay, onHukum, onClose }: { g: number; ar: string; arti?: string; hukum?: number[]; data: QData; limits: { full: boolean; marks: number | null }; change: (f: (d: QData) => QData) => void; onStop: (g: number) => void; onPlay: (g: number) => void; onHukum: (h: number) => void; onClose: () => void }) {
  const [s, a] = ayatKe(g);
  const k = `${s}:${a}`;
  const m = data.marks.find((x) => keyOf(x) === k);
  const [note, setNote] = useState(m?.note ?? "");
  const penuh = !m && limits.marks !== null && data.marks.length >= limits.marks;
  const simpan = (n: string | null) => change((d) => ({ ...d, gone: d.gone.filter((x) => x.k !== k), marks: [...d.marks.filter((x) => keyOf(x) !== k), { s, a, note: n, at: new Date().toISOString() }] }));
  const baris = "flex min-h-13 w-full items-center gap-3 rounded-2xl bg-paper px-4 py-3 text-left text-[15px] font-semibold text-heading ring-1 ring-line";
  return (
    <Lembar title={namaAyat(s, a)} onClose={onClose}>
      {(close) => (
        <div className="space-y-2">
          <p lang="ar" dir="rtl" className="q-arab line-clamp-2 text-2xl" style={{ lineHeight: 2.1 }}>
            {rapat(ar)}
          </p>
          {arti && <p className="line-clamp-4 text-sm leading-relaxed text-ink">{arti.replace(/\d{1,4}\)/g, "").trim()}</p>}
          {hukum && (
            <HukumAyat
              t={ar}
              hukum={hukum}
              onPick={(h) => {
                onHukum(h);
                close();
              }}
            />
          )}
          <button type="button" data-no-busy onClick={() => { close(); setTimeout(() => onStop(g), 120); }} className={`${baris} !bg-gold !ring-gold`}>
            <Bookmark className="h-5 w-5" /> Berhenti di ayat ini
          </button>
          <button type="button" data-no-busy onClick={() => { onPlay(g); close(); }} className={baris}>
            <Headphones className="h-5 w-5 text-brand" /> Dengarkan mulai ayat ini
          </button>
          {penuh ? (
            <Link href="/fitur-plus" className={baris}>
              <Lock className="h-5 w-5 text-gold" /> <span className="flex-1">Simpan ayat <span className="block text-xs font-normal text-muted">Paketmu memuat {limits.marks} ayat. Plus tanpa batas.</span></span>
            </Link>
          ) : (
            <button
              type="button"
              data-no-busy
              onClick={() => {
                if (m) change((d) => ({ ...d, marks: d.marks.filter((x) => keyOf(x) !== k), gone: [...d.gone.filter((x) => x.k !== k), { k, at: new Date().toISOString() }] }));
                else simpan(null);
                toast(m ? "Ayat dilepas dari simpanan." : "Ayat tersimpan. Ada di Ikhtiar Langit ⭐");
                if (m) close();
              }}
              className={baris}
            >
              <Star className={`h-5 w-5 ${m ? "fill-gold text-gold" : "text-brand"}`} /> {m ? "Lepas dari simpanan" : "Simpan ayat ini"}
            </button>
          )}
          <button
            type="button"
            data-no-busy
            onClick={() =>
              navigator.clipboard
                .writeText(`${ar}\n\n${arti ? `${arti.replace(/\d{1,4}\)/g, "").trim()}\n\n` : ""}QS. ${SURAT[s - 1].n} [${s}]: ${a}\nTerjemahan Kementerian Agama RI`)
                .then(() => toast("Ayat dan artinya disalin."))
                .catch(() => toast("Belum bisa disalin di HP ini.", "error"))
            }
            className={baris}
          >
            <Copy className="h-5 w-5 text-brand" /> Salin ayat dan artinya
          </button>
          {m &&
            (limits.full ? (
              <div className="rounded-2xl bg-paper p-4 ring-1 ring-line">
                <label className="label" htmlFor="q-catatan">
                  Catatanku tentang ayat ini
                </label>
                <textarea id="q-catatan" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Apa yang kamu rasakan saat membacanya?" className="input" />
                <button type="button" data-no-busy onClick={() => { simpan(note.trim() || null); toast("Catatan disimpan. Hanya kamu yang bisa membacanya."); close(); }} className="btn-primary mt-2 w-full">
                  Simpan catatan
                </button>
              </div>
            ) : (
              <Link href="/fitur-plus" className={baris}>
                <NotebookPen className="h-5 w-5 text-gold" /> <span className="flex-1">Tulis catatan di ayat ini <span className="block text-xs font-normal text-muted">Terbuka di Plus</span></span>
              </Link>
            ))}
        </div>
      )}
    </Lembar>
  );
}
