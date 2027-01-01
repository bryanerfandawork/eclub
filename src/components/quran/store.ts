"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { syncQuran } from "@/app/actions/quran";
import { EMPTY, gabung, gabungLain, type QData, type QLimits } from "@/lib/quran";

const LS = "eclub_quran";
/** Batas paket terakhir, supaya Plus tetap terbuka saat tidak ada internet. */
const LB = "eclub_quran_paket";
type Saved = { d: QData; dirty: boolean };

function baca(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(LS) ?? "null") as Saved | null;
    return v?.d ? { d: { ...EMPTY, ...v.d }, dirty: !!v.dirty } : null;
  } catch {
    return null;
  }
}

export type Quran = {
  /** null = masih dibaca dari HP. */
  data: QData | null;
  /** synced: sudah sama dengan akun. offline: tersimpan di HP, dikirim saat ada internet. local: menunggu SQL 145. */
  status: "wait" | "synced" | "offline" | "local";
  open: boolean;
  limits: QLimits;
  /** Paketnya sudah diketahui, dari akun atau dari catatan di HP. */
  tahu: boolean;
  change: (f: (d: QData) => QData) => void;
  sync: () => void;
};

/**
 * Catatan membaca. Setiap perubahan langsung disimpan di HP, jadi tetap jalan tanpa internet,
 * lalu disamakan dengan akun beberapa detik kemudian, saat aplikasi dibuka lagi, dan saat internet kembali.
 */
export function useQuran({ first, limits, onPoints }: { /** Catatan akun yang dibaca server, supaya kartu langsung terisi. */ first?: QData | null; limits?: QLimits; onPoints?: (n: number) => void } = {}): Quran {
  const [data, setData] = useState<QData | null>(first ?? null);
  const [status, setStatus] = useState<Quran["status"]>("wait");
  const [open, setOpen] = useState(true);
  const [lim, setLim] = useState<QLimits>(limits ?? { full: false, marks: 5 });
  const [tahu, setTahu] = useState(!!limits);
  const ref = useRef<QData>(first ?? EMPTY);
  const dirty = useRef(false);
  const rev = useRef(0);
  const busy = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const points = useRef(onPoints);
  points.current = onPoints;

  const put = useCallback((d: QData) => {
    ref.current = d;
    setData(d);
    try {
      localStorage.setItem(LS, JSON.stringify({ d, dirty: dirty.current } satisfies Saved));
    } catch {}
  }, []);

  const sync = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    const mine = rev.current;
    const sent = ref.current;
    try {
      // Yang sudah ada di akun tidak dikirim ulang.
      const r = await syncQuran(dirty.current ? { ...sent, logs: sent.logs.filter((l) => l.n) } : null);
      if (!r.ok) throw new Error("belum tersimpan");
      setOpen(r.open);
      setLim(r.limits);
      setTahu(true);
      try {
        localStorage.setItem(LB, JSON.stringify(r.limits));
      } catch {}
      if (r.points) points.current?.(r.points);
      if (r.data) {
        const other = !!ref.current.uid && ref.current.uid !== r.uid;
        if (other || mine === rev.current) {
          dirty.current = false;
          // Surat lain yang belum sampai ke akun tidak ikut hilang dari HP.
          put(other ? r.data : { ...r.data, lain: gabungLain(r.data.lain, ref.current.lain) });
        } else {
          // Ada perubahan baru selama menunggu jawaban: digabung, lalu dikirim lagi.
          put({ ...gabung({ ...r.data, gone: [] }, ref.current), uid: r.uid });
          again.current = true;
        }
      }
      setStatus(r.ready ? "synced" : "local");
    } catch {
      setStatus("offline");
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        timer.current = setTimeout(() => void sync(), 1500);
      }
    }
  }, [put]);

  const change = useCallback(
    (f: (d: QData) => QData) => {
      rev.current++;
      dirty.current = true;
      put(f(ref.current));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void sync(), 2500);
    },
    [put, sync],
  );

  useEffect(() => {
    try {
      const b = JSON.parse(localStorage.getItem(LB) ?? "null") as QLimits | null;
      if (b && !limits) {
        setLim(b);
        setTahu(true);
      }
    } catch {}
    const s = baca();
    if (s && (!first || !s.d.uid || s.d.uid === first.uid)) {
      dirty.current = s.dirty;
      // Halaman depan bisa disiapkan sebelum membaca selesai, jadi catatan di HP dipakai bila lebih baru.
      const baru = !!first && (s.d.last?.at ?? "") > (first.last?.at ?? "");
      put(first ? (s.dirty ? gabung(first, s.d) : { ...(baru ? s.d : first), lain: gabungLain(first.lain, s.d.lain) }) : s.d);
    } else setData(ref.current);
    void sync();
    const back = () => void sync();
    const hide = () => {
      if (document.visibilityState === "hidden" ? dirty.current : true) void sync();
    };
    window.addEventListener("online", back);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("online", back);
      document.removeEventListener("visibilitychange", hide);
      // Keluar halaman sebelum sempat terkirim: kirim sekarang.
      if (timer.current) {
        clearTimeout(timer.current);
        if (dirty.current) void sync();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { data, status, open, limits: lim, tahu, change, sync };
}

/** Simpan halaman baca, teks, dan huruf di HP supaya bisa dibuka tanpa internet (public/sw.js). */
export function simpanOffline() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ type: "quran-offline" })).catch(() => {});
}

