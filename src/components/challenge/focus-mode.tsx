"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { claimGame } from "@/app/actions/game";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { toast } from "@/components/toast";
import type { AvatarConfig } from "@/lib/avatar";
import { DURATIONS, dueNow, focusOf, hourNow, missedRun, progressOf, type Challenge } from "@/lib/challenge";
import { challengeLine, type ChallengeLine } from "@/lib/challenge-words";
import { greetOf, hourWib, todayJakarta } from "@/lib/format";
import { CareActions } from "./care";
import { Celebrate } from "./celebrate";
import { LogBox, type Patch } from "./log-box";
import { BackLayer } from "@/lib/back-layer";

const LS = "eclub_fokus";
const GIFT = "eclub_fokus_hadiah";
const OPEN_EVENT = "eclub:fokus";
const THREE_HOURS = 3 * 3_600_000;

/** Buka Mode Fokus dari mana saja (kartu di Hari ini, halaman Tantangan). id = langsung ke tantangan itu. */
export const openFocus = (id?: string) => window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));

/** Tanda setiap hal yang perlu diisi sekarang, supaya layar muncul lagi hanya bila ada yang baru. */
const sigOf = (due: Challenge[], day: string, hour: number) => due.flatMap((c) => { const d = dueNow(c, day, hour); return d?.slots.length ? d.slots.map((s) => `${c.id}:${s.k}`) : [c.id]; });

/**
 * Mode Fokus (Ridha, 22 Des 2026): saat ada tantangan berjalan, layar ini muncul lebih dulu ketika EClub dibuka di Hari ini
 * (menggantikan Layar Mulai Hari) dan hanya menampilkan yang perlu dilakukan sekarang. "Buka pekerjaan dulu" selalu ada:
 * layar menjadi pita tipis di atas. Halaman yang dibuka dari notifikasi (tugas dll.) tidak pernah ditutupi, hanya diberi pita.
 */
