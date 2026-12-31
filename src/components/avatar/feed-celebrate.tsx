"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import { TemanTumbuh } from "./teman-tumbuh";
import { Ornaments } from "./ornaments";
import { FOODS, SNACKS, fedOf, type AvatarConfig, type Feed, type FoodKey, type Meals, type Mood, type SnackKey } from "@/lib/avatar";
import { feedTumbu } from "@/app/actions/game";
import { toast } from "@/components/toast";
import { feedPraise } from "@/lib/praise";
import { BackLayer } from "@/lib/back-layer";

/**
 * Pop-up terima kasih dari Teman Tumbuh setiap kali satu "makanan" (laporan harian) baru terisi
 * (Ridha, 14 Des 2026) atau satu camilan dari aktivitas lain (27 Des 2026). X = tetap di halaman; "Lihat taman" = ke Taman, avatar diperlihatkan
 * sebelum → sesudah makan (lihat REVEAL_KEY di avatar-play.tsx).
 * Sejak SQL 166 laporan baru hanya menyiapkan makanan: pop-up menawarkan "Suapi" dulu, baru ucapan terima kasih (Ridha, 31 Des 2026).
 * Feed terakhir yang sudah dilihat disimpan per hari di localStorage, jadi kunjungan pertama hari ini tidak memicu pop-up.
 */
const SEEN = "eclub_feed_seen";
export const REVEAL_KEY = "eclub_feed_reveal";

/** Ekspresi naik bertahap sesuai jumlah makan (sama dengan moodOf untuk 1-4). */
export const MOOD_BY_FED: Mood[] = ["lapar", "ceria", "senang", "senang", "girang"];