/** Batas besar huruf Arab. Di atas 52 kata terpanjang tidak muat di layar kecil. */
export const HURUF_MIN = 14;
export const HURUF_MAX = 52;

// ---------- Pilihan tampilan & suara, hanya di HP ini ----------
export type Tema = "terang" | "krem" | "gelap";
/** Empat versi tampilan (Ridha, 26 Des 2026): Arab saja, Arab dan arti, arti per kata, arti per kata dengan warna tajwid. */
export type Versi = "arab" | "arti" | "kata" | "tajwid";
export type Pref = { /** 3 = empat versi tampilan (0.60.0). */ v: number; mode: Versi; /** Satu halaman mushaf pas satu layar. */ pas: boolean; /** Besar huruf di tampilan Arab saja, bila `pas` mati. */ sizeArab: number; /** Besar huruf di tiga tampilan yang lain. */ size: number; latin: boolean; tema: Tema; qari: string; speed: number; ulang: number; tiru: boolean };
export const PREF: Pref = { v: 3, mode: "arab", pas: true, sizeArab: 24, size: 30, latin: false, tema: "terang", qari: "alafasy", speed: 1, ulang: 1, tiru: false };
const LP = "eclub_quran_tampilan";
export function usePref(): [Pref, (p: Partial<Pref>) => void] {
  const [p, setP] = useState<Pref>(PREF);
  useEffect(() => {
    try {
      const lama = JSON.parse(localStorage.getItem(LP) ?? "{}") as Omit<Partial<Pref>, "mode"> & { mode?: string };
      // Sebelum versi 3 hanya ada "halaman" dan "ayat".
      const mode = lama.v === 3 ? (lama.mode as Versi) : lama.v === 2 && lama.mode === "ayat" ? "arti" : PREF.mode;
      // Sebelum 0.65.1 satu ukuran dipakai semua tampilan.
      setP({ ...PREF, sizeArab: lama.pas === false && lama.size ? lama.size : PREF.sizeArab, ...lama, v: 3, mode });
    } catch {}
  }, []);
  const set = useCallback((x: Partial<Pref>) => {
    setP((o) => {
      const n = { ...o, ...x };
      try {
        localStorage.setItem(LP, JSON.stringify(n));
      } catch {}
      return n;
    });
  }, []);
  return [p, set];
}
