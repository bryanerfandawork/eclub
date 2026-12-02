"use client";

import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Flame,
  FolderKanban,
  GraduationCap,
  Home,
  TrendingUp,
  User,
  Wallet,
} from "lucide-react";

/** Ukuran "panggung" asli. Seluruh adegan diperkecil mengikuti lebar layar. */
const W = 1000;
const H = 600;

/**
 * Mockup laptop + tablet + HP yang menampilkan EClub (contoh tampilan, bukan data asli).
 * Digambar pada ukuran tetap lalu di-scale agar proporsinya sama di HP maupun desktop.
 */
export function DevicesMockup() {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.34);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / W);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={box}
      className="relative mx-auto w-full max-w-5xl"
      style={{ height: H * scale }}
      aria-label="Tampilan EClub di laptop, tablet, dan HP"
      role="img"
    >
      <div
        className="absolute top-0 left-0 origin-top-left select-none"
        style={{ width: W, height: H, transform: `scale(${scale})` }}
      >
        <div className="absolute inset-x-24 top-16 bottom-10 -z-10 rounded-full bg-gold/25 blur-3xl" />
        <Laptop />
        <Tablet />
        <Phone />
      </div>
    </div>
  );
}

/* ---------- Laptop: Home (Gambaran besar) ---------- */

