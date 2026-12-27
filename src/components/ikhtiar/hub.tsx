"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ComponentProps } from "react";
import { Bell, Check, ChevronDown, Lock, Pencil, Play, Plus, Search, Trash2 } from "lucide-react";
import { AmalanPlay } from "@/components/amalan/amalan-play";
import { PageHeader } from "@/components/ui";
import { deleteOwnItem, saveFaith, saveFaithShare, saveOwnItem, savePrayOn } from "@/app/actions/ikhtiar";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { FAITHS, FAITH_KEYS, MAX_COUNT, WORDS, ownIn, catsOf, chainOf, chainsOf, inFaith, isFreeSet, readingOf, readingsOf, rib, setTitle, stepsFor, sum, titleOf, type Cat, type Faith, type Reading, type Session, type Step } from "@/lib/ikhtiar";
import type { IkhtiarLimits, IkhtiarState } from "@/lib/ikhtiar-server";
import { clock, currentPrayer, prayerTimes, type PrayerKey } from "@/lib/prayer";
import { QuranBeranda } from "@/components/quran/beranda";
import type { QData, QLimits } from "@/lib/quran";
import { addAmalan } from "@/app/actions/amalanku";
import { isRowDone, titleFor, type AmalankuState } from "@/lib/amalanku";
import type { HajatCtx, SaranSumber } from "@/lib/amalanku-server";
import type { HajatKey } from "@/lib/hajat";
import type { NotifKind } from "@/lib/notif-kinds";
import { WAKTU_EMOJI, waktuKeys, waktuOf, type Waktu } from "@/lib/deeds";
import { Amalanku, type RacikAccess } from "./amalanku";
import { TeksBacaan } from "./amalan-detail";
import { Counter, textOf } from "./counter";
import { FaithPick } from "./faith-pick";
import { Reminders } from "./reminders";
import { useCounts } from "./use-counts";

export type HubTab = "amalanku" | "baca" | "quran" | "main" | "pengingat";
const TABS: { key: HubTab; label: string }[] = [
  { key: "amalanku", label: "Amalanku" },
  { key: "baca", label: "Dzikir & doa" },
  { key: "quran", label: "Al-Qur'an" },
  { key: "main", label: "Main" },
  { key: "pengingat", label: "Pengingat" },
];
const SLOTS: PrayerKey[] = ["subuh", "dzuhur", "ashar", "maghrib", "isya"];
const SLOT_NAME: Record<PrayerKey, string> = { subuh: "Subuh", dzuhur: "Dzuhur", ashar: "Ashar", maghrib: "Maghrib", isya: "Isya" };
const VERSION_KEY = "eclub_ikhtiar_bakda";
const VERSIONS = [
  { key: "bakda", label: "Singkat" },
  { key: "bakda_tarjih", label: "Lengkap" },
];

type Props = { /** Jenis notifikasi yang dimatikan. */ off: NotifKind[]; st: IkhtiarState; limits: IkhtiarLimits; tab: HubTab; /** Buka penghitung set ini (dari notifikasi). */ buka?: string; /** Tampilkan bacaan ini (dari mimpi / tantangan). */ baca?: string; sholat?: PrayerKey; /** Isi bagian Main. Mode-nya ditentukan di sini dari agama yang sedang dipilih. */ game: Omit<ComponentProps<typeof AmalanPlay>, "mode">; gameReady: boolean; /** Kosong = Al-Qur'an disembunyikan admin. */ quran: { first: QData | null; limits: QLimits; hidden: boolean } | null; /** Kunci notifikasi HP. */ publicKey: string | null; amalan: { st: AmalankuState; ctx: HajatCtx; saran: SaranSumber[]; /** Dari halaman lain: langsung buka saran ini. */ hajat?: HajatKey; dream?: string; ai: RacikAccess } };

