"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { PlayCircle, X } from "lucide-react";
import { SalsaAvatar } from "./salsa-avatar";
import { BackLayer } from "@/lib/back-layer";

/**
 * Tur sambutan (Ridha, 11 Des 2026): bubble chat dari Salsa yang menyorot menu asli satu per satu.
 * - Muncul sekali untuk akun baru (auto), hanya di Hari ini / Taman Tumbuh, setelah alur daftar → lengkapi → notifikasi → Growth Stage.
 * - Bisa dilewati; bisa diputar ulang dari Profil › Pusat Informasi (event "eclub:tour" atau ?tur=1).
 * - Target = elemen ber-atribut data-tour yang sedang terlihat (sidebar laptop / menu bawah HP / tombol header).
 *   Langkah yang menunya tidak ada di tampilan ini dilewati otomatis, jadi akun Gratis (Tampilan Sederhana)
 *   dan Plus mendapat tur sesuai menunya sendiri.
 * - Tidak menggantikan kartu setup 3 langkah di Taman Tumbuh; tur hanya menunjuk ke sana.
 * Saat menu berubah (nav-config.ts), cek daftar STEPS di sini.
 */

const DONE_KEY = "eclub_tour_v1";
export const TOUR_EVENT = "eclub:tour";

type Step = {
  /** Target berurutan; yang pertama terlihat dipakai. Kosong = bubble di tengah. */
  targets?: string[];
  /** Wajib ada targetnya; kalau tidak ditemukan, langkah dilewati. */
  title: string;
  /** Target tidak ada di halaman ini? Tampilkan di tengah, jangan dilewati. */
  center?: boolean;
  body: (o: { lite: boolean; name: string; viaMenu: boolean }) => string;
};

