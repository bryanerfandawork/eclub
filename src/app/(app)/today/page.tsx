import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Part, Wait } from "@/components/part";
import { SmartNudge } from "@/components/ai/smart-nudge";
import { ShiftCard } from "@/components/shift/shift-card";
import { DayTiles } from "@/components/today/day-tiles";
import { StatusBox } from "@/components/today/status-box";
import { SubReminder } from "@/components/sub-card";
import { RunningBar } from "@/components/team/work-timer";
import { aiConfigured } from "@/lib/ai";
import { tanggalPanjang, todayJakarta } from "@/lib/format";
import { getFinNow } from "@/lib/finance-server";
import { getAccWaiting, getMyShift } from "@/lib/shift-server";
import { getSub } from "@/lib/sub-server";
import { getMyRunning } from "@/lib/worktime-server";
import { Attention, Birthday, Challenges, Comeback, Dates, DayEnd, Face, FreshChallenge, Game, Gratitude, Ikhtiar, Money, Notices, Offers, Routine, Services, Streak, Tasks, Tools, MoneyCard, TodayList, getBase, getCards, getDayState, getStatusHabits, topReady } from "./sections";
import { NowTop } from "@/components/day/now-section";
import { DreamTop, Week } from "./week";

export const metadata = { title: "Hari ini" };

/**
 * Hari ini tampil bertahap (28 Des 2026, Ridha): salam dan kartu kabar langsung bisa dipakai, bagian lain menyusul.
 * Yang ditunggu di sini hanya data yang memang sudah dibaca kerangka aplikasi, plus 3 hal yang sedang berjalan
 * (timer, shift, ACC kasir). Bagian baru: tulis di sections.tsx lalu pasang dengan <Part>. JANGAN menambah await di sini.
 *
 * Hari ini = serius dan cepat (pembagian tombol bawah, Ridha 1 Jan 2027). Urutannya:
 * salam → pengingat perpanjangan → pengingat cerdas → kartu geser (kartu pertama: kabar + 4 tombol harian, ditekan isinya muncul; kartu lain: rekap singkat tiap fitur) → 8 ikon → mimpi kecil → Sekarang ngapain + butuh perhatian (satu kartu) → daftar kebiasaan, tugas, syukur → Ikhtiar Langit → acara dekat → arah → satu ajakan.
 * JANGAN menaruh di sini: mimpi lengkap, tahap, misi, lencana (Taman); teman dan kilas balik (Aktivitas); ajak teman dan komisi (Profil).
 * Fitur baru: beri rekap singkat di kartu geser (lib/today-cards.ts), JANGAN menambah kartu tetap di halaman ini.
 */