/** here = dipasang di Taman sendiri: tombolnya cukup menutup. */
export function FeedCelebrate({ feed, snacks = [], meals, a, first, date, hat = false, here = false }: { feed: Feed; snacks?: SnackKey[]; meals?: Meals; a: AvatarConfig; first: string; date: string; hat?: boolean; here?: boolean }) {
  const router = useRouter();
  const [show, setShow] = useState<{ food: FoodKey | SnackKey; before: number; after: number; text: string } | null>(null);
  // Sudah disuapi lewat pop-up ini. Tanpa SQL 166 makanan masih termakan sendiri.
  const [fedNow, setFedNow] = useState(false);
  const [busy, start] = useTransition();
  const key = FOODS.map((f) => (feed[f.key] ? 1 : 0)).join("") + "|" + SNACKS.filter((s) => snacks.includes(s.key)).map((s) => s.key).join(",");

  useEffect(() => {
    let prev: { date: string; key: string } | null = null;
    try {
      prev = JSON.parse(localStorage.getItem(SEEN) || "null");
    } catch {}
    try {
      localStorage.setItem(SEEN, JSON.stringify({ date, key }));
    } catch {}
    if (!prev || prev.date !== date || prev.key === key) return;
    const [foods0, snacks0] = prev.key.split("|");
    // Format lama (sebelum ada camilan): camilan hari ini dianggap sudah dilihat.
    if (snacks0 === undefined && snacks.length) return;
    const was = foods0.split("").map(Number);
    const ate = (snacks0 ?? "").split(",").filter(Boolean);
    const fresh = [...FOODS.filter((f, i) => feed[f.key] && !was[i]), ...SNACKS.filter((s) => snacks.includes(s.key) && !ate.includes(s.key))].filter((f) => !meals || meals.waiting.some((w) => w.day === date && w.kind === f.key));
    if (!fresh.length) return;
    const before = meals ? Math.min(4, meals.today.length) : Math.min(4, was.filter(Boolean).length + ate.length);
    const after = meals ? Math.min(4, meals.today.length + meals.waiting.filter((w) => w.day === date).length) : fedOf(feed, snacks);
    setFedNow(!meals);
    setShow({ food: fresh[0].key, before, after, text: feedPraise(fresh[0].key, FOODS.filter((f) => feed[f.key]).length, a.name, first) });
    // Pop-up ini sudah memuji: tutup toast pujian kecil supaya tidak dobel.
    window.dispatchEvent(new Event("eclub:cheer-clear"));
    // key sudah mewakili isi feed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, date]);

  if (!show) return null;
  const item = [...FOODS, ...SNACKS].find((f) => f.key === show.food)!;
  const now = fedNow ? show.after : show.before;
  const eat = () =>
    start(async () => {
      const r = await feedTumbu().catch(() => ({ ok: false, eaten: 0, points: 0, error: "Koneksi terputus. Coba lagi." }));
      if (!r.ok) return toast(r.error ?? "Belum bisa menyuapi.", "error");
      setFedNow(true);
      if (r.points) toast(`Nyam! +${r.points} poin 🎉`);
    });
  const go = () => {
    if (!here) try {
      sessionStorage.setItem(REVEAL_KEY, JSON.stringify({ before: show.before, after: show.after, at: Date.now() }));
    } catch {}
    setShow(null);
    if (here) return;
    router.push("/dashboard#taman-avatar");
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={`Pesan dari ${a.name}`} className="fixed inset-0 z-[85] flex items-end justify-center bg-black/50 p-3 sm:items-center" onClick={() => setShow(null)}>
      <BackLayer onBack={() => setShow(null)} />
      <div className="reveal-in relative w-full max-w-sm overflow-hidden rounded-3xl bg-gradient-to-b from-[#FFF4DD] to-white p-5 text-center shadow-lift" onClick={(e) => e.stopPropagation()}>
        {fedNow && <Ornaments level={show.after} burst seed={show.after} behind />}
        <button type="button" onClick={() => setShow(null)} aria-label="Tutup, tetap di halaman ini" className="absolute top-3 right-3 z-30 grid h-8 w-8 place-items-center rounded-full bg-white/80 text-muted hover:text-heading">
          <X className="h-4 w-4" />
        </button>
        <div className="relative z-10 mx-auto w-fit">
          <TemanTumbuh a={a} mood={fedNow ? MOOD_BY_FED[Math.min(4, show.after)] : "lapar"} size={130} hat={hat} />
        </div>
        <div className="relative z-10 mt-2 rounded-2xl bg-white px-4 py-3 text-sm font-medium text-ink shadow-soft">{fedNow ? show.text : `${item.emoji} ${item.label} sudah siap! Suapi ${a.name}, yuk?`}</div>
        <div className="relative z-10 mt-3 flex flex-wrap justify-center gap-1.5">
          {FOODS.map((f) => (
            <span key={f.key} className={`grid h-9 w-9 place-items-center rounded-full text-lg ${feed[f.key] ? "bg-gold shadow-soft" : "bg-paper opacity-50 grayscale"} ${f.key === show.food ? "ring-2 ring-brand" : ""}`} title={f.label}>
              {f.emoji}
            </span>
          ))}
          {SNACKS.filter((s) => snacks.includes(s.key)).map((s) => (
            <span key={s.key} className={`grid h-9 w-9 place-items-center rounded-full bg-gold-soft text-lg shadow-soft ${s.key === show.food ? "ring-2 ring-brand" : ""}`} title={s.label}>
              {s.emoji}
            </span>
          ))}
        </div>
        <p className="relative z-10 mt-1 text-xs font-semibold text-muted">Makan hari ini {now}/4</p>
        {!fedNow && (
          <button type="button" data-no-busy disabled={busy} onClick={eat} className="btn-primary relative z-10 mt-4 w-full py-3 disabled:opacity-60">
            {busy ? "Nyam..." : `Suapi ${a.name}`}
          </button>
        )}
        <button type="button" onClick={fedNow ? go : () => setShow(null)} className={fedNow ? "btn-primary relative z-10 mt-4 w-full py-3" : "relative z-10 mt-1 w-full py-2.5 text-sm font-semibold text-muted"}>
          {!fedNow ? "Nanti saja di Taman" : here ? "Sama-sama!" : <>Lihat taman <ArrowRight className="h-4 w-4" /></>}
        </button>
      </div>
    </div>
  );
}
