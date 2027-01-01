"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import {
  Crown,
  HelpCircle,
  LayoutGrid,
  LogOut,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { NoticeBell } from "./notice-bell";
import { PlanBadge } from "./plan-badge";
import { TierTag, TierTheme, TierWatcher } from "./tier-theme";
import type { AppTier } from "@/lib/tier-theme";
import { InstallPrompt } from "./install-prompt";
import { RestReminder } from "./rest/rest-reminder";
import { NavProgress } from "./nav-progress";
import { HashOpen } from "./hash-open";
import { NoticeSync } from "./notice-sync";
import { FormBusy } from "./form-busy";
import { ConfirmHost } from "./confirm";
import { GeoHost } from "./geo/host";
import { ShiftBridge } from "./shift/bridge";
import { Toaster } from "./toast";
import { Suspense } from "react";
import { Logo } from "./logo";
import { SetupProvider, StepBar, StepNext } from "./step-bar";
import { liteSidebarNav, mobileNav, sidebarNav, simpleMobileNav, simpleSidebarNav } from "./nav-config";
import { signOut } from "@/app/actions/auth";
import { AmalanReminderPopup } from "./amalan/reminder";
import { WaGroupPopup } from "./wa-group";
import { PomodoroPlayer } from "./pomodoro/player";
import { FocusMode } from "./challenge/focus-mode";
import type { Challenge } from "@/lib/challenge";
import type { AvatarConfig } from "@/lib/avatar";
import { WelcomeTour } from "./help/welcome-tour";
import { MenuSheet, MenuStrip, MenuUsageTracker, openMenu } from "./menu-sheet";

function isActive(pathname: string, href: string) {
  // Menu Aktivitas membuka Linimasa, tapi tetap menyala di semua halaman /tim.
  const base = href.split("#")[0] === "/tim/linimasa" ? "/tim" : href.split("#")[0];
  // Ruang diskusi adalah tab di menu Aktivitas.
  if (base === "/tim" && !href.includes("#") && pathname.startsWith("/komunitas")) return true;
  if (href.includes("#")) return false;
  return pathname === base || pathname.startsWith(base + "/");
}