export default async function TodayPage({ searchParams }: { searchParams: Promise<{ selesai?: string; trial?: string; /** Tantangan yang baru dibuat. */ tantangan?: string }> }) {
  // Dimulai lebih dulu, dibaca 4 tombol dan kotak kabar belakangan.
  const day = getDayState().catch(() => null);
  const habits = getStatusHabits().catch(() => []);
  const money = topReady().then(() => getFinNow()).then(({ pockets, books }) => ({ pockets, books }), () => ({ pockets: [], books: [] }));
  const [sp, { acc, admin, simple, firstName }, sub, running, myShift, accWait, cards] = await Promise.all([searchParams, getBase(), getSub(), getMyRunning(), getMyShift(), getAccWaiting(), getCards()]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Timer kerja yang sedang berjalan (SQL 076), supaya tidak lupa dijeda / diselesaikan. */}
      {running && <RunningBar r={running} back="/today" />}
      {/* Shift di bisnis (SQL 135): mulai / selesai kerja. */}
      <ShiftCard my={myShift} />
      {accWait && (
        <a href={`/api/bisnis/pilih?id=${accWait.shop}&ke=acc`} className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/60 p-4 text-sm">
          <span className="text-2xl">🧾</span>
          <span className="min-w-0 flex-1"><b className="block text-heading">{accWait.n} transaksi kasir menunggu ACC Anda</b><span className="text-xs text-muted">Kasir minta ubah atau batal. Lihat alasannya dulu.</span></span>
          <span className="shrink-0 text-xs font-bold text-brand">Buka</span>
        </a>
      )}

      {sp.selesai === "1" && (
        <section className="rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">
          <b>🎉 Selamat, setup awal Anda selesai!</b> Mulai sekarang EClub langsung membuka halaman ini setiap kali dibuka. Teman Tumbuh, mimpi bergambar, dan tahap Anda ada di Taman. Isian lain boleh dilengkapi pelan-pelan lewat menu Langkah Awal.
        </section>
      )}

      {/* Wajah: avatar + sapaan + api semangat + level. */}
      <header className="flex items-center gap-3">
        <Link href="/dashboard" className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-gold-soft ring-2 ring-gold/50" aria-label="Buka Taman Tumbuh">
          <Part quiet><Face /></Part>
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-extrabold text-heading">Halo{firstName ? `, ${firstName}` : ""} 👋</p>
          <p className="text-xs text-muted">{tanggalPanjang(todayJakarta())}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-[11px] font-bold text-heading">
          <Part quiet><Streak /></Part>
        </div>
      </header>

      {/* Langganan tinggal 7 hari atau baru berakhir: satu baris dengan tombolnya. */}
      <SubReminder sub={sub} />
      {/* Pengingat cerdas Pro AI: dibuat sekali sehari, dimuat belakangan supaya halaman tetap cepat. */}
      {aiConfigured() && (acc.tier === "pro" || admin) && !simple && <SmartNudge />}

      <Part quiet><Comeback /></Part>
      {simple ? (
        <Part wait={<Wait h="h-64" />}><Tasks /></Part>
      ) : (
        <DayTiles
          day={day}
          deck={{
            ...cards,
            // Dihitung ulang setiap halaman dimuat: kartu yang sudah terbuka ikut mengambil isi terbaru.
            stamp: new Date().getTime(),
            rich: {
              "/keuangan": cards.picked.includes("/keuangan") && <Part wait={<Wait h="h-44" />}><MoneyCard /></Part>,
            },
          }}
          start={sp.tantangan ? "kebiasaan" : null}
          panels={{
            uang: <Part wait={<Wait h="h-40" />}><Money /></Part>,
            kebiasaan: <><Part><Challenges /></Part><Part wait={<Wait h="h-40" />}><Routine /></Part></>,
            syukur: <Part wait={<Wait h="h-64" />}><Gratitude /></Part>,
            tugas: <Part wait={<Wait h="h-64" />}><Tasks /></Part>,
          }}
        >
          <StatusBox first={firstName} habits={habits} money={money} />
        </DayTiles>
      )}
      {sp.tantangan && <Part quiet><FreshChallenge id={sp.tantangan} /></Part>}
      <Part wait={<Wait h="h-44" />}><Services /></Part>
      <Part quiet wait={!simple && <Wait h="h-40" />}><DreamTop /></Part>
      <section className="rounded-2xl bg-brand shadow-soft" aria-label="Sekarang ngapain dan yang butuh perhatian">
        <Part quiet wait={<div className="h-44" aria-hidden />}><NowTop /></Part>
        <Part><Attention /></Part>
      </section>
      {!simple && <Part wait={<Wait h="h-72" />}><TodayList /></Part>}
      <Part wait={<Wait h="h-14" />}><Ikhtiar /></Part>
      {simple && <Part><Challenges /></Part>}
      <Part><Dates /></Part>
      <Part><Notices /></Part>
      <Part quiet><Birthday /></Part>

      <Part wait={!simple && <Wait h="h-28" />}><Week /></Part>
      {!simple && <Part quiet><DayEnd /></Part>}
      <Part quiet><Game /></Part>

      {simple && (
        <Link href="/journey" className="block rounded-2xl border border-gold/50 bg-gold-soft p-5 text-sm hover:brightness-95">
          <b className="block text-heading">🌱 Susun masa depan Anda juga di sini</b>
          <span className="mt-1 block text-muted">Tulis mimpi, rapikan keuangan, mulai dari 3 langkah ringan.</span>
          <span className="mt-2 inline-flex items-center gap-1 font-semibold text-brand">
            Lihat langkahnya <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      )}

      <Part quiet><Offers welcome={sp.trial === "mulai"} /></Part>
      <Part quiet><Tools /></Part>
    </div>
  );
}
