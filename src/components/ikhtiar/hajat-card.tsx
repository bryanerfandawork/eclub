"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { addAmalan } from "@/app/actions/amalanku";
import { toast } from "@/components/toast";
import { emojiOf, jumlahOf, titleFor } from "@/lib/amalanku";
import { WAKTU_EMOJI, waktuKeys, waktuOf, type Waktu } from "@/lib/deeds";
import { hajatOf, saranFor, type HajatKey } from "@/lib/hajat";
import type { HajatCtx } from "@/lib/amalanku-server";
import { AmalanDetail, Catatan } from "./amalan-detail";
import { FaithPick } from "./faith-pick";

type Props = {
  ctx: HajatCtx;
  /** Yang paling cocok lebih dulu. Lebih dari satu = bisa dipilih. */
  keys: HajatKey[];
  title?: string;
  sub?: string;
  dream?: { id: string };
  /** Dari Diary: disimpan tanpa keterangan hajat, supaya isi curhat tidak bisa ditebak dari daftar amalan. */
  rahasia?: boolean;
  /** Kunci untuk mengingat "Tidak dulu" di HP ini. */
  id: string;
  /** Tampil ringkas, dibuka dengan ditekan. */
  tutup?: boolean;
  /** Tidak bisa ditutup (di dalam halaman Amalanku). */
  tetap?: boolean;
};

const SKIP = "eclub_hajat_skip";
const skipped = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SKIP) ?? "[]") as string[];
  } catch {
    return [];
  }
};

const skip = (id: string) => {
  try {
    localStorage.setItem(SKIP, JSON.stringify([...skipped().filter((x) => x !== id), id].slice(-60)));
  } catch {}
};

/** Saran doa dan amalan untuk satu hajat atau isi hati. Belum memilih agama = pilih dulu, supaya sarannya tidak salah. */
export function HajatCard(p: Props) {
  return p.ctx.chosen ? <Saran key={p.ctx.faith} {...p} /> : <PilihDulu {...p} />;
}

function PilihDulu({ keys, title, sub, id }: Props) {
  const [gone, setGone] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setGone(skipped().includes(id)), [id]);
  if (gone) return null;
  const h = hajatOf(keys[0])!;
  return (
    <section className="card scroll-mt-20 p-5 lg:p-6" aria-label="Saran ikhtiar langit">
      <div className="flex items-start gap-3">
        <button type="button" data-no-busy onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 items-start gap-3 text-left">
          <span className="text-2xl leading-none">{h.emoji}</span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">{title ?? h.label}</b>
            <span className="block text-sm text-muted">{sub ?? "Usaha jalan, doa juga jalan."}</span>
          </span>
          <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} />
        </button>
        <button type="button" data-no-busy onClick={() => (skip(id), setGone(true))} aria-label="Tutup saran ini" className="-mt-2 -mr-2 grid h-10 w-10 shrink-0 place-items-center text-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      {open && <FaithPick className="mt-4" />}
    </section>
  );
}