export function AppShell({
  children,
  name,
  email,
  demo,
  plan,
  tier = plan,
  tierMark,
  admin,
  ai = true,
  team = false,
  simple = false,
  lite = false,
  member = false,
  unread = 0,
  biz = false,
  bizOp = false,
  tour = false,
  focus = null,
  setupDone = false,
}: {
  children: React.ReactNode;
  name: string;
  email: string;
  demo: boolean;
  plan: "free" | "plus";
  /** Pro AI = Plus + asisten AI. */
  tier?: "free" | "plus" | "pro";
  /** Berubah saat paket atau tanggal aktif berubah, pemicu pop-up selamat (lihat tier-theme.tsx). */
  tierMark?: string;
  admin: boolean;
  ai?: boolean;
  /** Tampilkan menu Ruang Kerja Tim. */
  team?: boolean;
  /** Menu sederhana (member dari undangan tim). */
  simple?: boolean;
  /** Tampilan Sederhana: akun Gratis (bukan admin). Menu dasar saja + tombol "Lihat fitur Plus". */
  lite?: boolean;
  /** Tergabung / diundang ke Aktivitas (untuk menu Aktivitas di Tampilan Sederhana). */
  member?: boolean;
  /** Pemberitahuan tim yang belum dibaca. */
  unread?: number;
  /** Tampilkan tombol Bisnisku (ikon toko) di header HP: pemilik usaha / Plus. */
  biz?: boolean;
  /** Operator bisnis orang lain (SQL 098): ikon Bisnisku tetap tampil di Tampilan Sederhana. */
  bizOp?: boolean;
  /** Akun baru: tur sambutan Salsa muncul otomatis sekali (lihat help/welcome-tour.tsx). */
  tour?: boolean;
  /** Tantangan yang berjalan (SQL 116): layar Mode Fokus di Hari ini, pita tipis di halaman lain. */
  focus?: { items: Challenge[]; avatar: AvatarConfig; plus: boolean; maxDays: number | null } | null;
  /** Setup awal sudah selesai: penunjuk langkah tidak tampil dan datanya tidak dibaca. */
  setupDone?: boolean;
  /** (Tidak dipakai lagi: Tim kini selalu ada di menu bawah HP.) */
  teamNav?: boolean;
}) {
  const groups = simple
    ? simpleSidebarNav.map((g) => ({ ...g, items: g.items.filter((i) => !i.team || team) }))
    : lite
      ? liteSidebarNav.map((g) => ({ ...g, items: g.items.filter((i) => !i.member || member) }))
      : sidebarNav.map((g) => ({ ...g, items: g.items.filter((i) => (!i.team || team) && (!i.ai || ai)) }));
  const bottom = simple ? simpleMobileNav : mobileNav;
  // Member dari undangan tim: Laporan Harian tampil sebagai daftar kerja biasa dulu, tanpa penunjuk 5 langkah.
  const pathname = usePathname();
  const hideSteps = simple && pathname.startsWith("/today");
  const bottomHrefs = useMemo(() => bottom.map((i) => i.href), [bottom]);
  const allItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  // Bar menu mini hanya di halaman yang paling sering dibuka (Hari ini & Home).
  // Hari ini punya ikon layanan sendiri (ServiceGrid), jadi strip hanya di Taman Tumbuh.
  const showStrip = pathname === "/dashboard";
  // Taman Tumbuh (Home): bagian atas merah penuh seperti layar game, bar menu mini pindah ke bawah.
  const play = pathname === "/dashboard";
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // Nuansa warna aplikasi mengikuti paket. Admin tanpa paket memakai warna merek (Plus).
  const look: AppTier = tier === "free" && admin ? "plus" : tier;
  const rich = look !== "free";

  return (
    <div data-tier={look} className="min-h-dvh bg-paper lg:pl-[264px] print:pl-0">
      <TierTheme tier={look} />
      {tierMark && <TierWatcher mark={tierMark} first={name === "Sahabat EClub" ? "" : name.trim().split(/\s+/)[0]} />}
      <Suspense fallback={null}>
        <NavProgress />
        <HashOpen />
        {team && !demo && <NoticeSync unread={unread} />}
        <Toaster first={name === "Sahabat EClub" ? "" : name.trim().split(/\s+/)[0]} />
        <WelcomeTour auto={tour} lite={lite} name={name} />
        <AmalanReminderPopup />
        {!demo && <ShiftBridge />}
        <WaGroupPopup enabled={!demo && (plan === "plus" || admin)} />
      </Suspense>
      {!demo && <RestReminder first={name === "Sahabat EClub" ? "" : name.trim().split(/\s+/)[0]} />}
      {!demo && <PomodoroPlayer owner={email} plus={plan === "plus" || admin} />}
      <FormBusy />
      <GeoHost />
      <ConfirmHost />
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden print:!hidden w-[264px] flex-col border-r border-line bg-white lg:flex">
        <div className={`flex items-center justify-between gap-2 px-6 ${look === "pro" ? "border-b-2 border-gold bg-gradient-to-r from-brand-deep to-brand py-5" : rich ? "bg-brand py-5" : "pt-6 pb-4"}`}>
          <Link href="/dashboard" className="flex items-center gap-2">
            <Logo light={rich} />
            <TierTag tier={tier} />
          </Link>
          {team && <NoticeBell unread={unread} />}
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((group) => (
            <div key={group.section} className="mt-4">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted/80">
                {group.section}
              </p>
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                const cls = `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition ${
                  active
                    ? "bg-brand text-white shadow-soft"
                    : "text-ink/80 hover:bg-paper hover:text-heading"
                }`;
                const inner = (
                  <>
                    <Icon
                      className={`h-[18px] w-[18px] ${active ? "text-gold" : "text-muted group-hover:text-heading"}`}
                      strokeWidth={1.8}
                    />
                    <span className="min-w-0 flex-1">
                      {item.label}
                      {item.sub && <span className={`block text-[11px] leading-snug font-normal ${active ? "text-white/80" : "text-muted"}`}>{item.sub}</span>}
                    </span>
                    {item.href === "/tim" && unread > 0 && (
                      <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-heading">{unread}</span>
                    )}
                    {item.soon && (
                      <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold text-muted">
                        Segera
                      </span>
                    )}
                  </>
                );
                return item.soon ? (
                  <span
                    key={item.label}
                    className={`${cls} cursor-default opacity-70 hover:bg-transparent`}
                  >
                    {inner}
                  </span>
                ) : (
                  <Link key={item.label} href={item.href} className={cls} data-tour={item.href}>
                    {inner}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="space-y-1 px-3 pb-3">
          <Link
            href="/pusat-informasi"
            data-tour="help"
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition ${pathname.startsWith("/pusat-informasi") ? "bg-brand text-white" : "text-ink/80 hover:bg-paper hover:text-heading"}`}
          >
            <HelpCircle className={`h-[18px] w-[18px] ${pathname.startsWith("/pusat-informasi") ? "text-gold" : "text-muted"}`} strokeWidth={1.8} /> Pusat Informasi
          </Link>
          {lite ? (
            <Link
              href="/fitur-plus"
              data-tour="plus"
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition ${pathname.startsWith("/fitur-plus") ? "bg-brand text-white" : "bg-gold-soft text-brand hover:brightness-95"}`}
            >
              <Sparkles className="h-[18px] w-[18px] text-gold" /> Lihat fitur Plus
            </Link>
          ) : (
            plan === "free" && !admin && (
              <Link
                href="/paket"
                className="flex items-center gap-3 rounded-xl bg-gold-soft px-3 py-2.5 text-[14px] font-semibold text-brand hover:brightness-95"
              >
                <Crown className="h-[18px] w-[18px] text-gold" /> {ai ? "Upgrade paket" : "Upgrade ke Plus"}
              </Link>
            )
          )}
          {plan === "plus" && (
            <Link
              href="/paket"
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition ${pathname.startsWith("/paket") || pathname.startsWith("/beli") ? "bg-brand text-white" : "text-ink/80 hover:bg-paper hover:text-heading"}`}
            >
              <Crown className="h-[18px] w-[18px] text-gold" strokeWidth={1.8} /> Langganan saya
            </Link>
          )}
          {ai && tier === "plus" && !admin && (
            <Link
              href="/beli/pro"
              className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-brand-deep to-brand px-3 py-2.5 text-[14px] font-semibold text-white hover:brightness-110"
            >
              <Sparkles className="h-[18px] w-[18px] text-gold" /> Naik ke Pro AI
            </Link>
          )}
          {admin && (
            <Link
              href="/admin"
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition ${
                pathname.startsWith("/admin")
                  ? "bg-brand text-white"
                  : "text-ink/80 hover:bg-paper hover:text-brand"
              }`}
            >
              <ShieldCheck
                className={`h-[18px] w-[18px] ${pathname.startsWith("/admin") ? "text-gold" : "text-muted"}`}
                strokeWidth={1.8}
              />{" "}
              Panel Admin
            </Link>
          )}
        </div>
        <div className="border-t border-line p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-gold-soft text-sm font-bold text-heading">
              {initials || "E"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-heading">
                <span className="truncate">{name}</span>{" "}
                {admin ? (
                  <span className="rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-bold text-gold">
                    Admin
                  </span>
                ) : (
                  <PlanBadge plan={tier} />
                )}
              </p>
              <p className="truncate text-xs text-muted">{email}</p>
            </div>
            <form action={signOut}>
              <button
                className="rounded-lg p-2 text-muted hover:bg-paper hover:text-heading"
                title="Keluar"
                aria-label="Keluar"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Header mobile */}
      <header className={`print:hidden sticky top-0 z-20 flex items-center justify-between px-5 py-3 lg:hidden ${play ? "bg-brand-deep" : look === "pro" ? "border-b-2 border-gold bg-gradient-to-r from-brand-deep to-brand" : rich ? "bg-brand" : "border-b border-line/70 bg-paper/85 backdrop-blur-xl"}`}>
        <Link href="/dashboard" className="relative">
          <Logo light={play || rich} />
          <TierTag tier={tier} className="absolute -right-1.5 -bottom-2" />
        </Link>
        <div className="flex items-center gap-2">
          {team && <NoticeBell unread={unread} />}
          <Link
            href="/pusat-informasi"
            data-tour="help"
            className={`grid h-9 w-9 place-items-center rounded-full border ${pathname.startsWith("/pusat-informasi") ? "border-brand bg-brand text-white" : "border-line bg-white text-brand"}`}
            aria-label="Pusat Informasi (bantuan)"
            title="Pusat Informasi"
          >
            <HelpCircle className="h-4 w-4" />
          </Link>
          <button
            type="button"
            data-tour="menu"
            onClick={openMenu}
            className="flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-heading"
            aria-label="Semua menu"
          >
            <LayoutGrid className="h-4 w-4 text-brand" /> Menu
          </button>
          {biz && ((!simple && !lite) || bizOp) && (
            <Link href="/bisnis" data-tour="/bisnis" className={`grid h-9 w-9 place-items-center rounded-full border ${pathname.startsWith("/bisnis") ? "border-brand bg-brand text-white" : "border-line bg-white text-brand"}`} aria-label="Bisnisku">
              <Store className="h-4 w-4" />
            </Link>
          )}
        </div>
      </header>

      <MenuSheet
        groups={groups}
        exclude={bottomHrefs}
        lite={lite}
        showSub={plan === "plus"}
        showUpgrade={plan === "free" && !admin && !lite}
        showPro={ai && tier === "plus" && !admin}
        admin={admin}
        ai={ai}
      />
      <MenuUsageTracker all={allItems} />

      {demo && (
        <div className="print:hidden border-b border-gold/30 bg-gold-soft px-5 py-2 text-center text-xs font-medium text-heading">
          Mode demo · Anda melihat data contoh. Data asli aktif setelah database
          disambungkan.
        </div>
      )}

      {focus && <FocusMode {...focus} gift={focus.plus} tour={tour} first={name === "Sahabat EClub" ? "" : name.trim().split(/\s+/)[0]} />}

      {/* pb-44 di HP: isi paling bawah tidak tertutup tombol AI melayang (bottom 112px + 56px) dan menu bawah. */}
      <main className={`mx-auto w-full max-w-6xl px-5 pb-44 lg:px-10 lg:pb-16 print:p-0 ${play ? "pt-0" : "pt-6 lg:pt-10"}`}>
        <SetupProvider finished={setupDone}>
        {!hideSteps && <StepBar />}
        {children}
        {/* Bar menu mini di bawah isi halaman (13 Des 2026, Ridha): bagian atas untuk yang dikerjakan / dilihat dulu. */}
        {showStrip && (
          <div className="mt-8">
            <MenuStrip groups={groups} exclude={bottomHrefs} />
          </div>
        )}
        {!hideSteps && <StepNext />}
        </SetupProvider>
      </main>

      {/* Asisten Pro AI (disembunyikan sampai fitur AI dinyalakan, lihat aiConfigured). Member non-Pro melihat penjelasannya. */}
      {ai && !lite && !pathname.startsWith("/asisten") && !pathname.startsWith("/tim/linimasa") && (
        <Link
          href="/asisten"
          data-tour="/asisten"
          className="print:hidden fixed right-5 bottom-[112px] z-30 grid h-12 w-12 place-items-center rounded-full bg-gold text-heading shadow-lift transition hover:scale-105 active:scale-95 lg:right-8 lg:bottom-8"
          aria-label="Asisten Pro AI"
          title="Asisten Pro AI"
        >
          <Sparkles className="h-6 w-6" strokeWidth={2} />
          {tier === "pro" && <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-paper bg-success" />}
        </Link>
      )}

      <InstallPrompt />

      {/* Menu bawah HP: bar melayang membulat, tombol "Hari ini" duduk di lekukan tengah. */}
      <nav className="print:hidden pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-paper via-paper/85 to-transparent px-4 pt-8 lg:hidden">
        <div className="pointer-events-auto relative mx-auto mb-1 h-16 max-w-md drop-shadow-[0_10px_24px_rgba(42,29,28,0.28)]">
          {/* Latar bar: kiri + lekukan + kanan (satu warna, tanpa sambungan terlihat) */}
          <div className="absolute inset-0 flex" aria-hidden>
            <div className={`flex-1 rounded-l-[26px] ${rich ? "bg-brand-deep" : "bg-white"}`} />
            <svg viewBox="0 0 104 64" className={`-mx-px h-16 w-[104px] shrink-0 ${rich ? "fill-brand-deep" : "fill-white"}`} preserveAspectRatio="none">
              <path d="M0 0H8Q18 0 20.06 6A32 32 0 1 0 83.94 6Q86 0 96 0H104V64H0Z" />
            </svg>
            <div className={`flex-1 rounded-r-[26px] ${rich ? "bg-brand-deep" : "bg-white"}`} />
          </div>
          <ul className="relative grid h-full grid-cols-[1fr_1fr_104px_1fr_1fr]">
            {bottom.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              if (item.primary) {
                // Tombol tengah: dibuka setiap hari, jadi duduk menonjol di lekukan bar.
                return (
                  <li key={item.href} className="relative">
                    <Link
                      href={item.href}
                      data-tour={item.href}
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      className={`absolute -top-[18px] left-1/2 grid h-[52px] w-[52px] -translate-x-1/2 place-items-center rounded-full transition active:scale-95 ${rich ? "bg-gradient-to-b from-[#e3c583] to-gold text-brand-deep shadow-[0_6px_16px_rgba(198,161,91,0.45)]" : "bg-brand text-white shadow-lift"} ${active ? (rich ? "ring-2 ring-white/70" : "ring-4 ring-brand/20") : ""}`}
                    >
                      <Icon className="h-6 w-6" strokeWidth={2.2} />
                    </Link>
                    <span className={`absolute inset-x-0 bottom-2 text-center text-[10px] font-semibold tracking-wide ${active ? (rich ? "text-gold" : "text-brand") : rich ? "text-white/60" : "text-muted"}`}>{item.label}</span>
                  </li>
                );
              }
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    data-tour={item.href}
                    aria-current={active ? "page" : undefined}
                    className="flex h-full flex-col items-center justify-center gap-1 transition active:scale-95"
                  >
                    <Icon className={`h-[21px] w-[21px] ${active ? (rich ? "text-gold" : "text-brand") : rich ? "text-white/60" : "text-muted"}`} strokeWidth={active ? 2.2 : 1.7} />
                    <span className={`text-[10px] font-semibold tracking-wide ${active ? (rich ? "text-white" : "text-brand") : rich ? "text-white/60" : "text-muted"}`}>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>
    </div>
  );
}