const STEPS: Step[] = [
  {
    title: "Selamat datang di EClub! 🎉",
    body: ({ name }) =>
      `${name ? `Halo ${name}` : "Halo"}! Aku Salsa, asisten bantuan EClub. EClub menemanimu dari urusan sehari-hari sampai ke mimpimu: uang dicatat, hari tertata, lalu sedikit demi sedikit mimpimu mendekat. Yuk aku antar keliling sebentar, cuma 1 menit.`,
  },
  {
    targets: ["/today"],
    title: "Hari ini",
    body: () =>
      "Halaman yang kamu buka setiap pagi. Paling atas ada 4 tombol harian. Geser kartunya ke samping untuk rekap cepat: angka pekan ini, keuangan, aktivitas, dan hasil tesmu. Bingung mau mulai dari mana? Lihat Sekarang ngapain?, di sana cukup satu hal. Di bawahnya ada daftar kebiasaan dan tugas hari ini. Tinggal centang.",
  },
  {
    targets: ["/goals", "menu", "menu-strip"],
    title: "Mimpi",
    body: ({ viaMenu }) => `Jantung EClub. Pilih gambar yang bergerak atau pakai fotomu sendiri. Setiap langkah kecil membuat gambarnya makin terang. EClub juga menghitung tabungan per harinya.${viaMenu ? " Bukanya lewat tombol menu ini." : ""}`,
  },
  {
    targets: ["/keuangan", "menu", "menu-strip"],
    title: "Keuangan",
    body: ({ viaMenu }) => `Catat uang semudah chat, misalnya "bensin 30rb, kopi 15rb". Uang pribadi dan usaha terpisah rapi.${viaMenu ? " Ada di daftar menu ini." : ""}`,
  },
  {
    targets: ["/dashboard", "menu", "menu-strip"],
    title: "Taman Tumbuh",
    body: ({ viaMenu }) =>
      (viaMenu ? "Taman Tumbuh ada di daftar menu ini. " : "") +
      "Menu Taman di bawah. Ini rumah Teman Tumbuh, avatarmu. Selesaikan jadwal hari ini, makanannya siap, lalu kamu yang menyuapinya. Ketuk satu makanan untuk melihat yang belum selesai, ketuk tulisannya untuk mencentang, dan mimpimu tampil bergambar di bawahnya. Selama setup belum selesai, kartu 3 langkah di sini memandumu, lalu avatarmu lahir.",
  },
  {
    targets: ["avatar"],
    center: true,
    title: "Main bareng avatarmu 🎮",
    body: () =>
      "Tekan tombol gerakan supaya avatarmu lompat, putar, atau goyang. Tekan 💬 Cerita untuk curhat soal harimu, avatarmu akan membalas. Geser kartunya untuk membalik dan melihat Kartu Karakter. Kumpulkan poin dari misi untuk naik level, membuka gaya, dan tukar poin dengan baju, aksesoris, atau gerakan baru di Toko Avatar. Di bawahnya ada mimpi, Tahap saya, misi, Lencana, dan Musim; tekan tanda ? kalau bingung.",
  },
  {
    targets: ["/dashboard", "menu", "menu-strip"],
    title: "Tahap saya",
    body: () =>
      "Di Taman Tumbuh ada kartu Tahap saya. Bertumbuh itu ada urutannya: Spark, Survive, Sustain, Scale Up, lalu Spread Up. Tidak perlu dihafal. EClub menunjukkan tahapmu sekarang dan apa langkah berikutnya, satu per satu.",
  },
  {
    targets: ["/tim"],
    title: "Aktivitas",
    body: ({ lite }) => (lite ? "Tempat teman, acara, dan ruang diskusi member. Diundang ke tim? Aktivitasnya ada di sini, dan tugasmu otomatis muncul di Hari ini." : "Kerja bareng tim, project, komunitas, kuliah, atau keluarga. Bagi tugas, minta bukti, pantau progres. Momen teman dan ruang diskusi juga di sini."),
  },
  {
    targets: ["/learn"],
    title: "Belajar",
    body: () => "Kelas bertahap sesuai posisimu, artikel, event, dan mentoring. Pelajaran bisa langsung jadi rencana besok.",
  },
  {
    targets: ["/bisnis"],
    title: "Bisnisku",
    body: () => "Kasir, stok, pesanan, pelanggan, dan laporan usaha. Penjualan langsung tercatat di Keuangan.",
  },
  {
    targets: ["/asisten"],
    title: "Asisten Pro AI",
    body: () => "Teman diskusi pribadi untuk hidup dan usahamu: ngobrol, jurnal, coach bisnis, bantu tulis.",
  },
  {
    targets: ["plus"],
    title: "Lihat fitur Plus",
    body: () => "Menu kamu sengaja dibuat sederhana. Fitur lain seperti Aktivitas tim, Bisnisku, dan laporan keuangan lengkap bisa dilihat di sini.",
  },
  {
    targets: ["menu", "menu-strip"],
    title: "Semua menu",
    body: ({ lite }) =>
      `Tombol ini membuka daftar semua menu dari bawah layar, lengkap dengan kolom cari${lite ? ", termasuk Lihat fitur Plus" : ""}. Di Hari ini ada 7 tombol fitur yang bisa Anda ganti sendiri.`,
  },
  {
    targets: ["/profile"],
    title: "Profil",
    body: () => "Data diri, notifikasi HP, kartu member, paket, ajak teman, dan Pusat Informasi.",
  },
  {
    targets: ["help", "/profile"],
    title: "Kalau bingung, ke sini",
    body: () =>
      "Buka Profil › Pusat Informasi (atau tekan tanda ? ini). Ada panduan singkat tiap fitur, dan aku, Salsa, bisa bantu carikan. Kalau belum ketemu juga, tinggal chat admin lewat WhatsApp.",
  },
  {
    title: "Siap bertumbuh! 🚀",
    body: () => "Langkah pertamamu: catat satu uang masuk atau keluar, pilih satu mimpi, lalu kenali posisimu. Semuanya ada di Taman Tumbuh, sekitar 7 menit, dan avatarmu lahir. Setelah itu buka Hari ini setiap pagi, lalu mampir ke Taman untuk menyuapi avatar dan mengambil poin. Tur ini bisa diputar ulang kapan saja dari Pusat Informasi.",
  },
];

function visible(el: Element) {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const st = getComputedStyle(el);
  return st.visibility !== "hidden" && st.display !== "none";
}

function findTarget(targets?: string[]): { el: HTMLElement; via: string } | null {
  for (const t of targets ?? []) {
    const el = [...document.querySelectorAll<HTMLElement>(`[data-tour="${t}"]`)].find(visible);
    if (el) return { el, via: t };
  }
  return null;
}

/** Tombol "Putar ulang tur" (Pusat Informasi, Profil). */
export function ReplayTour({ className = "btn-ghost" }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(TOUR_EVENT))} className={className}>
      <PlayCircle className="h-4 w-4" /> Putar ulang tur
    </button>
  );
}