function Laptop() {
  const bars = [52, 58, 61, 66, 72, 80];
  return (
    <div className="absolute" style={{ left: 150, top: 0, width: 700 }}>
      <div className="rounded-t-[22px] border-[12px] border-b-[14px] border-heading bg-heading shadow-lift">
        <div className="flex h-[410px] overflow-hidden rounded-[6px] bg-paper">
          {/* sidebar */}
          <div className="flex w-[140px] shrink-0 flex-col gap-1 bg-brand-deep p-3 text-[11px] text-white/80">
            <p className="mb-3 px-2 text-[15px] font-bold text-white">
              <span className="mr-1 inline-grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] text-brand">
                E
              </span>
              Club
            </p>
            {[
              [Home, "Home", true],
              [CalendarCheck2, "Hari ini", false],
              [FolderKanban, "Aktivitas", false],
              [Wallet, "Keuangan", false],
              [GraduationCap, "Learn", false],
            ].map(([Icon, t, on]) => {
              const I = Icon as typeof Home;
              return (
                <span
                  key={t as string}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${on ? "bg-white/15 font-semibold text-white" : ""}`}
                >
                  <I className="h-3.5 w-3.5" /> {t as string}
                </span>
              );
            })}
          </div>
          {/* main */}
          <div className="flex-1 space-y-3 p-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[10px] font-semibold tracking-widest text-gold uppercase">
                  Gambaran besar
                </p>
                <p className="text-[19px] font-bold text-heading">Halo, Rina</p>
              </div>
              <span className="rounded-full bg-gold-soft px-2.5 py-1 text-[10px] font-bold text-brand">
                Plus
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-brand p-3 text-white">
                <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">
                  Posisi SEF
                </p>
                <p className="mt-1 text-[16px] font-bold">Sustain</p>
                <p className="text-[10px] text-white/75">
                  Level 3 · Systemation
                </p>
              </div>
              <div className="rounded-xl border border-line bg-white p-3">
                <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">
                  Rapor minggu ini
                </p>
                <p className="mt-1 text-[16px] font-bold text-heading">86%</p>
                <p className="text-[10px] text-muted">
                  12 dari 14 aksi selesai
                </p>
              </div>
              <div className="rounded-xl border border-line bg-white p-3">
                <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">
                  Mimpi terdekat
                </p>
                <p className="mt-1 text-[13px] font-bold text-heading">
                  Umroh berdua
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full w-[38%] rounded-full bg-gold" />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-[1.4fr_1fr] gap-3">
              <div className="rounded-xl border border-line bg-white p-3">
                <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">
                  Kekayaan bersih
                </p>
                <p className="mt-0.5 text-[18px] font-bold text-heading">
                  Rp187.450.000
                </p>
                <p className="flex items-center gap-1 text-[10px] text-success">
                  <TrendingUp className="h-3 w-3" /> naik 11% dalam 6 bulan
                </p>
                <div className="mt-2 flex h-[92px] items-end gap-2.5">
                  {bars.map((h, i) => (
                    <div
                      key={i}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <div
                        className={`w-full rounded-t-md ${i === bars.length - 1 ? "bg-brand" : "bg-brand/25"}`}
                        style={{ height: h }}
                      />
                      <span className="text-[8px] text-muted">
                        {["Jul", "Agu", "Sep", "Okt", "Nov", "Des"][i]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-2 rounded-xl border border-line bg-white p-3 text-[10px]">
                <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">
                  Perbarui perjalanan
                </p>
                {[
                  ["Mimpi", true],
                  ["Kondisi", true],
                  ["Potensi", true],
                  ["Action Plan", false],
                  ["Evaluasi", false],
                ].map(([t, ok]) => (
                  <p
                    key={t as string}
                    className="flex items-center gap-1.5 text-ink"
                  >
                    {ok ? (
                      <CheckCircle2 className="h-3 w-3 text-success" />
                    ) : (
                      <Circle className="h-3 w-3 text-line" />
                    )}{" "}
                    {t as string}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* alas laptop */}
      <div className="relative mx-[-48px] h-[16px] rounded-b-[18px] bg-gradient-to-b from-[#d9d1cd] to-[#b9afab] shadow-lift">
        <div className="mx-auto h-[6px] w-28 rounded-b-lg bg-[#a69c98]" />
      </div>
    </div>
  );
}

/* ---------- Tablet: Keuangan ---------- */

function Tablet() {
  return (
    <div
      className="absolute rounded-[28px] border-[11px] border-heading bg-paper shadow-lift"
      style={{ left: 20, top: 160, width: 290, height: 430 }}
    >
      <div className="h-full overflow-hidden rounded-[17px]">
        <div className="space-y-2.5 p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-bold text-heading">Keuangan</p>
            <span className="rounded-full bg-brand px-2 py-0.5 text-[9px] font-bold text-white">
              + Catat
            </span>
          </div>
          <div className="rounded-xl bg-heading p-3 text-white">
            <p className="text-[8px] font-semibold tracking-widest text-gold uppercase">
              Saldo semua kantong
            </p>
            <p className="text-[16px] font-bold">Rp23.300.000</p>
            <p className="text-[9px] text-white/70">
              Rp8,2 jt disisihkan untuk mimpi
            </p>
          </div>
          {[
            ["T", "Tunai pribadi", "Rp1.250.000", "bg-gold-soft text-brand"],
            ["B", "Rekening BCA", "Rp14.800.000", "bg-[#1f4e9c] text-white"],
            ["G", "GoPay", "Rp650.000", "bg-[#0f9d58] text-white"],
            ["U", "Kas Toko Keripik", "Rp6.600.000", "bg-brand text-white"],
          ].map(([i, t, v, c]) => (
            <div
              key={t}
              className="flex items-center gap-2 rounded-lg border border-line bg-white px-2.5 py-2"
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-md text-[10px] font-bold ${c}`}
              >
                {i}
              </span>
              <span className="flex-1 text-[10px] text-ink">{t}</span>
              <span className="text-[10px] font-semibold text-heading">
                {v}
              </span>
            </div>
          ))}
          <div className="rounded-lg border border-line bg-white p-2.5">
            <p className="flex items-center gap-1 text-[9px] font-semibold tracking-widest text-gold uppercase">
              <BarChart3 className="h-3 w-3" /> Laba rugi · Desember
            </p>
            <div className="mt-1.5 flex justify-between text-[10px]">
              <span className="text-muted">Pemasukan</span>
              <span className="font-semibold text-success">Rp9.400.000</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-muted">Pengeluaran</span>
              <span className="font-semibold text-danger">Rp5.150.000</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- HP: Hari ini ---------- */

function Phone() {
  return (
    <div
      className="absolute rounded-[30px] border-[8px] border-heading bg-paper shadow-lift"
      style={{ right: 30, top: 205, width: 200, height: 390 }}
    >
      <div className="mx-auto mt-1.5 h-3.5 w-16 rounded-full bg-heading" />
      <div className="space-y-2 p-2.5 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[8px] text-muted">Hari ini</p>
            <p className="text-[12px] font-bold text-heading">Rina 👋</p>
          </div>
          <span className="flex items-center gap-0.5 rounded-full bg-gold-soft px-1.5 py-0.5 text-[8px] font-bold text-brand">
            <Flame className="h-2.5 w-2.5" /> 12
          </span>
        </div>
        <div className="rounded-xl bg-brand p-2.5 text-white">
          <p className="text-[7px] font-semibold tracking-widest text-gold uppercase">
            Mimpi · Ibadah
          </p>
          <p className="text-[11px] font-bold">Umroh berdua</p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/20">
            <div className="h-full w-[38%] rounded-full bg-gold" />
          </div>
          <p className="mt-1 text-[7px] text-white/75">
            Rp23 jt dari Rp60 jt · 38%
          </p>
        </div>
        <div className="rounded-xl border border-line bg-white p-2">
          <p className="text-[9px] font-bold text-heading">
            Yang dikerjakan · 1/3
          </p>
          {[
            ["Posting promo keripik", "🎯 Jualan online", true],
            ["Kirim proposal klien", "🏢 Project Wedding", false],
            ["Rapat pengurus 20.00", "🕌 Pengajian", false],
          ].map(([t, label, done]) => (
            <p
              key={String(t)}
              className="mt-1.5 flex items-center gap-1.5 text-[9px]"
            >
              {done ? (
                <CheckCircle2 className="h-3 w-3 shrink-0 text-success" />
              ) : (
                <Circle className="h-3 w-3 shrink-0 text-line" />
              )}
              <span className="min-w-0">
                <span
                  className={`block truncate ${done ? "text-muted line-through" : "text-ink"}`}
                >
                  {t}
                </span>
                <span className="block text-[7px] text-muted">{label}</span>
              </span>
            </p>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <div className="rounded-xl border border-line bg-white p-1.5">
            <p className="text-[7px] font-semibold tracking-widest text-gold uppercase">
              Kebiasaan
            </p>
            <p className="text-[11px] font-bold text-heading">2/3</p>
          </div>
          <div className="rounded-xl border border-gold/50 bg-white p-1.5">
            <p className="text-[7px] font-semibold tracking-widest text-gold uppercase">
              Keuangan
            </p>
            <p className="text-[11px] font-bold text-heading">+450rb</p>
          </div>
        </div>
      </div>
      {/* menu bawah mengambang */}
      <div className="absolute inset-x-2 bottom-2 flex h-8 items-center justify-around rounded-full bg-brand-deep px-2">
        <Home className="h-3 w-3 text-white/70" />
        <FolderKanban className="h-3 w-3 text-white/70" />
        <span className="-mt-4 grid h-7 w-7 place-items-center rounded-full bg-gold text-white shadow">
          <CalendarCheck2 className="h-3.5 w-3.5" />
        </span>
        <GraduationCap className="h-3 w-3 text-white/70" />
        <User className="h-3 w-3 text-white/70" />
      </div>
    </div>
  );
}