/** Member yang memilih: lakukan atau tidak. */
function Saran({ ctx, keys, title, sub, dream, rahasia, id, tutup, tetap }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [k, setK] = useState<HajatKey>(keys[0]);
  const [mine, setMine] = useState(ctx.mine);
  // Yang belum dimiliki tampil lebih dulu. Urutannya tetap sesudah menyimpan, supaya layar tidak melompat.
  const [awal] = useState(ctx.mine);
  const [gone, setGone] = useState(false);
  const [open, setOpen] = useState(!tutup);
  const [all, setAll] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const h = hajatOf(k)!;
  const s = saranFor(ctx.faith, k);
  const first = (key: HajatKey, m: string[]) => {
    const l = saranFor(ctx.faith, key).butir.filter((b) => !m.includes(b.key)).slice(0, 3);
    return l.slice(0, ctx.left === null ? 3 : Math.max(0, ctx.left)).map((b) => b.key);
  };
  const [pick, setPick] = useState<string[]>(() => first(keys[0], ctx.mine));
  const [waktu, setWaktu] = useState<Record<string, Waktu>>({});
  const [saved, setSaved] = useState(0);
  const joined = keys.join();
  useEffect(() => {
    if (!tetap) setGone(skipped().includes(id));
  }, [id, tetap]);
  // Tulisan atau daftarnya berubah: mulai dari saran yang baru.
  useEffect(() => {
    const m = ctx.mine;
    setMine(m);
    setK((x) => (joined.split(",").includes(x) ? x : (joined.split(",")[0] as HajatKey)));
  }, [joined, ctx.mine]);
  if (gone) return null;

  const change = (key: HajatKey) => {
    setK(key);
    setPick(first(key, mine));
    setDetail(null);
    setAll(false);
    setSaved(0);
  };
  const later = () => {
    skip(id);
    setGone(true);
    toast("Baik. Semua saran tetap ada di Ikhtiar Langit.");
  };
  const urut = [...s.butir.filter((b) => !awal.includes(b.key)), ...s.butir.filter((b) => awal.includes(b.key))];
  const list = all ? urut : urut.slice(0, 4);
  const over = ctx.left !== null && pick.length > ctx.left;
  const save = () =>
    start(async () => {
      const r = await addAmalan(s.butir.filter((b) => pick.includes(b.key)).map((b) => ({ key: b.key, w: waktu[b.key] ?? b.w, ...(rahasia ? {} : { hajat: k, dream: dream?.id }) }))).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof addAmalan>>);
      if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      setMine((m) => [...new Set([...m, ...(r.added ?? [])])]);
      setSaved(r.added?.length ?? 0);
      setPick([]);
      toast("Masuk ke Amalanku 🤲");
      router.refresh();
    });

  return (
    <section className="card scroll-mt-20 p-5 lg:p-6" aria-label="Saran ikhtiar langit">
      <div className="flex items-start gap-3">
        <button type="button" data-no-busy onClick={() => tutup && setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 items-start gap-3 text-left">
          <span className="text-2xl leading-none">{h.emoji}</span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">{title ?? h.label}</b>
            <span className="block text-sm text-muted">{sub ?? "Usaha jalan, doa juga jalan. Pilih yang mau kamu jalankan."}</span>
          </span>
          {tutup && <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} />}
        </button>
        {!tetap && !tutup && (
          <button type="button" data-no-busy onClick={later} aria-label="Tutup saran ini" className="-mt-2 -mr-2 grid h-10 w-10 shrink-0 place-items-center text-muted">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {open && (
        <>
          {keys.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {keys.map((x) => (
                <button key={x} type="button" data-no-busy aria-pressed={x === k} onClick={() => change(x)} className={`rounded-full px-3 py-2 text-xs font-semibold ${x === k ? "bg-brand text-white" : "bg-paper text-heading ring-1 ring-line"}`}>
                  {hajatOf(x)!.emoji} {hajatOf(x)!.label}
                </button>
              ))}
            </div>
          )}
          {s.ayat && (
            <blockquote className="mt-3 border-l-2 border-gold pl-3 text-sm text-heading">
              “{s.ayat.arti}”<span className="block text-xs text-muted">{s.ayat.src}</span>
            </blockquote>
          )}
          {s.note && <Catatan>{s.note}</Catatan>}
          <ul className="mt-3 divide-y divide-line">
            {list.map((b) => {
              const has = mine.includes(b.key);
              const on = pick.includes(b.key);
              const w = waktu[b.key] ?? b.w;
              const show = detail === b.key;
              return (
                <li key={b.key}>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      data-no-busy
                      role="checkbox"
                      aria-checked={has || on}
                      disabled={has}
                      aria-label={`Pilih ${titleFor(b.key, ctx.own)}`}
                      onClick={() => setPick(on ? pick.filter((x) => x !== b.key) : [...pick, b.key])}
                      className="grid h-12 w-9 shrink-0 place-items-center"
                    >
                      <span className={`grid h-6 w-6 place-items-center rounded-lg border-2 ${has ? "border-success bg-success text-white" : on ? "border-brand bg-brand text-white" : "border-line bg-white"}`}>{(has || on) && <Check className="h-4 w-4" strokeWidth={3} />}</span>
                    </button>
                    <button type="button" data-no-busy aria-expanded={show} onClick={() => setDetail(show ? null : b.key)} className="flex min-w-0 flex-1 items-center gap-2 py-3 text-left">
                      <span className="min-w-0 flex-1">
                        <b className="line-clamp-2 text-sm text-heading">
                          {emojiOf(b.key)} {titleFor(b.key, ctx.own)}
                        </b>
                        <span className="block text-xs text-muted">{has ? "Sudah di Amalanku" : `${waktuOf(ctx.faith, w)} · ${jumlahOf(b.key)}`}</span>
                      </span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition ${show ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                  {show && (
                    <div className="pb-4 pl-1">
                      <AmalanDetail k={b.key} own={ctx.own} />
                      {!has && (
                        <label className="mt-3 flex items-center gap-2 text-sm text-heading">
                          <b>Waktuku:</b>
                          <select value={w} onChange={(e) => setWaktu({ ...waktu, [b.key]: e.target.value as Waktu })} className="input !w-auto !py-2 text-sm">
                            {waktuKeys(ctx.faith).map((x) => (
                              <option key={x} value={x}>
                                {WAKTU_EMOJI[x]} {waktuOf(ctx.faith, x)}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {s.butir.length > 4 && !all && (
            <button type="button" data-no-busy onClick={() => setAll(true)} className="mt-1 py-2 text-sm font-semibold text-brand">
              Lihat {s.butir.length - 4} amalan lainnya
            </button>
          )}
          <p className="mt-2 rounded-xl bg-paper px-3 py-2.5 text-sm text-heading">
            👣 Usaha nyatanya:{" "}
            <Link href={h.bumi.href} className="font-semibold text-brand">
              {h.bumi.t} ›
            </Link>
          </p>
          {over && (
            <p className="mt-3 text-sm text-heading">
              {ctx.left ? `Paketmu masih memuat ${ctx.left} amalan lagi.` : "Amalanku di paketmu sudah penuh."}{" "}
              <Link href="/fitur-plus" className="font-bold text-brand">
                Plus: tanpa batas ›
              </Link>
            </p>
          )}
          {saved > 0 && !pick.length ? (
            <Link href="/amalan?tab=amalanku" className="btn-primary mt-3 w-full">
              <Check className="h-4 w-4" /> Tersimpan. Buka Amalanku
            </Link>
          ) : (
            <div className="mt-3 flex gap-2">
              <button type="button" data-no-busy disabled={pending || !pick.length} onClick={save} className="btn-primary flex-1 disabled:opacity-50">
                {pending ? "Menyimpan…" : pick.length ? `Lakukan yang dipilih (${pick.length})` : "Pilih dulu amalannya"}
              </button>
              {!tetap && (
                <button type="button" data-no-busy onClick={later} className="btn-ghost shrink-0">
                  Tidak dulu
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
