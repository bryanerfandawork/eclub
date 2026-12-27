"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ChevronDown, Hand, Lock, Mic, MicOff, Play, Sparkles } from "lucide-react";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { toast } from "@/components/toast";
import { saveAmalan } from "@/app/actions/amalan";
import type { AvatarConfig, Gender } from "@/lib/avatar";
import { hourJakarta, skyOf } from "@/lib/avatar";
import {
  CHEER_ISLAM,
  CHEER_LINES,
  CLOSING,
  CLOSING_UMUM,
  DOA,
  DZIKIR,
  GAMES,
  GAME_KEYS,
  INPUT_LABEL,
  KIND_LABEL,
  LEVELS,
  SOFT_LINES,
  afirmasiList,
  MAX_PLAY,
  PLAY_COUNTS,
  PLAY_TIP,
  countUtterances,
  personalAfirmasi,
  type AmalanItem,
  type AmalanMode,
  type AmalanReport,
  type GameKey,
  type InputMode,
} from "@/lib/amalan";
import { AmalanEngine, type FinishKind } from "./engine";
import { askConfirm } from "@/components/confirm";
import { useBackGuard } from "@/lib/use-back-guard";
import { Tasbih } from "./tasbih";
import { useSpeech } from "./use-speech";

type Props = {
  /** Jenis kelamin di Profil, bukan milik avatar. null = belum diisi. */
  gender: Gender | null;
  a: AvatarConfig;
  /** Mengikuti pilihan agama di Ikhtiar Langit. */
  mode: AmalanMode;
  first: string;
  full: boolean;
  limit: number | null;
  playedToday: number;
  tasks: string[];
  dreams: string[];
  report: AmalanReport | null;
  /** "on" = Pro AI aktif, "locked" = bukan Pro AI, "off" = AI dimatikan. */
  ai: "on" | "locked" | "off";
};

const pick = (l: string[]) => l[Math.floor(Math.random() * l.length)];

const INPUT_KEY = "eclub_amalan_input";

function speechOk() {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return !!(w.SpeechRecognition ?? w.webkitSpeechRecognition);
}

/** Gambar avatar (dengan baju & hiasan Taman) dari SVG TemanTumbuh, dipakai mesin canvas. */
function AvatarSprite({ a, onImage }: { a: AvatarConfig; onImage: (img: HTMLImageElement | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onImage);
  cb.current = onImage;
  useEffect(() => {
    const svg = box.current?.querySelector("svg");
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => cb.current(img);
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [a]);
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <TemanTumbuh a={a} mood="girang" size={240} still stage={a.stage} />
    </div>
  );
}

/** Contoh permainan: canvas kecil yang bermain sendiri (ucapan otomatis tiap 1,3 detik). */
function GamePreview({ a, game, level }: { a: AvatarConfig; game: GameKey; level: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<AmalanEngine | null>(null);
  const img = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!canvas.current) return;
    const e = new AmalanEngine(canvas.current, { game, level, stage: a.stage ?? 0, sky: skyOf(hourJakarta()), demo: true });
    e.setAvatar(img.current);
    engine.current = e;
    return () => e.destroy();
  }, [game, level, a.stage]);
  return (
    <div className="relative overflow-hidden rounded-2xl ring-1 ring-line">
      <AvatarSprite
        a={a}
        onImage={(i) => {
          img.current = i;
          engine.current?.setAvatar(i);
        }}
      />
      <canvas ref={canvas} className="block h-44 w-full" aria-label={`Contoh permainan ${GAMES[game].label}`} />
      <span className="absolute top-2 left-2 rounded-full bg-black/40 px-2.5 py-0.5 text-[11px] font-semibold text-white">Contoh · {GAMES[game].label}</span>
    </div>
  );
}