export function FocusMode({ items: fresh, avatar, first, plus, gift, tour, maxDays }: { items: Challenge[]; avatar: AvatarConfig; first: string; plus: boolean; gift: boolean; tour: boolean; maxDays: number | null }) {
  const path = usePathname();
  const router = useRouter();
  const [items, setItems] = useState(fresh);
  useEffect(() => setItems(fresh), [fresh]);
  // Jam & tanggal baru dibaca setelah halaman hidup, supaya tampilan server dan HP tidak berbeda.
  const [now, setNow] = useState<{ day: string; hour: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [a, setA] = useState(avatar);
  const dirty = useRef(false);

  useEffect(() => {
    const tick = () => setNow({ day: todayJakarta(), hour: hourNow() });
    tick();
    const t = setInterval(tick, 60_000);
    // Tahap tumbuh avatar dicatat di HP oleh Taman (avatar/grow-up.tsx).
    try {
      const s = Number(localStorage.getItem("eclub_stage"));
      if (s > 0) setA((x) => ({ ...x, stage: s }));
    } catch {}
    return () => clearInterval(t);
  }, []);

  const f = useMemo(() => (now ? focusOf(items, now.day, now.hour) : null), [items, now]);
  const sig = useMemo(() => (f && now ? sigOf(f.due, now.day, now.hour) : []), [f, now]);
  const live = items.some((c) => c.status === "active" || c.status === "done");

  // Muncul sendiri hanya di Hari ini, tanpa tujuan khusus (#bagian / ?parameter), dan bila ada yang perlu diisi / dirayakan.
  const checked = useRef("");
  useEffect(() => {
    if (!f || !now || open || path !== "/today") {
      if (path !== "/today") checked.current = "";
      return;
    }
    const key = `${now.day}|${sig.join()}|${f.finished.length}`;
    if (checked.current === key) return;
    checked.current = key;
    if (location.hash || location.search) return;
    if (!f.finished.length && !sig.length) return;
    try {
      if (tour && !localStorage.getItem("eclub_tour_v1")) return;
      const s = JSON.parse(localStorage.getItem(LS) || "null") as { day: string; sig: string[]; t: number } | null;
      if (s && s.day === now.day && Date.now() - s.t < THREE_HOURS && sig.every((x) => s.sig.includes(x))) return;
    } catch {}
    setPick(null);
    setOpen(true);
  }, [f, now, open, path, sig, tour]);

  useEffect(() => {
    const on = (e: Event) => {
      setPick((e as CustomEvent<string | undefined>).detail ?? null);
      setNow({ day: todayJakarta(), hour: hourNow() });
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, on);
    return () => window.removeEventListener(OPEN_EVENT, on);
  }, []);

  // Kembali ke aplikasi setelah lama ditinggal: ambil data terbaru (mis. sudah dicentang lewat WhatsApp / ganti hari).
  useEffect(() => {
    let away = 0;
    const on = () => {
      if (document.visibilityState === "hidden") away = Date.now();
      else if (away && Date.now() - away > 1_800_000) {
        checked.current = "";
        setNow({ day: todayJakarta(), hour: hourNow() });
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [router]);

  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, [open]);

  // Semua yang pernah tampil di layar ini, supaya tidak muncul lagi untuk hal yang sama setelah ditutup.
  const seen = useRef<string[]>([]);
  useEffect(() => {
    if (open) seen.current = [...new Set([...seen.current, ...sig])];
  }, [open, sig]);

  const close = useCallback(() => {
    if (now) {
      try {
        const old = JSON.parse(localStorage.getItem(LS) || "null") as { day: string; sig: string[] } | null;
        localStorage.setItem(LS, JSON.stringify({ day: now.day, sig: [...new Set([...(old?.day === now.day ? old.sig : []), ...seen.current, ...sig])], t: Date.now() }));
      } catch {}
    }
    setOpen(false);
    setPick(null);
    if (dirty.current) {
      dirty.current = false;
      router.refresh();
    }
  }, [now, sig, router]);

  // Pindah halaman lewat link di dalam layar fokus = layar ditutup.
  const lastPath = useRef(path);
  useEffect(() => {
    if (lastPath.current !== path) {
      lastPath.current = path;
      if (open) close();
    }
  }, [path, open, close]);

  const patch: Patch = useCallback(
    (id, day, log, r) => {
      dirty.current = true;
      setItems((list) => list.map((c) => (c.id !== id ? c : { ...c, logs: { ...c.logs, [day]: log }, done_count: r.count ?? c.done_count, last_done: log.done && (!c.last_done || day > c.last_done) ? day : c.last_done, status: r.finished ? "done" : c.status === "done" && r.finished === false ? "active" : c.status })));
      // Hadiah pagi Plus (dulu dibuka di Layar Mulai Hari) otomatis diberikan pada laporan pertama. Bukan poin tambahan.
      if (gift && log.done && r.finished !== undefined) {
        try {
          const today = todayJakarta();
          if (localStorage.getItem(GIFT) !== today) {
            localStorage.setItem(GIFT, today);
            void claimGame("pagi").then((x) => x?.ok && x.points ? toast(`🎁 Hadiah pagi +${x.points} poin`) : null, () => null);
          }
        } catch {}
      }
    },
    [gift],
  );

  if (!live || !now || !f) return null;
  const total = f.todays.length;

  if (!open) {
    if (path.startsWith("/tantangan") || (!f.finished.length && f.doneToday >= total)) return null;
    const c = f.due[0] ?? f.todays.find((x) => !x.logs[now.day]?.done);
    return (
      <button type="button" data-no-busy onClick={() => openFocus()} className="flex w-full items-center justify-center gap-2 bg-gradient-to-r from-brand-deep to-brand px-4 py-1.5 text-xs font-semibold text-white print:hidden" aria-label="Buka Mode Fokus">
        <span className="truncate">
          {f.finished.length ? `🎉 ${f.finished[0].title} selesai, yuk rayakan` : <>{c?.emoji} Hari {c ? progressOf(c, now.day).dayNo : 1} · {f.doneToday} dari {total}{f.due.length ? ` · ${f.due[0].title}` : ""}</>}
        </span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gold" />
      </button>
    );
  }
  return (
    <div className="fixed inset-0 z-[65] overflow-y-auto overscroll-contain bg-gradient-to-b from-brand-deep via-brand to-brand-deep text-white print:hidden" role="dialog" aria-modal="true" aria-label="Mode Fokus Tantangan">
      <BackLayer onBack={close} />
      <div className="mx-auto flex min-h-full max-w-md flex-col px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.25rem)]">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">Mode Fokus</p>
          <button type="button" data-no-busy onClick={close} className="flex items-center gap-1 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold hover:bg-white/20">
            Buka pekerjaan dulu <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
        {f.finished[0] ? (
          <div className="mt-6">
            <Celebrate key={f.finished[0].id} c={f.finished[0]} a={a} first={first} maxDays={maxDays} others={items.filter((x) => x.status === "active").length} onDone={() => { dirty.current = false; setItems((l) => l.filter((x) => x.id !== f.finished[0].id)); }} />
          </div>
        ) : (
          <Body items={items} f={f} now={now} a={a} first={first} plus={plus} pick={pick} setPick={setPick} patch={patch} close={close} />
        )}
      </div>
    </div>
  );
}

function Body({ items, f, now, a, first, plus, pick, setPick, patch, close }: { items: Challenge[]; f: ReturnType<typeof focusOf>; now: { day: string; hour: number }; a: AvatarConfig; first: string; plus: boolean; pick: string | null; setPick: (id: string | null) => void; patch: Patch; close: () => void }) {
  // Tantangan yang sedang diisi tetap di layar setelah tercentang (supaya bisa mengisi perasaan), sampai tekan Lanjut.
  const cur = items.find((c) => c.id === pick && c.status !== "paused") ?? f.due[0] ?? null;
  useEffect(() => {
    if (!pick && f.due[0]) setPick(f.due[0].id);
  }, [pick, f.due, setPick]);
  const miss = cur ? missedRun(cur, now.day) : 0;
  // Bolong 1 hari: tidak disinggung sama sekali. 2 hari: ajakan lembut. 3+: tawaran pilihan.
  const kind: ChallengeLine = !cur ? (now.hour >= 18 ? "malam" : "beres") : miss >= 2 ? "lewat" : "buka";
  const [line, setLine] = useState("");
  const [skipCare, setSkipCare] = useState(false);
  useEffect(() => setLine(challengeLine(kind)), [kind, cur?.id]);

  const p = cur ? progressOf(cur, now.day) : null;
  const others = f.due.filter((c) => c.id !== cur?.id);
  const due = cur ? !!dueNow(cur, now.day, now.hour) : false;
  const mile = p && cur ? DURATIONS.find((d) => d === cur.done_count && d < cur.goal_days) : null;

  return (
    <>
      <div className="mt-4 flex items-center gap-3">
        <TemanTumbuh a={a} mood={cur && due ? "senang" : "girang"} size={76} className="shrink-0" />
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold">
            {greetOf(hourWib())}
            {first ? `, ${first}` : ""}
          </h2>
          <p className="mt-0.5 text-sm text-white/80">{line}</p>
        </div>
      </div>

      {cur && p ? (
        <section className="mt-5 rounded-[28px] bg-white/10 p-5 ring-1 ring-white/10">
          <div className="flex items-start gap-3">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10 text-3xl">{cur.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-gold">
                Hari {p.dayNo} dari {cur.goal_days}
              </p>
              <h3 className="text-lg leading-tight font-extrabold">{cur.title}</h3>
              {cur.dream && <p className="mt-0.5 truncate text-xs text-white/70">✨ Untuk mimpi: {cur.dream}</p>}
            </div>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15" aria-hidden>
            <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${Math.max(2, p.pct)}%` }} />
          </div>
          {cur.promise && <p className="mt-3 border-l-2 border-gold/60 pl-3 text-sm text-white/85 italic">{cur.promise}</p>}
          <div className="mt-4">
            <LogBox key={cur.id} c={cur} day={now.day} hour={now.hour} patch={patch} dark plus={plus} />
          </div>
          {mile && p.log.done && <p className="mt-3 rounded-2xl bg-gold/20 px-3 py-2 text-center text-sm font-bold text-gold">🏅 {mile} hari terkumpul!</p>}
          {miss >= 3 && !skipCare && (
            <div className="mt-4 border-t border-white/10 pt-4">
              <p className="text-sm font-semibold">Kalau akhir-akhir ini terasa berat, kamu boleh menyesuaikan:</p>
              <div className="mt-2">
                <CareActions c={cur} dark onDone={() => setSkipCare(true)} />
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="mt-5 rounded-[28px] bg-white/10 p-5 text-center ring-1 ring-white/10">
          <p className="text-4xl">🌿</p>
          <p className="mt-2 text-lg font-extrabold">
            {f.todays.length ? `${f.doneToday} dari ${f.todays.length} tantangan hari ini terisi` : "Hari ini tidak ada jadwal tantangan"}
          </p>
          {f.next && (
            <p className="mt-1 text-sm text-white/80">
              Berikutnya: <b className="text-gold">{f.next.label}</b>
            </p>
          )}
        </section>
      )}

      {cur && !due && (
        <button type="button" data-no-busy onClick={() => (others[0] ? setPick(others[0].id) : close())} className="mt-4 w-full rounded-2xl bg-white py-3.5 text-base font-extrabold text-brand">
          {others[0] ? `Lanjut: ${others[0].title}` : "Selesai, buka EClub"}
        </button>
      )}
      {cur && due && others.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold text-white/70">Setelah ini</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {others.map((c) => (
              <button key={c.id} type="button" data-no-busy onClick={() => setPick(c.id)} className="max-w-full truncate rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20">
                {c.emoji} {c.title}
              </button>
            ))}
          </div>
        </div>
      )}
      {cur && !due && !others.length && f.next && (
        <p className="mt-3 text-center text-xs text-white/70">
          Berikutnya hari ini: <b className="text-gold">{f.next.label}</b>
        </p>
      )}

      {/* Penutup malam: memakai fitur yang sudah ada (Syukur, Rencana, Diary), bukan isian baru. */}
      {now.hour >= 18 && !f.due.length && (
        <div className="mt-4 rounded-3xl bg-black/15 p-4">
          <p className="text-sm font-bold">Tutup hari ini, 2 menit saja</p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs font-semibold">
            {(
              [
                ["🙏", "Satu syukur", "/kebiasaan"],
                ["📝", "Rencana besok", "/today#rencana"],
                ["📔", "Cerita di Diary", "/diary"],
              ] as const
            ).map(([e, t, h]) => (
              <Link key={h} href={h} onClick={close} className="rounded-2xl bg-white/10 px-2 py-3 hover:bg-white/20">
                <span className="block text-xl">{e}</span>
                {t}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto pt-6 text-center">
        <Link href="/tantangan" onClick={close} className="text-xs font-semibold text-white/70 underline underline-offset-4 hover:text-white">
          Lihat semua tantanganku
        </Link>
      </div>
    </>
  );
}