export function IkhtiarHub({ st: all, limits, tab: firstTab, buka, baca, sholat, game, gameReady, quran, publicKey, amalan, off }: Props) {
  const router = useRouter();
  const [tabNow, setTabState] = useState<HubTab>(firstTab);
  const [faith, setFaith] = useState<Faith>(all.faith ?? "umum");
  const [chosen, setChosen] = useState(!!all.faith);
  /** Baru menjawab "ya, ingatkan", tetapi notifikasi HP belum menyala di akun ini. */
  const [askPhone, setAskPhone] = useState(false);
  // Al-Qur'an hanya untuk Islam, dan bisa disembunyikan admin.
  const withQuran = !!quran && faith === "islam";
  const tabs = TABS.filter((t) => t.key !== "quran" || withQuran);
  const tab = tabNow === "quran" && !withQuran ? "baca" : tabNow;
  // Bacaan sendiri hanya tampil di agama tempat ia ditulis.
  const st = useMemo(() => ({ ...all, own: ownIn(faith, all.own) }), [all, faith]);
  const w = WORDS[faith];
  const [, start] = useTransition();
  const counts = useCounts({ sessions: st.sessions, uid: st.uid, ready: st.ready && st.uid !== "demo", day: st.day, at: st.at });
  const [active, setActive] = useState<{ s: Session; from?: number } | null>(null);
  const [remindFor, setRemindFor] = useState<string | null>(null);

  const setTab = (t: HubTab) => {
    setTabState(t);
    window.history.replaceState(null, "", `/amalan?tab=${t}`);
  };
  const changeFaith = (f: Faith) => {
    setFaith(f);
    setChosen(true);
    start(async () => {
      const r = await saveFaith(f).catch(() => null);
      if (!r?.ok) toast(r?.error ?? "Koneksi terputus. Coba lagi.", "error");
      else {
        if (r.pray) toast("Pengingat sholat menyala 🔔 Atur di bagian Pengingat.");
        router.refresh();
      }
    });
  };
  /** Tombol "Ingatkan" langsung menyalakan, lalu membuka pengaturannya. */
  const prayNow = () =>
    start(async () => {
      const r = await savePrayOn(true).catch(() => null);
      if (r?.ok) toast("Pengingat sholat menyala 🔔");
      else toast(r?.error ?? "Koneksi terputus. Coba lagi.", "error");
      setTab("pengingat");
      router.refresh();
    });
  const allowed = useCallback((key: string) => limits.full || isFreeSet(key), [limits.full]);
  const { open } = counts;
  const play = useCallback(
    (key: string, slot: PrayerKey | "" = "", count?: number, from?: number) => {
      if (!allowed(key)) return router.push("/fitur-plus");
      const steps = stepsFor(key, st.own, count);
      if (steps) setActive({ s: open(key, slot, steps), from });
    },
    [allowed, open, router, st.own],
  );

  /** Baca lagi dari rangkaian yang sudah selesai, tanpa mengubah catatannya. */
  const reread = (s: Session, from: number) => setActive({ s, from });

  // Dari notifikasi: langsung ke penghitungnya, sekali saja. Menunggu hitungan di HP selesai dibaca.
  // Alamat lalu dibersihkan, dan halaman TIDAK dimuat ulang dari awal karenanya: dulu penghitung ikut tertutup.
  const latest = useRef({ play, allowed, faith, own: st.own });
  latest.current = { play, allowed, faith, own: st.own };
  useEffect(() => setTabState(firstTab), [firstTab]);
  const [shownRead, setShownRead] = useState(baca);
  useEffect(() => {
    if (baca) setShownRead(baca);
  }, [baca]);
  useEffect(() => {
    if (!sholat && !buka) return;
    const t = setTimeout(() => {
      const { play, allowed, faith, own } = latest.current;
      if (sholat) {
        let v = "bakda";
        try {
          v = localStorage.getItem(VERSION_KEY) ?? v;
        } catch {}
        if (faith === "islam") play(`c:${chainOf(v)?.sholat && allowed(`c:${v}`) ? v : "bakda"}`, sholat);
      } else if (buka && setTitle(buka, own) && allowed(buka)) play(buka);
      window.history.replaceState(null, "", "/amalan");
    }, 60);
    return () => clearTimeout(t);
  }, [sholat, buka]);

  // Dzikir sesudah sholat yang belum selesai tampil di kartunya sendiri (waktu sholatnya berwarna emas).
  const openList = counts.list.filter((s) => s.status === "open" && inFaith(faith, s.set_key) && !(s.slot && faith === "islam") && sum(s.steps, "c") > 0 && setTitle(s.set_key, st.own)).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const remind = (key: string) => {
    // Sholat 5 waktu dan membaca Al-Qur'an sudah punya pengingat sendiri, jadi tidak dibuat dua.
    if (key === "a:sholat5") return prayNow();
    if (key === "a:tilawah" && withQuran) key = "quran";
    setRemindFor(key);
    setTab("pengingat");
  };

  // Belum memilih agama: ditanya dulu, tidak ada bacaan yang tampil sebelum dipilih.
  if (!chosen)
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Taman Tumbuh" title="Ikhtiar Langit" desc="Usaha jalan, doa juga jalan. Doa, amalan, dan kalimat baik untuk menemani usahamu." />
        <section className="card max-w-xl p-5 lg:p-6">
          <FaithPick
            onDone={(f, notif) => {
              setFaith(f);
              setAskPhone(notif && !all.push);
              setChosen(true);
            }}
          />
        </section>
      </div>
    );

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Taman Tumbuh" title="Ikhtiar Langit" desc={`${w.desc} untuk menemani usahamu. Hitungan bisa dijeda dan dilanjutkan kapan saja.`} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label className="flex items-center gap-2 text-sm text-muted">
          Bacaan untuk
          <span className="relative">
            <select value={faith} onChange={(e) => changeFaith(e.target.value as Faith)} aria-label="Pilih agama" className="appearance-none rounded-full border border-line bg-white py-2 pr-9 pl-4 text-sm font-bold text-heading">
              {FAITH_KEYS.map((f) => (
                <option key={f} value={f}>
                  {FAITHS[f]}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted" />
          </span>
        </label>
        <span className="text-xs text-muted">🔒 Tidak terlihat anggota lain.</span>
      </div>
      {askPhone && (
        <Link href="/aktifkan-notifikasi?next=/amalan" className="block rounded-2xl border border-gold/50 bg-gold-soft/50 px-4 py-3 text-sm font-semibold text-heading">
          🔔 Satu langkah lagi: nyalakan notifikasi HP supaya pengingat bisa masuk ›
        </Link>
      )}
      {st.share !== undefined && <ShareAsk faith={faith} chosen={!!all.faith} share={st.share} />}

      <div className={`grid gap-1 rounded-2xl bg-white p-1 ring-1 ring-line ${withQuran ? "grid-cols-5" : "grid-cols-4"}`} role="tablist" aria-label="Bagian Ikhtiar Langit">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" data-no-busy aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`rounded-xl px-0.5 py-2.5 text-xs leading-tight font-semibold sm:text-sm ${tab === t.key ? "bg-brand text-white" : "text-heading"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {!st.ready && <p className="rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">Penghitung sudah bisa dipakai di HP ini. Tersimpan di akun setelah admin menjalankan SQL 141.</p>}

      {tab === "amalanku" && <Amalanku {...amalan} faith={faith} own={st.own} list={counts.list} reminders={st.reminders} allowed={allowed} play={play} remind={remind} />}
      {tab === "baca" && (
        <div className="space-y-6">
          {openList.length > 0 && (
            <section aria-label="Belum selesai" className="space-y-2">
              {openList.slice(0, 4).map((s) => (
                <Unfinished key={s.id} s={s} title={setTitle(s.set_key, st.own)!} onOpen={() => play(s.set_key, s.slot, s.steps.length === 1 ? s.steps[0].n : undefined)} onDrop={async () => (await askConfirm("Hentikan hitungan ini? Kamu tidak akan diingatkan lagi.", "Ya, hentikan", "info")) && counts.drop(s.id)} />
              ))}
            </section>
          )}
          {faith === "islam" ? <AfterPrayer amalan={amalan.st} st={st} list={counts.list} allowed={allowed} play={play} reread={reread} onRemind={prayNow} /> : <MainChain faith={faith} list={counts.list} play={play} reread={reread} />}
          <Library mine={amalan.st.rows.map((r) => r.set_key)} key={`${faith}${shownRead ?? ""}`} faith={faith} first={shownRead} limits={limits} allowed={allowed} list={counts.list} play={play} remind={remind} />
          <OwnReadings key={`own-${faith}`} st={st} faith={faith} limits={limits} play={play} remind={remind} />
          <p className="text-xs leading-relaxed text-muted">Setiap bacaan memakai sumber yang tertulis di kartunya. {w.teacher && `Kalau ${w.teacher} mengajarkan jumlah atau bacaan yang berbeda, ikuti yang diajarkan. `}Menemukan salah tulis? Beri tahu kami lewat Kontak.</p>
        </div>
      )}
      {tab === "quran" && quran && <QuranBeranda first={quran.first} limits={quran.limits} hidden={quran.hidden} onRemind={() => remind("quran")} reminded={st.reminders.some((r) => r.set_key === "quran" && r.enabled)} />}
      {tab === "main" && (
        <>
          {!gameReady && <p className="rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">Permainan sudah bisa dicoba. Pencatatan Amalan Baik aktif setelah admin menjalankan SQL 100.</p>}
          {/* Mode dari pilihan di layar, bukan dari server: bacaan Islam tidak sempat tampil saat agama baru diganti. */}
          <AmalanPlay {...game} mode={faith === "islam" ? "islam" : "umum"} />
        </>
      )}
      {tab === "pengingat" && <Reminders off={off} quran={withQuran} key={`${faith}${st.prayOn}`} publicKey={publicKey} st={st} limits={limits} faith={faith} pick={remindFor} />}

      {active && (
        <Counter
          key={active.s.id}
          session={active.s}
          title={`${setTitle(active.s.set_key, st.own) ?? "Bacaan"}${active.s.slot ? ` · ${SLOT_NAME[active.s.slot]}` : ""}`}
          from={active.from}
          faith={faith}
          own={st.own}
          afterPrayer={withQuran && !!active.s.slot}
          onUpdate={counts.update}
          onRestart={(s) => {
            void counts.drop(s.id);
            return { ...s, id: crypto.randomUUID(), status: "open", steps: s.steps.map((x) => ({ ...x, c: 0 })) };
          }}
          onClose={() => {
            counts.flush();
            setActive(null);
          }}
        />
      )}
    </div>
  );
}

/** Izin memasukkan agama ke data member. Ditanya sekali, bisa diubah kapan saja. */
function ShareAsk({ faith, chosen, share }: { faith: Faith; chosen: boolean; share: boolean | null }) {
  const router = useRouter();
  const [now, setNow] = useState(share);
  const [edit, setEdit] = useState(false);
  const [pending, start] = useTransition();
  const save = (v: boolean) =>
    start(async () => {
      const r = await saveFaithShare(v, faith).catch(() => null);
      if (!r?.ok) return void toast(r?.error ?? "Koneksi terputus. Coba lagi.", "error");
      setNow(v);
      setEdit(false);
      toast(v ? "Terima kasih, izinmu disimpan." : "Baik, pilihanmu tidak masuk data member.");
      router.refresh();
    });
  if (now !== null && !edit)
    return (
      <p className="-mt-2 text-xs text-muted">
        {now ? "Kamu mengizinkan EClub menyimpan pilihan ini di data member." : "Pilihan ini tidak masuk data member EClub."}{" "}
        <button type="button" data-no-busy onClick={() => setEdit(true)} className="font-semibold text-brand underline">
          Ubah
        </button>
      </p>
    );
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-line" aria-label="Izin data agama">
      <p className="text-sm font-bold text-heading">Boleh EClub mencatat pilihan &ldquo;{FAITHS[faith]}&rdquo; di data membermu?</p>
      <p className="mt-1 text-sm text-muted">
        Dipakai tim EClub untuk mengirim ucapan dan info yang cocok untukmu. Tidak dijual dan tidak terlihat anggota lain. Kalau tidak, semua fitur tetap sama.
        {!chosen && " Kalau pilihannya belum tepat, ganti dulu di atas."}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" data-no-busy disabled={pending} onClick={() => save(true)} className="btn-primary flex-1 disabled:opacity-50">
          Boleh
        </button>
        <button type="button" data-no-busy disabled={pending} onClick={() => save(false)} className="btn-ghost flex-1">
          Tidak
        </button>
      </div>
    </section>
  );
}

