"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Lock, Mic, MicOff, Sparkles } from "lucide-react";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { toast } from "@/components/toast";
import { saveAmalan } from "@/app/actions/amalan";
import type { AvatarConfig } from "@/lib/avatar";
import { hourJakarta, skyOf } from "@/lib/avatar";
import {
  CHEER_LINES,
  CLOSING,
  DOA,
  DZIKIR,
  GAMES,
  GAME_KEYS,
  KIND_LABEL,
  LEVELS,
  SOFT_LINES,
  afirmasiList,
  countUtterances,
  personalAfirmasi,
  type AmalanItem,
  type AmalanKind,
  type AmalanReport,
  type GameKey,
} from "@/lib/amalan";
import { AmalanEngine } from "./engine";
import { useSpeech } from "./use-speech";

type Props = {
  a: AvatarConfig;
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

export function AmalanPlay(p: Props) {
  const [kind, setKind] = useState<AmalanKind>(p.full || p.limit === 0 ? "dzikir" : "afirmasi");
  const [game, setGame] = useState<GameKey>("lompat");
  const [level, setLevel] = useState(1);
  const [aiList, setAiList] = useState<string[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [item, setItem] = useState<AmalanItem | null>(null);
  const [played, setPlayed] = useState(p.playedToday);

  const items = useMemo((): AmalanItem[] => {
    if (kind === "dzikir") return DZIKIR;
    if (kind === "doa") return DOA;
    const ai = aiList.map((t, i) => ({ key: `af_ai_${i}`, kind: "afirmasi" as const, latin: t, target: 5 }));
    return [...ai, ...personalAfirmasi(p.tasks, p.dreams), ...afirmasiList(p.a.gender)];
  }, [kind, aiList, p.tasks, p.dreams, p.a.gender]);

  const left = p.full || p.limit === null ? null : Math.max(0, p.limit - played);
  // Gratis dengan batas 0: semua pilihan terlihat, tapi terkunci (Ridha 20 Des).
  const freePlay = !p.full && p.limit !== 0;
  const canItem = (i: AmalanItem) => p.full || (freePlay && !!i.free);
  const canGame = (g: GameKey) => p.full || (freePlay && !!GAMES[g].free);

  async function askAi() {
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/afirmasi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ gender: p.a.gender }) });
      const j = (await res.json()) as { list?: string[]; error?: string };
      if (!res.ok || !j.list?.length) toast(j.error ?? "Afirmasi AI belum berhasil.", "error");
      else {
        setAiList(j.list);
        setKind("afirmasi");
        toast("Afirmasi pribadimu siap ✨");
      }
    } catch {
      toast("Koneksi terputus. Coba lagi.", "error");
    }
    setAiBusy(false);
  }

  if (item) {
    const target = item.kind === "afirmasi" ? Math.round(item.target * [1, 1.5, 2][level - 1]) : item.target;
    return <PlayScreen a={p.a} first={p.first} item={item} target={target} game={game} level={level} onExit={() => setItem(null)} onSaved={() => setPlayed((n) => n + 1)} canReplay={left === null || left > 1} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(Object.keys(KIND_LABEL) as AmalanKind[]).map((k) => {
          const locked = !p.full && (!freePlay || k !== "afirmasi");
          return (
            <button key={k} type="button" onClick={() => setKind(k)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${kind === k ? "bg-brand text-white shadow-soft" : "bg-white text-ink ring-1 ring-line"}`}>
              <span>{KIND_LABEL[k].emoji}</span> {KIND_LABEL[k].label} {locked && <Lock className="h-3.5 w-3.5" />}
            </button>
          );
        })}
      </div>

      {!p.full && !freePlay && (
        <Link href="/fitur-plus" className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand to-brand-deep px-4 py-3 text-sm text-white shadow-soft">
          <Lock className="h-5 w-5 shrink-0 text-gold" />
          <span className="flex-1">
            <b className="block text-base">Main khusus member Plus</b>
            Lihat dulu semua dzikir, doa, afirmasi, dan permainannya. Upgrade untuk mulai bermain bersama avatarmu.
          </span>
        </Link>
      )}

      {freePlay && left !== null && (
        <p className="rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">
          Sisa main hari ini: <b>{left}</b> dari {p.limit}. <Link href="/fitur-plus" className="font-semibold underline">Plus: main sepuasnya</Link>
        </p>
      )}

      <section>
        <h2 className="mb-2 text-sm font-bold text-ink">1. Pilih bacaan</h2>
        {kind === "afirmasi" && p.ai !== "off" && (
          <div className="mb-2">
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
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((i) => {
            const ok = canItem(i);
            return (
              <button
                key={i.key}
                type="button"
                disabled={freePlay && left === 0}
                onClick={() => (ok ? setItem(i) : (window.location.href = "/fitur-plus"))}
                className={`rounded-2xl bg-white p-3.5 text-left ring-1 ring-line transition hover:ring-brand/40 disabled:opacity-50 ${ok ? "" : "opacity-70"}`}
              >
                {i.ar && (
                  <p dir="rtl" lang="ar" className="font-serif text-xl leading-relaxed text-ink">
                    {i.ar}
                  </p>
                )}
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {!ok && <Lock className="h-3.5 w-3.5 text-gold" />} {i.latin}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {i.arti ? `${i.arti} · ` : ""}
                  {i.kind === "afirmasi" ? `${Math.round(i.target * [1, 1.5, 2][level - 1])}x` : `${i.target}x`}
                  {!ok && " · Plus"}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold text-ink">2. Pilih permainan</h2>
        <div className="grid grid-cols-3 gap-2">
          {GAME_KEYS.map((g) => {
            const ok = canGame(g);
            return (
              <button key={g} type="button" onClick={() => (ok ? setGame(g) : (window.location.href = "/fitur-plus"))} className={`rounded-2xl p-3 text-center text-xs ${game === g ? "bg-brand text-white shadow-soft" : "bg-white text-ink ring-1 ring-line"}`}>
                <span className="block text-2xl">{GAMES[g].emoji}</span>
                <b className="mt-1 flex items-center justify-center gap-1">
                  {GAMES[g].label} {!ok && <Lock className="h-3 w-3" />}
                </b>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-muted">{GAMES[game].desc} Lebih banyak permainan segera hadir.</p>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs font-semibold text-muted">Level:</span>
          {LEVELS.map((l) => {
            const ok = p.full || (freePlay && l.n === 1);
            return (
              <button key={l.n} type="button" onClick={() => (ok ? setLevel(l.n) : (window.location.href = "/fitur-plus"))} className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${level === l.n ? "bg-gold text-white" : "bg-white text-ink ring-1 ring-line"}`}>
                {l.label} {!ok && <Lock className="h-3 w-3" />}
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-xs text-muted">🔒 Suaramu tidak direkam dan tidak dikirim ke server EClub. Pengenalan suara memakai fitur bawaan HP/browser. Ucapan Arab tidak dinilai, cukup diucapkan.</p>

      <Report report={p.report} full={p.full} />
    </div>
  );
}

function Report({ report, full }: { report: AmalanReport | null; full: boolean }) {
  if (!full)
    return (
      <Link href="/fitur-plus" className="block rounded-2xl bg-white p-4 ring-1 ring-gold/50">
        <p className="flex items-center gap-2 font-bold text-ink">
          <Lock className="h-4 w-4 text-gold" /> Laporan Amalan 7 hari
        </p>
        <p className="mt-1 text-sm text-muted">Lihat berapa kali kamu berdzikir, berdoa, dan berafirmasi setiap hari. Khusus Plus.</p>
      </Link>
    );
  if (!report) return null;
  const max = Math.max(1, ...report.days.map((d) => d.n));
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-line">
      <p className="font-bold text-ink">Laporan Amalan 7 hari</p>
      <p className="mt-0.5 text-xs text-muted">
        {report.total} kali main · {report.said} ucapan · 📿 {report.byKind.dzikir} · 🤲 {report.byKind.doa} · 💪 {report.byKind.afirmasi}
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

function PlayScreen({ a, first, item, target, game, level, onExit, onSaved, canReplay }: { a: AvatarConfig; first: string; item: AmalanItem; target: number; game: GameKey; level: number; onExit: () => void; onSaved: () => void; canReplay: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const svgBox = useRef<HTMLDivElement>(null);
  const engine = useRef<AmalanEngine | null>(null);
  const [count, setCount] = useState(0);
  const [line, setLine] = useState("Ucapkan dengan suara, atau tahan tombol saat mengucapkan.");
  const [done, setDone] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [, start] = useTransition();
  const startAt = useRef(Date.now());
  const lastHit = useRef(Date.now());
  const countRef = useRef(0);
  const holdAt = useRef(0);
  const [holding, setHolding] = useState(false);

  const add = useCallback(
    (n: number) => {
      if (n <= 0 || countRef.current >= target) return;
      const k = Math.min(n, target - countRef.current);
      countRef.current += k;
      lastHit.current = Date.now();
      setCount(countRef.current);
      engine.current?.hit(k);
      if (countRef.current >= target) setDone(true);
      else if (countRef.current % 5 === 0) setLine(pick(CHEER_LINES));
      if (navigator.vibrate) navigator.vibrate(15);
    },
    [target],
  );

  const speech = useSpeech((text) => {
    const n = countUtterances(text, item);
    if (n > 0) add(n);
    else setLine(`Coba ucapkan: "${item.latin}" 😊`);
  });

  // Mesin canvas.
  useEffect(() => {
    if (!canvas.current) return;
    const e = new AmalanEngine(canvas.current, { game, level, stage: a.stage ?? 0, sky: skyOf(hourJakarta()) });
    engine.current = e;
    // Avatar dengan baju & hiasan Taman Tumbuh: SVG yang sama dijadikan gambar sekali.
    const svg = svgBox.current?.querySelector("svg");
    let url = "";
    if (svg) {
      const xml = new XMLSerializer().serializeToString(svg);
      url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
      const img = new Image();
      img.onload = () => e.setAvatar(img);
      img.src = url;
    }
    return () => {
      e.destroy();
      if (url) URL.revokeObjectURL(url);
    };
  }, [game, level, a.stage]);

  // Mikrofon menyala otomatis bila didukung.
  useEffect(() => {
    if (speech.supported) speech.start();
    return () => speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.supported]);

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
    engine.current?.finish();
    setLine(`Masya Allah${first ? `, ${first}` : ""}! ${target}x selesai.`);
    start(async () => {
      const r = await saveAmalan({ kind: item.kind, item: item.key, label: item.latin, target, said: countRef.current, game, level, seconds: Math.round((Date.now() - startAt.current) / 1000) });
      if (!r.ok) setResult(r.error ?? "Belum tersimpan.");
      else {
        onSaved();
        setResult(r.saved ? `Amalan Baik tercatat${r.points ? ` · +${r.points} poin untuk ${a.name}` : ""} 🌿` : "Selesai! (contoh, tidak disimpan)");
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const close = CLOSING[item.kind];
  const pct = Math.round((count / target) * 100);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-brand-deep text-white">
      <div ref={svgBox} aria-hidden className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <TemanTumbuh a={a} mood="girang" size={240} still stage={a.stage} />
      </div>
      <div className="flex items-center gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
        <button type="button" onClick={onExit} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">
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

      <div className="relative flex-1">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none" />
        <div className="pointer-events-none absolute inset-x-3 top-3 rounded-2xl bg-black/25 px-4 py-3 text-center backdrop-blur-sm">
          {item.ar && (
            <p dir="rtl" lang="ar" className="font-serif text-2xl leading-relaxed sm:text-3xl">
              {item.ar}
            </p>
          )}
          <p className="text-base font-bold sm:text-lg">{item.latin}</p>
          {item.arti && <p className="text-xs text-white/80">{item.arti}</p>}
        </div>
        {done && (
          <div className="absolute inset-x-4 bottom-4 rounded-3xl bg-white/95 p-5 text-center text-ink shadow-lift">
            <p dir="rtl" lang="ar" className="font-serif text-2xl leading-relaxed">
              {close.ar}
            </p>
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
            {speech.error ?? line}
          </p>
          <div className="flex items-center gap-3">
            {speech.supported && (
              <button type="button" onClick={() => (speech.listening ? speech.stop() : speech.start())} aria-label={speech.listening ? "Matikan mikrofon" : "Nyalakan mikrofon"} className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${speech.listening ? "bg-gold text-white" : "bg-white/15"} ${speech.voice ? "ring-4 ring-gold/50" : ""}`}>
                {speech.listening ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
              </button>
            )}
            <button
              type="button"
              data-no-busy
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                holdAt.current = Date.now();
                setHolding(true);
              }}
              onPointerUp={() => {
                setHolding(false);
                if (holdAt.current && Date.now() - holdAt.current >= 300) add(1);
                else setLine("Tahan tombol selama mengucapkan, lalu lepas.");
                holdAt.current = 0;
              }}
              onPointerCancel={() => {
                setHolding(false);
                holdAt.current = 0;
              }}
              onContextMenu={(e) => e.preventDefault()}
              className={`flex-1 rounded-full py-3.5 text-center text-base font-bold shadow-lift transition select-none ${holding ? "scale-95 bg-gold text-white" : "bg-white text-brand"}`}
            >
              {holding ? "Ucapkan… lalu lepas" : "Tahan sambil mengucapkan"}
            </button>
          </div>
          <p className="text-center text-[11px] text-white/60">{speech.supported ? (speech.listening ? "Mikrofon menyala. Ucapkan dengan jelas." : "Mikrofon mati. Pakai tombol tahan, atau nyalakan mikrofon.") : "HP/browser ini belum bisa mengenali suara. Pakai tombol tahan."}</p>
        </div>
      )}
    </div>
  );
}