export function WelcomeTour({ auto, lite, name }: { auto: boolean; lite: boolean; name: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [via, setVia] = useState("");
  const [dir, setDir] = useState(1);
  const first = name === "Sahabat EClub" ? "" : name.trim().split(/\s+/)[0];

  const close = useCallback(() => {
    setStep(null);
    try { localStorage.setItem(DONE_KEY, new Date().toISOString()); } catch {}
  }, []);

  // Mulai dari tombol "Putar ulang tur".
  useEffect(() => {
    const start = () => { setDir(1); setStep(0); };
    window.addEventListener(TOUR_EVENT, start);
    return () => window.removeEventListener(TOUR_EVENT, start);
  }, []);

  // Mulai dari link ?tur=1 (lalu parameter dibersihkan).
  const fromLink = params.get("tur") === "1";
  useEffect(() => {
    if (!fromLink) return;
    setDir(1);
    setStep(0);
    router.replace(pathname, { scroll: false });
  }, [fromLink, pathname, router]);

  // Mulai otomatis untuk akun baru, sekali saja, di Hari ini / Taman Tumbuh.
  useEffect(() => {
    if (!auto || (pathname !== "/today" && pathname !== "/dashboard")) return;
    let done = true;
    try { done = !!localStorage.getItem(DONE_KEY); } catch {}
    if (done) return;
    const t = setTimeout(() => { setDir(1); setStep((x) => x ?? 0); }, 900);
    return () => clearTimeout(t);
  }, [auto, pathname]);

  // Cari target langkah ini; lewati otomatis bila menunya tidak ada di tampilan ini.
  useLayoutEffect(() => {
    if (step === null) return;
    const s = STEPS[step];
    if (!s) { close(); return; }
    if (!s.targets) { setRect(null); setVia(""); return; }
    const hit = findTarget(s.targets);
    if (!hit && s.center) { setRect(null); setVia(""); return; }
    if (!hit) { setStep((x) => (x === null ? x : x + dir)); return; }
    hit.el.scrollIntoView({ block: "nearest", inline: "nearest" });
    const measure = () => setRect(hit.el.getBoundingClientRect());
    measure();
    setVia(hit.via);
    const id = setTimeout(measure, 250);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { clearTimeout(id); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [step, dir, close]);

  useEffect(() => {
    if (step === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, close]);

  if (step === null || !STEPS[step]) return null;
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  const centered = !s.targets || !rect;
  const body = s.body({ lite, name: first, viaMenu: via.startsWith("menu") && !s.targets?.[0].startsWith("menu") });
  const pad = 6;

  // Posisi bubble: di bawah target bila muat, kalau tidak di atasnya.
  let style: React.CSSProperties = {};
  if (!centered && rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(340, vw - 24);
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - w / 2), vw - w - 12);
    const sideBySide = rect.width < 300 && rect.left < 280 && vw >= 1024; // sidebar laptop: bubble di kanannya
    if (sideBySide) style = { width: w, left: rect.right + 16, top: Math.min(Math.max(12, rect.top - 40), vh - 260) };
    else if (rect.bottom + 230 < vh) style = { width: w, left, top: rect.bottom + 14 };
    else if (rect.top < 240) style = { width: w, left, bottom: 96 }; // target tinggi (mis. kartu avatar): bubble menempel di bawah layar
    else style = { width: w, left, bottom: vh - rect.top + 14 };
  }

  const go = (d: number) => { setDir(d); setStep((x) => (x === null ? x : Math.max(0, x + d))); };

  return (
    <div className="fixed inset-0 z-[80] print:hidden" role="dialog" aria-modal="true" aria-label="Tur sambutan EClub">
      <BackLayer onBack={close} />
      {/* Penahan klik + redup */}
      <div className={`absolute inset-0 ${centered ? "bg-[#1b0d0c]/60 backdrop-blur-[2px]" : ""}`} />
      {!centered && rect && (
        <div
          className="pointer-events-none absolute rounded-2xl ring-2 ring-gold transition-all duration-300"
          style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgba(27,13,12,0.62)" }}
        />
      )}
      <div
        className={`absolute ${centered ? "inset-x-4 top-1/2 mx-auto max-w-sm -translate-y-1/2" : ""}`}
        style={centered ? undefined : style}
      >
        <div key={step} className="flex animate-rise items-end gap-2">
          <SalsaAvatar size={40} className="mb-1" />
          <div className="relative flex-1 rounded-3xl rounded-bl-md bg-white p-4 shadow-lift">
            <button type="button" onClick={close} className="absolute top-2.5 right-2.5 rounded-full p-1 text-muted hover:bg-paper" aria-label="Tutup tur">
              <X className="h-4 w-4" />
            </button>
            <p className="pr-6 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">Salsa · {step + 1}/{STEPS.length}</p>
            <b className="mt-0.5 block text-[15px] text-heading">{s.title}</b>
            <p className="mt-1 text-sm leading-relaxed text-ink">{body}</p>
            <div className="mt-3 flex items-center justify-between gap-2">
              {step === 0 ? (
                <button type="button" onClick={close} className="text-xs font-semibold text-muted hover:text-heading">Lewati tur</button>
              ) : (
                <button type="button" onClick={() => go(-1)} className="text-xs font-semibold text-muted hover:text-heading">Kembali</button>
              )}
              {last ? (
                <div className="flex gap-2">
                  <Link href="/pusat-informasi" onClick={close} className="btn-ghost !px-3 !py-2 text-xs">Pusat Informasi</Link>
                  <button type="button" onClick={close} className="btn-primary !px-4 !py-2 text-xs">Mulai sekarang</button>
                </div>
              ) : (
                <button type="button" onClick={() => go(1)} className="btn-primary !px-4 !py-2 text-xs">{step === 0 ? "Ayo mulai" : "Lanjut"}</button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