function Unfinished({ s, title, onOpen, onDrop }: { s: Session; title: string; onOpen: () => void; onDrop: () => void }) {
  const [c, n] = [sum(s.steps, "c"), sum(s.steps, "n")];
  return (
    <div className="rounded-3xl border border-gold/60 bg-gold-soft/60 p-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 leading-snug font-bold text-heading">
            {title}
            {s.slot && ` · ${SLOT_NAME[s.slot]}`}
          </p>
          <p className="text-sm text-muted">
            {rib(c)} dari {rib(n)}. Sisa {rib(n - c)}.
          </p>
        </div>
        <button type="button" data-no-busy onClick={onOpen} className="btn-primary shrink-0">
          <Play className="h-4 w-4 fill-current" /> Lanjutkan
        </button>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-gold" style={{ width: `${(c / n) * 100}%` }} />
      </div>
      <button type="button" data-no-busy onClick={onDrop} className="mt-2 text-xs font-semibold text-muted underline">
        Hentikan
      </button>
    </div>
  );
}

/** Kartu satu langkah. Warnanya berubah: putih (belum), emas (sebagian), hijau (selesai). */
function StepCard({ s, onClick }: { s: Step; onClick: () => void }) {
  const done = s.c >= s.n;
  const r = readingOf(s.k);
  const part = s.c > 0 && !done;
  return (
    <button
      type="button"
      data-no-busy
      onClick={onClick}
      aria-label={`${r ? titleOf(r) : ""}, ${done ? "selesai" : `${s.c} dari ${s.n}`}`}
      className={`flex min-h-24 flex-col justify-between rounded-2xl p-3 text-left transition-colors ${done ? "bg-success text-white" : part ? "bg-gold-soft text-heading ring-1 ring-gold" : "bg-white text-heading ring-1 ring-line"}`}
    >
      <span className="line-clamp-2 text-sm leading-snug font-bold">{r ? titleOf(r) : ""}</span>
      <span className="mt-2 flex items-center justify-between text-xs">
        <span className={done ? "text-white/85" : "text-muted"}>{done ? "Selesai" : part ? `${s.c} dari ${rib(s.n)}` : `${rib(s.n)}x`}</span>
        {done && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    </button>
  );
}

function AfterPrayer({ amalan, st, list, allowed, play, reread, onRemind }: { amalan: AmalankuState; reread: (s: Session, from: number) => void; st: IkhtiarState; list: Session[]; allowed: (k: string) => boolean; play: (key: string, slot?: PrayerKey | "", count?: number, from?: number) => void; onRemind: () => void }) {
  const [ver, setVer] = useState("bakda");
  const [slot, setSlot] = useState<PrayerKey>("subuh");
  const times = st.place ? prayerTimes(st.day, st.place) : null;
  useEffect(() => {
    try {
      const v = localStorage.getItem(VERSION_KEY);
      if (v && VERSIONS.some((x) => x.key === v)) setVer(v);
    } catch {}
    // Kartu otomatis menunjuk waktu sholat yang sedang berjalan.
    const h = new Date().getHours();
    setSlot(st.place ? (currentPrayer(st.place)?.k ?? "subuh") : h < 11 ? "subuh" : h < 15 ? "dzuhur" : h < 18 ? "ashar" : h < 19 ? "maghrib" : "isya");
  }, [st.place]);
  const of = (sl: PrayerKey, k?: string) => list.filter((s) => s.slot === sl && s.day === st.day && (!k || s.set_key === k));
  const doneSlot = (sl: PrayerKey) => of(sl).some((s) => s.status === "done");
  const key = `c:${ver}`;
  const c = chainOf(ver)!;
  const mine = of(slot, key);
  const ses = mine.find((s) => s.status === "open") ?? mine.find((s) => s.status === "done");
  const steps = ses?.steps ?? stepsFor(key)!;
  const ok = allowed(key);
  const finished = ses?.status === "done";
  // Bacaan di Amalanku yang waktunya "Sesudah sholat".
  const doa = amalan.rows.filter((r) => r.waktu === "sholat" && !r.set_key.startsWith("a:")).slice(0, 4);
  return (
    <section className="rounded-3xl bg-gold-soft/50 p-4 ring-1 ring-gold/30 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-heading">Sesudah sholat {SLOT_NAME[slot]}</h2>
          <p className="text-sm text-muted">{c.sub}</p>
        </div>
        {!st.prayOn && (
          <button type="button" data-no-busy onClick={onRemind} className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-semibold text-brand ring-1 ring-line">
            <Bell className="h-4 w-4" /> Ingatkan
          </button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {SLOTS.map((k) => {
          const d = doneSlot(k);
          const part = !d && of(k).some((s) => s.status === "open" && sum(s.steps, "c") > 0);
          return (
            <button key={k} type="button" data-no-busy aria-pressed={slot === k} onClick={() => setSlot(k)} className={`rounded-xl px-0.5 py-2 text-center text-xs font-semibold ${d ? "bg-success text-white" : part ? "bg-gold-soft text-heading" : "bg-white text-heading"} ${slot === k ? "ring-2 ring-brand" : "ring-1 ring-line"}`}>
              {SLOT_NAME[k]}
              <span className={`block text-[11px] font-normal ${d ? "text-white/85" : "text-muted"}`}>{d ? "✓" : times ? clock(times[k]) : ""}</span>
            </button>
          );
        })}
      </div>
      <div className={`mt-3 grid gap-2 ${steps.length > 4 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}>
        {steps.map((s, i) => (
          <StepCard key={i} s={s} onClick={() => (finished && ok ? reread(ses, i) : play(key, slot, undefined, i))} />
        ))}
      </div>
      {!ok ? (
        <Link href="/fitur-plus" className="btn-gold mt-3 w-full">
          <Lock className="h-4 w-4" /> Hitung dzikir lengkap dengan Plus
        </Link>
      ) : finished ? (
        <p className="mt-3 rounded-2xl bg-white px-4 py-3 text-center text-sm font-semibold text-success">Dzikir {SLOT_NAME[slot]} hari ini sudah selesai 🤲<span className="block text-xs font-normal text-muted">Ketuk kartunya kalau mau membaca lagi.</span></p>
      ) : (
        <button type="button" data-no-busy onClick={() => play(key, slot)} className="btn-primary mt-3 w-full">
          <Play className="h-4 w-4 fill-current" /> {ses ? "Lanjutkan" : "Mulai"}
        </button>
      )}
      {doa.length > 0 && (
        <div className="mt-4 border-t border-gold/30 pt-3">
          <p className="text-sm font-bold text-heading">Lanjut doa hajatmu</p>
          <ul className="mt-1.5 space-y-1.5">
            {doa.map((r) => {
              const d = isRowDone(r) || list.some((s) => s.set_key === r.set_key && s.status === "done");
              return (
                <li key={r.id}>
                  <button type="button" data-no-busy onClick={() => play(r.set_key, "", r.target ?? undefined)} className={`flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-left text-sm font-semibold ${d ? "bg-success text-white" : "bg-white text-heading ring-1 ring-line"}`}>
                    <span className="line-clamp-1 flex-1">{titleFor(r.set_key, st.own)}</span>
                    {d ? <Check className="h-4 w-4 shrink-0" strokeWidth={3} /> : allowed(r.set_key) ? <Play className="h-4 w-4 shrink-0 fill-current text-brand" /> : <Lock className="h-4 w-4 shrink-0 text-gold" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="mt-4 border-t border-gold/30 pt-3">
        <p className="text-xs font-semibold text-muted">Pilih susunan</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {VERSIONS.map((v) => (
            <button
              key={v.key}
              type="button"
              data-no-busy
              aria-pressed={ver === v.key}
              onClick={() => {
                setVer(v.key);
                try {
                  localStorage.setItem(VERSION_KEY, v.key);
                } catch {}
              }}
              className={`flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold ${ver === v.key ? "bg-brand text-white" : "bg-white text-heading ring-1 ring-line"}`}
            >
              {!allowed(`c:${v.key}`) && <Lock className="h-3 w-3" />} {v.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Sumber: {c.src}</p>
      </div>
    </section>
  );
}

/** Rangkaian utama untuk agama selain Islam, kartu yang sama tanpa waktu sholat. */
function MainChain({ faith, list, play, reread }: { reread: (s: Session, from: number) => void; faith: Faith; list: Session[]; play: (key: string, slot?: PrayerKey | "", count?: number, from?: number) => void }) {
  const c = chainsOf(faith)[0];
  const key = `c:${c.key}`;
  const mine = list.filter((s) => s.set_key === key);
  const ses = mine.find((s) => s.status === "open") ?? mine.find((s) => s.status === "done");
  const steps = ses?.steps ?? stepsFor(key)!;
  const done = ses?.status === "done";
  return (
    <section className="rounded-3xl bg-gold-soft/50 p-4 ring-1 ring-gold/30 lg:p-5">
      <h2 className="text-lg font-bold text-heading">{c.title}</h2>
      <p className="text-sm text-muted">
        {c.sub}. {c.when}.
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {steps.map((s, i) => (
          <StepCard key={i} s={s} onClick={() => (done ? reread(ses, i) : play(key, "", undefined, i))} />
        ))}
      </div>
      <button type="button" data-no-busy onClick={() => play(key)} className="btn-primary mt-3 w-full">
        <Play className="h-4 w-4 fill-current" /> {done ? "Ulangi lagi" : ses ? "Lanjutkan" : "Mulai"}
      </button>
      <p className="mt-3 text-xs text-muted">Sumber: {c.src}</p>
    </section>
  );
}

function Library({ mine, faith, first, limits, allowed, list, play, remind }: { mine: string[]; faith: Faith; first?: string; limits: IkhtiarLimits; allowed: (k: string) => boolean; list: Session[]; play: (key: string, slot?: PrayerKey | "", count?: number) => void; remind: (key: string) => void }) {
  const cats = catsOf(faith);
  const start = first ? readingsOf(faith).find((r) => r.key === first) : undefined;
  const [cat, setCat] = useState<Cat>(start?.cat ?? cats[0].key);
  const [q, setQ] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(start?.key ?? null);
  const chains = chainsOf(faith).filter((c) => !c.sholat && !(faith !== "islam" && c === chainsOf(faith)[0]));
  const items = useMemo(() => {
    const w = q.toLowerCase().trim();
    if (!w) return readingsOf(faith).filter((r) => r.cat === cat);
    // "sholawat" dan "shalawat", "duha" dan "dhuha": ejaan apa pun tetap ketemu.
    const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/sh|sy/g, "s").replace(/dh|dz|dl/g, "d").replace(/kh/g, "k").replace(/th/g, "t").replace(/o/g, "a").replace(/(.)\1+/g, "$1");
    const p = plain(w);
    return readingsOf(faith).filter((r) => plain(`${r.name ?? ""} ${r.latin} ${r.arti ?? ""} ${r.when} ${r.cat} ${(r.opts ?? [r.n]).join(" ")}`).includes(p));
  }, [faith, cat, q]);
  useEffect(() => {
    if (start) document.getElementById(`b-${start.key}`)?.scrollIntoView({ block: "start" });
  }, [start]);
  const doneToday = (k: string) => list.some((s) => s.set_key === k && s.status === "done");
  return (
    <section>
      <h2 className="text-lg font-bold text-heading">Semua bacaan</h2>
      <p className="text-sm text-muted">Lengkap dengan arti, waktu membaca, jumlah, dan sumbernya.</p>
      {chains.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {chains.map((c) => {
            const k = `c:${c.key}`;
            const ok = allowed(k);
            const d = doneToday(k);
            return (
              <button key={k} type="button" data-no-busy onClick={() => play(k)} className={`flex items-center gap-3 rounded-2xl p-4 text-left ${d ? "bg-success text-white" : "bg-white ring-1 ring-line"}`}>
                <span className="min-w-0 flex-1">
                  <b className={`block ${d ? "" : "text-heading"}`}>{c.title}</b>
                  <span className={`block text-xs ${d ? "text-white/85" : "text-muted"}`}>
                    {d ? "Selesai hari ini" : `${c.steps.length} bacaan. ${c.sub}. ${c.when}.`}
                  </span>
                </span>
                {d ? <Check className="h-5 w-5 shrink-0" strokeWidth={3} /> : ok ? <Play className="h-5 w-5 shrink-0 fill-current text-brand" /> : <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#8A6414]"><Lock className="h-3.5 w-3.5" /> Plus</span>}
              </button>
            );
          })}
        </div>
      )}
      <label className="relative mt-3 block">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder={`Cari, misalnya: ${WORDS[faith].search}`} aria-label="Cari bacaan" className="input !pl-11" />
      </label>
      {!q && cats.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Kelompok bacaan">
          {cats.map((c) => (
            <button key={c.key} type="button" data-no-busy aria-pressed={cat === c.key} onClick={() => setCat(c.key)} className={`rounded-full px-3 py-2 text-xs font-semibold ${cat === c.key ? "bg-brand text-white" : "bg-white text-heading ring-1 ring-line"}`}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {items.map((r) => (
          <ReadingRow key={r.key} r={r} open={openKey === r.key} toggle={() => setOpenKey(openKey === r.key ? null : r.key)} ok={allowed(`r:${r.key}`)} done={doneToday(`r:${r.key}`)} play={(n) => play(`r:${r.key}`, "", n)} remind={() => remind(`r:${r.key}`)} faith={faith} mine={mine.includes(`r:${r.key}`)} />
        ))}
        {!items.length && <li className="p-5 text-sm text-muted">Belum ada yang cocok. Coba kata lain, atau tulis bacaanmu sendiri di bawah.</li>}
      </ul>
      {!limits.full && (
        <p className="mt-2 text-xs text-muted">
          Semua teks bebas dibaca. Penghitung untuk bacaan bertanda 🔒 terbuka di{" "}
          <Link href="/fitur-plus" className="font-semibold text-brand">
            Plus ›
          </Link>
        </p>
      )}
    </section>
  );
}

function ReadingRow({ faith, mine, r, open, toggle, ok, done, play, remind }: { faith: Faith; /** Sudah di Amalanku. */ mine: boolean; r: Reading; open: boolean; toggle: () => void; ok: boolean; done: boolean; play: (n: number) => void; remind: () => void }) {
  const [n, setN] = useState(r.n);
  const opts = r.opts ?? [r.n];
  const own = !opts.includes(n);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [added, setAdded] = useState(false);
  const [w, setW] = useState<Waktu>(r.cat === "pagi" ? "pagi" : faith === "islam" && r.cat !== "harian" ? "sholat" : "bebas");
  const put = () =>
    start(async () => {
      const res = await addAmalan([{ key: `r:${r.key}`, w, n }]).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }));
      if (!res.ok) return toast(res.error ?? "Belum tersimpan. Coba lagi.", "error");
      setAdded(true);
      toast("Masuk ke Amalanku 🤲");
      router.refresh();
    });
  return (
    <li id={`b-${r.key}`} className={`scroll-mt-20 ${done ? "bg-success/5" : ""}`}>
      <button type="button" data-no-busy aria-expanded={open} onClick={toggle} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <span className="min-w-0 flex-1">
          <b className="line-clamp-2 text-sm text-heading">{titleOf(r)}</b>
          <span className="mt-0.5 line-clamp-1 text-xs text-muted">{r.when}</span>
        </span>
        {done && <Check className="h-4 w-4 shrink-0 text-success" strokeWidth={3} />}
        <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-brand">
          {!ok && "🔒 "}
          {rib(r.n)}x
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-4 pb-5">
          <TeksBacaan r={r} />
          <p className="mt-4 text-xs font-semibold text-muted">Berapa kali?{r.bebas && " Sumbernya tidak menentukan jumlah, jadi pilih yang ringan untukmu."}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {opts.map((o) => (
              <button key={o} type="button" data-no-busy aria-pressed={n === o} onClick={() => setN(o)} className={`min-h-10 rounded-full px-4 text-sm font-semibold ${n === o ? "bg-brand text-white" : "bg-paper text-heading ring-1 ring-line"}`}>
                {rib(o)}x
              </button>
            ))}
            <input type="number" inputMode="numeric" min={1} max={MAX_COUNT} placeholder="Jumlah lain" aria-label="Jumlah lain" value={own && n ? n : ""} onChange={(e) => setN(Math.max(0, Math.min(MAX_COUNT, Math.round(Number(e.target.value)) || 0)))} className="input !w-32 !py-2" />
          </div>
          <div className="mt-4 flex gap-2">
            {ok ? (
              <button type="button" data-no-busy disabled={!n} onClick={() => play(n)} className="btn-primary flex-1 disabled:opacity-50">
                <Play className="h-4 w-4 fill-current" /> Mulai hitung
              </button>
            ) : (
              <Link href="/fitur-plus" className="btn-gold flex-1">
                <Lock className="h-4 w-4" /> Hitung dengan Plus
              </Link>
            )}
            <button type="button" data-no-busy onClick={remind} className="btn-ghost">
              <Bell className="h-4 w-4" /> Ingatkan
            </button>
          </div>
          {mine || added ? (
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-success">
              <Check className="h-4 w-4" strokeWidth={3} /> Sudah di Amalanku
            </p>
          ) : (
            <div className="mt-3 flex items-center gap-2">
              <select value={w} aria-label="Waktu di Amalanku" onChange={(e) => setW(e.target.value as Waktu)} className="input !w-auto min-w-0 !py-2 text-sm">
                {waktuKeys(faith).map((x) => (
                  <option key={x} value={x}>
                    {WAKTU_EMOJI[x]} {waktuOf(faith, x)}
                  </option>
                ))}
              </select>
              <button type="button" data-no-busy disabled={pending || !n} onClick={put} className="btn-ghost flex-1 !px-3 text-sm">
                <Plus className="h-4 w-4 shrink-0" /> Masuk Amalanku
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function OwnReadings({ st, faith, limits, play, remind }: { st: IkhtiarState; faith: Faith; limits: IkhtiarLimits; play: (key: string) => void; remind: (key: string) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const blank = { id: undefined as string | undefined, title: "", body: "", target: "33" };
  const [f, setF] = useState<typeof blank | null>(null);
  const full = limits.custom !== null && st.own.length >= limits.custom;
  const save = () =>
    start(async () => {
      if (!f) return;
      const r = await saveOwnItem({ faith, id: f.id, title: f.title, body: f.body, target: Number(f.target) }).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }));
      if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      setF(null);
      toast("Bacaan disimpan.");
      router.refresh();
    });
  return (
    <section>
      <h2 className="text-lg font-bold text-heading">Bacaanku sendiri</h2>
      <p className="text-sm text-muted">{WORDS[faith].own}, tentukan jumlahnya, lalu hitung di sini.</p>
      <ul className="mt-3 space-y-2">
        {st.own.map((i) => (
          <li key={i.id} className="flex items-center gap-1 rounded-2xl bg-white p-3 pl-4 ring-1 ring-line">
            <span className="min-w-0 flex-1">
              <b className="line-clamp-2 text-sm text-heading">{textOf(i.id, st.own).title}</b>
              <span className="text-xs text-muted">{rib(i.target)}x</span>
            </span>
            <button type="button" data-no-busy aria-label={`Ingatkan ${i.title}`} onClick={() => remind(`i:${i.id}`)} className="grid h-10 w-10 place-items-center text-muted">
              <Bell className="h-4 w-4" />
            </button>
            <button type="button" data-no-busy aria-label={`Ubah ${i.title}`} onClick={() => setF({ id: i.id, title: i.title, body: i.body ?? "", target: String(i.target) })} className="grid h-10 w-10 place-items-center text-muted">
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              data-no-busy
              aria-label={`Hapus ${i.title}`}
              onClick={async () => {
                if (!(await askConfirm(`Yakin hapus "${i.title}"?`))) return;
                start(async () => {
                  const r = await deleteOwnItem(i.id).catch(() => null);
                  toast(r?.ok ? "Bacaan dihapus." : (r?.error ?? "Koneksi terputus. Coba lagi."), r?.ok ? undefined : "error");
                  router.refresh();
                });
              }}
              className="grid h-10 w-10 place-items-center text-muted"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button type="button" data-no-busy aria-label={`Hitung ${i.title}`} onClick={() => play(`i:${i.id}`)} className="grid h-11 w-11 place-items-center rounded-full bg-brand text-white">
              <Play className="h-4 w-4 fill-current" />
            </button>
          </li>
        ))}
      </ul>
      {f ? (
        <div className="mt-3 space-y-3 rounded-2xl bg-white p-4 ring-1 ring-line">
          <label className="block">
            <span className="label">Nama bacaan</span>
            <input className="input" maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={`Contoh: ${WORDS[faith].ownEx}`} />
          </label>
          <label className="block">
            <span className="label">Teks lengkap (boleh kosong)</span>
            <textarea className="input min-h-24" maxLength={1500} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">Berapa kali?</span>
            <input className="input" type="number" inputMode="numeric" min={1} max={MAX_COUNT} value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} />
          </label>
          <div className="flex gap-2">
            <button type="button" data-no-busy disabled={pending} onClick={save} className="btn-primary flex-1 disabled:opacity-50">
              Simpan
            </button>
            <button type="button" data-no-busy onClick={() => setF(null)} className="btn-ghost">
              Batal
            </button>
          </div>
        </div>
      ) : full ? (
        <Link href="/fitur-plus" className="mt-3 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-gold/50">
          <Lock className="h-4 w-4 text-gold" /> <span className="flex-1">Paketmu memuat {limits.custom} bacaan sendiri.</span> <b className="text-brand">Plus: tanpa batas</b>
        </Link>
      ) : (
        <button type="button" data-no-busy onClick={() => setF(blank)} className="btn-ghost mt-3 w-full">
          <Plus className="h-4 w-4" /> Tulis bacaan sendiri
        </button>
      )}
    </section>
  );
}