export function AmalanPlay(p: Props) {
  const mode = p.mode;
  const [game, setGame] = useState<GameKey>("lompat");
  const [level, setLevel] = useState(1);
  const [aiList, setAiList] = useState<string[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [sel, setSel] = useState<AmalanItem | null>(null);
  const [playing, setPlaying] = useState(false);
  /** Jumlah pilihan sendiri. null = memakai saran. */
  const [count, setCount] = useState<number | null>(null);
  const [played, setPlayed] = useState(p.playedToday);
  const [input, setInputState] = useState<InputMode>("suara");
  const [canVoice, setCanVoice] = useState(true);

  // Cara main diingat di HP ini. HP yang belum bisa mengenali suara langsung memakai ketukan.
  useEffect(() => {
    const ok = speechOk();
    setCanVoice(ok);
    const saved = localStorage.getItem(INPUT_KEY);
    setInputState(!ok ? "ketuk" : saved === "ketuk" ? "ketuk" : "suara");
  }, []);
  const setInput = useCallback((m: InputMode) => {
    setInputState(m);
    localStorage.setItem(INPUT_KEY, m);
  }, []);

  // Agama diganti di atas: pilihan bacaan ikut berganti.
  useEffect(() => {
    setSel(null);
    setOpenGroup(null);
    setCount(null);
  }, [p.mode]);

  const items = useMemo((): AmalanItem[] => {
    const ai = aiList.map((t, i) => ({ key: `af_ai_${i}`, kind: "afirmasi" as const, latin: t, target: 5, group: "🤖 Disusun AI untukmu" }));
    return [...(p.mode === "umum" ? [] : [...DZIKIR, ...DOA]), ...ai, ...personalAfirmasi(p.tasks, p.dreams), ...afirmasiList(p.gender)];
  }, [p.mode, aiList, p.tasks, p.dreams, p.gender]);

  /** Bacaan per kategori: hanya satu yang terbuka, supaya halaman tidak kepanjangan (Ridha, 26 Des 2026). */
  const groups = useMemo(() => {
    const m = new Map<string, AmalanItem[]>();
    for (const i of items) {
      const name = i.group ?? `${KIND_LABEL[i.kind].emoji} ${KIND_LABEL[i.kind].label}`;
      m.set(name, [...(m.get(name) ?? []), i]);
    }
    return [...m].map(([name, list]) => ({ name, items: list }));
  }, [items]);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const pickRef = useRef<HTMLElement>(null);

  const left = p.full || p.limit === null ? null : Math.max(0, p.limit - played);
  // Gratis dengan batas 0: semua pilihan terlihat, tapi terkunci (Ridha 20 Des).
  const freePlay = !p.full && p.limit !== 0;
  const canItem = (i: AmalanItem) => p.full || (freePlay && !!i.free);
  const canGame = (g: GameKey) => p.full || (freePlay && !!GAMES[g].free);
  const canLevel = (n: number) => p.full || (freePlay && n === 1);
  const tipOf = (i: AmalanItem) => (i.kind === "afirmasi" ? Math.round(i.target * [1, 1.5, 2][level - 1]) : i.target);
  const targetOf = (i: AmalanItem) => (sel?.key === i.key && count ? count : tipOf(i));
  const pickItem = (i: AmalanItem) => {
    if (sel?.key !== i.key) setCount(null);
    setSel(i);
    // Daftar dilipat lagi, lalu layar kembali ke pilihan & jumlahnya.
    setOpenGroup(null);
    requestAnimationFrame(() => {
      pickRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  };
  const ready = !!sel && canItem(sel) && canGame(game) && canLevel(level) && left !== 0;

  async function askAi() {
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/afirmasi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ gender: p.gender }) });
      const j = (await res.json()) as { list?: string[]; error?: string };
      if (!res.ok || !j.list?.length) toast(j.error ?? "Afirmasi AI belum berhasil.", "error");
      else {
        setAiList(j.list);
        setOpenGroup("🤖 Disusun AI untukmu");
        toast("Afirmasi pribadimu siap ✨");
      }
    } catch {
      toast("Koneksi terputus. Coba lagi.", "error");
    }
    setAiBusy(false);
  }

  if (playing && sel) {
    return <PlayScreen a={p.a} first={p.first} mode={mode} input={input} setInput={setInput} item={sel} target={targetOf(sel)} game={game} level={level} onExit={() => setPlaying(false)} onSaved={() => setPlayed((n) => n + 1)} canReplay={left === null || left > 1} />;
  }

  return (
    <div className="space-y-5 pb-36">
      {!p.full && !freePlay && (
        <Link href="/fitur-plus" className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand to-brand-deep px-4 py-3 text-sm text-white shadow-soft">
          <Lock className="h-5 w-5 shrink-0 text-gold" />
          <span className="flex-1">
            <b className="block text-base">Main khusus member Plus</b>
            Lihat dulu semua {mode === "umum" ? "afirmasi" : "dzikir, doa, afirmasi"} dan permainannya. Upgrade untuk mulai bermain bersama avatarmu.
          </span>
        </Link>
      )}

      {freePlay && left !== null && (
        <p className="rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">
          Sisa main hari ini: <b>{left}</b> dari {p.limit}. <Link href="/fitur-plus" className="font-semibold underline">Plus: main sepuasnya</Link>
        </p>
      )}

      <section ref={pickRef} className="scroll-mt-20">
        <h2 className="mb-2 text-sm font-bold text-ink">1. Pilih bacaan</h2>
        {sel && (
          <div className="mb-3 rounded-2xl bg-brand/5 p-4 ring-2 ring-brand" aria-label="Bacaan terpilih">
            <p className="text-xs font-semibold text-brand">Pilihanmu</p>
            {sel.ar && (
              <p dir="rtl" lang="ar" className="font-serif text-xl leading-relaxed text-ink">
                {sel.ar}
              </p>
            )}
            <p className="flex items-center gap-1.5 text-base font-bold text-ink">
              {!canItem(sel) && <Lock className="h-4 w-4 shrink-0 text-gold" />} {sel.latin}
            </p>
            {sel.arti && <p className="mt-0.5 text-xs text-muted">{sel.arti}</p>}
            <p className="mt-3 mb-2 text-sm font-bold text-ink">Berapa kali?</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {[...new Set([...PLAY_COUNTS[sel.kind], tipOf(sel)])].sort((a, b) => a - b).map((n) => (
                <button key={n} type="button" data-no-busy aria-pressed={targetOf(sel) === n} onClick={() => setCount(n === tipOf(sel) ? null : n)} className={`min-h-10 rounded-full px-4 text-sm font-semibold ${targetOf(sel) === n ? "bg-brand text-white" : "bg-white text-heading ring-1 ring-line"}`}>
                  {n}x{n === tipOf(sel) && " · saran"}
                </button>
              ))}
              <input type="number" inputMode="numeric" min={1} max={MAX_PLAY} placeholder="Jumlah lain" aria-label="Jumlah lain" value={count && !PLAY_COUNTS[sel.kind].includes(count) ? count : ""} onChange={(e) => setCount(Math.min(MAX_PLAY, Math.max(0, Math.round(Number(e.target.value)) || 0)) || null)} className="input !w-32 !py-2" />
            </div>
            <p className="mt-2 text-xs text-muted">{PLAY_TIP[sel.kind]}</p>
          </div>
        )}
        <div className="space-y-2">
          {groups.map((g) => {
            const open = openGroup === g.name;
            return (
              <div key={g.name} className="overflow-hidden rounded-2xl bg-white ring-1 ring-line">
                <button type="button" data-no-busy aria-expanded={open} onClick={() => setOpenGroup(open ? null : g.name)} className="flex min-h-12 w-full items-center gap-2 px-4 py-3 text-left">
                  <span className="min-w-0 flex-1 text-sm font-bold text-heading">{g.name}</span>
                  <span className="text-xs text-muted">{g.items.length}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <div className="border-t border-line">
                    {g.items[0].key.startsWith("af_mimpi") && <p className="px-4 pt-3 text-xs text-muted">Diambil dari mimpi yang kamu tulis. Hanya tampil di akunmu.</p>}
                    <ul className="divide-y divide-line">
                      {g.items.map((i) => {
                        const ok = canItem(i);
                        const on = sel?.key === i.key;
                        return (
                          <li key={i.key}>
                            <button type="button" data-no-busy aria-pressed={on} onClick={() => pickItem(i)} className={`w-full px-4 py-3 text-left ${on ? "bg-brand/5" : ""} ${ok ? "" : "opacity-75"}`}>
                              {i.ar && (
                                <span dir="rtl" lang="ar" className="block font-serif text-xl leading-relaxed text-ink">
                                  {i.ar}
                                </span>
                              )}
                              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                                {!ok && <Lock className="h-3.5 w-3.5 shrink-0 text-gold" />} {i.latin}
                              </span>
                              <span className="mt-0.5 block text-xs text-muted">
                                {i.arti ? `${i.arti} · ` : ""}
                                {targetOf(i)}x{!ok && " · Plus"}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {p.ai !== "off" && (
          <div className="mt-2">
            {p.ai === "on" ? (
              <button type="button" onClick={askAi} disabled={aiBusy} data-no-busy className="flex w-full items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-brand-deep px-4 py-3 text-left text-sm font-semibold text-white disabled:opacity-60">
                <Sparkles className="h-4 w-4 text-gold" /> {aiBusy ? "Menyusun afirmasi pribadimu…" : "Buat afirmasi pribadi dengan AI (1 kredit)"}
              </button>
            ) : (
              <Link href="/paket" className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-gold/50">
                <Sparkles className="h-4 w-4 text-gold" /> <span className="flex-1">Afirmasi pribadi dari mimpi & tugasmu, disusun AI.</span> <b className="text-brand">Pro AI</b>
              </Link>
            )}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold text-ink">2. Pilih permainan</h2>
        <GamePreview a={p.a} game={game} level={level} />
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {GAME_KEYS.map((g) => {
            const ok = canGame(g);
            return (
              <button key={g} type="button" aria-pressed={game === g} onClick={() => setGame(g)} className={`rounded-2xl p-3 text-center text-xs ${game === g ? "bg-brand text-white shadow-soft" : "bg-white text-ink ring-1 ring-line"}`}>
                <span className="block text-2xl">{GAMES[g].emoji}</span>
                <b className="mt-1 flex items-center justify-center gap-1">
                  {GAMES[g].label} {!ok && <Lock className="h-3 w-3" />}
                </b>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-muted">{GAMES[game].desc}</p>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs font-semibold text-muted">Level:</span>
          {LEVELS.map((l) => (
            <button key={l.n} type="button" aria-pressed={level === l.n} onClick={() => setLevel(l.n)} className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${level === l.n ? "bg-gold text-white" : "bg-white text-ink ring-1 ring-line"}`}>
              {l.label} {!canLevel(l.n) && <Lock className="h-3 w-3" />}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold text-ink">3. Cara main</h2>
        <div className="grid grid-cols-2 gap-2">
          {(["suara", "ketuk"] as InputMode[]).map((m) => {
            const off = m === "suara" && !canVoice;
            return (
              <button key={m} type="button" aria-pressed={input === m} disabled={off} onClick={() => setInput(m)} className={`rounded-2xl p-3 text-left ring-1 transition disabled:opacity-50 ${input === m ? "bg-brand/5 ring-2 ring-brand shadow-soft" : "bg-white ring-line hover:ring-brand/40"}`}>
                <span className="text-xl">{m === "ketuk" && mode === "umum" ? "👆" : INPUT_LABEL[m].emoji}</span>
                <b className="mt-0.5 block text-sm text-ink">{m === "ketuk" && mode === "umum" ? "Ketuk bulatan" : INPUT_LABEL[m].label}</b>
                <span className="text-xs text-muted">{off ? "HP/browser ini belum bisa mengenali suara." : m === "ketuk" && mode === "umum" ? "Ketuk bulatan setiap selesai mengucapkan. Cocok di tempat ramai." : INPUT_LABEL[m].desc}</span>
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-xs text-muted">
        🔒 Suaramu tidak direkam dan tidak dikirim ke server EClub. Pengenalan suara memakai fitur bawaan HP/browser.{mode === "islam" ? " Ucapan Arab tidak dinilai, cukup diucapkan." : ""}
      </p>

      <Report report={p.report} full={p.full} umum={mode === "umum"} />

      <div className="fixed inset-x-0 bottom-[calc(104px+env(safe-area-inset-bottom))] z-30 pr-20 pl-4 lg:bottom-6 lg:left-auto lg:right-8 lg:w-96">
        {!p.full && !freePlay ? (
          <Link href="/fitur-plus" className="flex items-center justify-center gap-2 rounded-full bg-gold py-3.5 text-base font-bold text-white shadow-lift">
            <Lock className="h-4 w-4" /> Buka dengan Plus untuk main
          </Link>
        ) : sel && !ready ? (
          <Link href="/fitur-plus" className="flex items-center justify-center gap-2 rounded-full bg-gold py-3.5 text-base font-bold text-white shadow-lift">
            <Lock className="h-4 w-4" /> {left === 0 ? "Jatah hari ini habis · Buka Plus" : "Pilihan ini khusus Plus"}
          </Link>
        ) : (
          <button type="button" disabled={!sel} onClick={() => setPlaying(true)} className="flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3.5 text-base font-bold text-white shadow-lift disabled:bg-brand/50">
            <Play className="h-5 w-5 shrink-0 fill-current" /> {sel ? `Mulai main · ${targetOf(sel)}x` : "Pilih bacaan dulu"}
          </button>
        )}
      </div>
    </div>
  );
}

function Report({ report, full, umum }: { report: AmalanReport | null; full: boolean; /** Selain Islam: tanpa istilah dzikir. */ umum: boolean }) {
  const title = umum ? "Laporan latihan 7 hari" : "Laporan Amalan 7 hari";
  if (!full)
    return (
      <Link href="/fitur-plus" className="block rounded-2xl bg-white p-4 ring-1 ring-gold/50">
        <p className="flex items-center gap-2 font-bold text-ink">
          <Lock className="h-4 w-4 text-gold" /> {title}
        </p>
        <p className="mt-1 text-sm text-muted">Lihat berapa kali kamu {umum ? "berdoa dan berafirmasi" : "berdzikir, berdoa, dan berafirmasi"} setiap hari. Khusus Plus.</p>
      </Link>
    );
  if (!report) return null;
  const max = Math.max(1, ...report.days.map((d) => d.n));
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-line">
      <p className="font-bold text-ink">{title}</p>
      <p className="mt-0.5 text-xs text-muted">
        {report.total} kali main · {report.said} ucapan{!umum && ` · 📿 ${report.byKind.dzikir}`} · {umum ? "🙏" : "🤲"} {report.byKind.doa} · 💪 {report.byKind.afirmasi}
      </p>
      <div className="mt-3 flex h-20 items-end gap-1.5">
        {report.days.map((d) => (
          <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
            <div className="w-full rounded-t-md bg-gold" style={{ height: `${Math.max(4, (d.n / max) * 64)}px`, opacity: d.n ? 1 : 0.25 }} />
            <span className="text-[10px] text-muted">{new Date(`${d.day}T00:00:00`).toLocaleDateString("id-ID", { weekday: "narrow" })}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function PlayScreen({ a, first, mode, input, setInput, item, target, game, level, onExit: exited, onSaved, canReplay }: { a: AvatarConfig; first: string; mode: AmalanMode; input: InputMode; setInput: (m: InputMode) => void; item: AmalanItem; target: number; game: GameKey; level: number; onExit: () => void; onSaved: () => void; canReplay: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const engine = useRef<AmalanEngine | null>(null);
  const tapWord = mode === "umum" ? "bulatan" : "tasbih";
  const hintOf = (m: InputMode) => (m === "suara" ? "Ucapkan dengan suara. Avatar bergerak begitu katamu terdengar." : `Ucapkan pelan atau dalam hati, lalu ketuk ${tapWord} setiap selesai satu kali.`);
  const [count, setCount] = useState(0);
  const [line, setLine] = useState(hintOf(input));
  const [done, setDone] = useState(false);
  // Kartu penutup muncul setelah animasi akhir terlihat (piala / bintang / senja).
  const [showCard, setShowCard] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [, start] = useTransition();
  const startAt = useRef(Date.now());
  const lastHit = useRef(Date.now());
  const countRef = useRef(0);
  // Kembali atau Keluar di tengah permainan: tanya dulu, lalu balik ke daftar bacaan (Ridha, 26 Des 2026).
  const sure = () => done || !countRef.current || askConfirm("Akhiri permainan ini? Hitungannya belum selesai, jadi belum tersimpan.", "Ya, akhiri", "info");
  const onExit = useBackGuard(exited, sure);

  const add = useCallback(
    (n: number) => {
      if (n <= 0 || countRef.current >= target) return;
      const k = Math.min(n, target - countRef.current);
      countRef.current += k;
      lastHit.current = Date.now();
      setCount(countRef.current);
      engine.current?.hit(k);
      if (countRef.current >= target) setDone(true);
      else if (countRef.current % 5 === 0) setLine(pick(mode === "islam" ? CHEER_ISLAM : CHEER_LINES));
      if (navigator.vibrate) navigator.vibrate(35);
    },
    [target, mode],
  );

  // Hitungan per sesi pengenal suara: hasil sementara langsung menggerakkan avatar, lalu hanya selisihnya yang ditambah.
  const counted = useRef(new Map<number, number>());
  const speech = useSpeech((segments, session, isFinal) => {
    const n = segments.reduce((t, seg, i) => t + countUtterances(seg, item, isFinal || i < segments.length - 1), 0);
    const before = counted.current.get(session) ?? 0;
    if (n > before) {
      counted.current.set(session, n);
      add(n - before);
    } else if (isFinal && n === 0 && before === 0) setLine(`Coba ucapkan: "${item.latin}" 😊`);
  });

  // Mesin canvas. Teks "+1" beda per jenis supaya terasa berbeda.
  useEffect(() => {
    if (!canvas.current) return;
    const floatText = item.kind === "doa" ? "⭐" : item.kind === "afirmasi" ? "✨" : "+1";
    const e = new AmalanEngine(canvas.current, { game, level, stage: a.stage ?? 0, sky: skyOf(hourJakarta()), floatText });
    e.setAvatar(imgRef.current);
    engine.current = e;
    return () => e.destroy();
  }, [game, level, a.stage, item.kind]);

  // Avatar "mendengar" (gelombang suara) selama HP menangkap suara, sebelum kata selesai dikenali.
  useEffect(() => {
    engine.current?.listen(input === "suara" && speech.voice);
  }, [speech.voice, input]);

  // Mikrofon menyala otomatis di mode suara bila didukung; mode ketuk mematikan mikrofon.
  useEffect(() => {
    if (input === "suara" && speech.supported && !done) speech.start();
    else speech.stop();
    setLine(hintOf(input));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.supported, input]);
  const stopMic = speech.stop;
  useEffect(() => () => stopMic(), [stopMic]);

  // Hening terlalu lama: narasi lembut, tidak pernah "gagal".
  useEffect(() => {
    if (done) return;
    const id = setInterval(() => {
      if (Date.now() - lastHit.current > 7000) {
        setLine(pick(SOFT_LINES));
        lastHit.current = Date.now();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [done]);

  // Selesai: layar tenang + ayat, simpan Amalan Baik.
  useEffect(() => {
    if (!done) return;
    speech.stop();
    const fk: FinishKind = mode === "umum" ? "umum" : item.kind;
    const cardT = setTimeout(() => setShowCard(true), 2200);
    engine.current?.finish(fk);
    const wow = mode === "islam" ? "Masya Allah" : "Hebat";
    setLine(item.kind === "doa" ? `${wow}${first ? `, ${first}` : ""}! Doamu selesai, ini pialamu 🏆` : `${wow}${first ? `, ${first}` : ""}! ${target}x selesai.`);
    start(async () => {
      const r = await saveAmalan({ kind: item.kind, item: item.key, label: item.latin, target, said: countRef.current, game, level, seconds: Math.round((Date.now() - startAt.current) / 1000) });
      if (!r.ok) setResult(r.error ?? "Belum tersimpan.");
      else {
        onSaved();
        setResult(r.saved ? `Amalan Baik tercatat${r.points ? ` · +${r.points} poin untuk ${a.name}` : ""} 🌿` : "Selesai! (contoh, tidak disimpan)");
      }
    });
    return () => clearTimeout(cardT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const close = mode === "umum" ? CLOSING_UMUM : CLOSING[item.kind];
  const pct = Math.round((count / target) * 100);
  const tapMode = input === "ketuk";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-brand-deep text-white">
      <AvatarSprite
        a={a}
        onImage={(i) => {
          imgRef.current = i;
          engine.current?.setAvatar(i);
        }}
      />
      <div className="flex items-center gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
        <button type="button" data-no-busy onClick={async () => (await sure()) && onExit()} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">
          ✕ Keluar
        </button>
        <div className="flex-1">
          <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <b className="min-w-[64px] text-right text-lg tabular-nums">
          {count}/{target}
        </b>
      </div>

      <div className="relative min-h-[180px] flex-1">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none" />
        <div className="pointer-events-none absolute inset-x-3 top-3 rounded-2xl bg-black/25 px-4 py-3 text-center backdrop-blur-sm">
          {item.ar && (
            <p dir="rtl" lang="ar" className={`font-serif leading-relaxed ${tapMode ? "text-xl" : "text-2xl sm:text-3xl"}`}>
              {item.ar}
            </p>
          )}
          <p className="text-base font-bold sm:text-lg">{item.latin}</p>
          {item.arti && <p className="text-xs text-white/80">{item.arti}</p>}
        </div>
        {done && !showCard && (
          <p className="pointer-events-none absolute inset-x-4 bottom-6 text-center text-lg font-bold text-white drop-shadow" aria-live="polite">
            {line}
          </p>
        )}
        {done && showCard && (
          <div className="absolute inset-x-4 bottom-4 rounded-3xl bg-white/95 p-5 text-center text-ink shadow-lift">
            {item.kind === "doa" && mode === "islam" && <p className="text-3xl">🏆</p>}
            {close.ar && (
              <p dir="rtl" lang="ar" className="font-serif text-2xl leading-relaxed">
                {close.ar}
              </p>
            )}
            <p className="mt-1 text-sm">&ldquo;{close.arti}&rdquo;</p>
            <p className="text-xs text-muted">{close.src}</p>
            <p className="mt-3 text-sm font-semibold text-brand">{result ?? "Menyimpan…"}</p>
            <div className="mt-3 flex justify-center gap-2">
              <button type="button" onClick={onExit} className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-white">
                {canReplay ? "Main lagi" : "Selesai"}
              </button>
              <Link href="/dashboard" className="rounded-full bg-paper px-5 py-2 text-sm font-semibold ring-1 ring-line">
                Ke Taman
              </Link>
            </div>
          </div>
        )}
      </div>

      {!done && (
        <div className="space-y-2 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          <p className="min-h-[20px] text-center text-sm text-white/90" aria-live="polite">
            {(!tapMode && speech.error) || line}
          </p>
          {tapMode ? (
            <>
              <Tasbih count={count} target={target} onTap={() => add(1)} label={item.latin} showCount={false} plain={mode === "umum"} />
              {speech.supported && (
                <button type="button" onClick={() => setInput("suara")} className="mx-auto flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold">
                  <Mic className="h-3.5 w-3.5" /> Ganti ke suara
                </button>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                {speech.supported && (
                  <button type="button" onClick={() => (speech.listening ? speech.stop() : speech.start())} aria-label={speech.listening ? "Matikan mikrofon" : "Nyalakan mikrofon"} className={`grid h-14 w-14 shrink-0 place-items-center rounded-full transition ${speech.listening ? "bg-gold text-white" : "bg-white/15"} ${speech.voice ? "scale-110 ring-4 ring-gold/60" : ""}`}>
                    {speech.listening ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
                  </button>
                )}
                <button type="button" onClick={() => setInput("ketuk")} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-white py-3.5 text-base font-bold text-brand shadow-lift">
                  <Hand className="h-5 w-5" /> Pakai ketuk {tapWord}
                </button>
              </div>
              <p className="text-center text-[11px] text-white/60">{speech.supported ? (speech.listening ? (speech.voice ? "Mendengar…" : "Mikrofon menyala. Ucapkan dengan jelas, boleh terus tanpa jeda.") : "Mikrofon mati. Ketuk ikon mikrofon untuk menyalakan.") : "HP/browser ini belum bisa mengenali suara. Pakai ketuk."}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
