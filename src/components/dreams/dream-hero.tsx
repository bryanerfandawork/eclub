"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Info } from "@/components/info";
import { toast } from "@/components/toast";
import type { DreamDay } from "@/lib/dream-daily-server";
import { DreamPicture } from "./dream-picture";
import { DreamToday } from "./dream-today";
import { PicturePicker } from "./picture-picker";

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* Mode penyamaran: gambarnya tetap tampil, hanya tanpa gerakan naiknya. */
  }
};

/**
 * Mimpi utama, paling atas di Hari ini (Ridha, 1 Jan 2027: mimpi harus punya rasa dan dampak, bukan sekadar tulisan di bawah Taman).
 * Setelah langkah atau tabungan hari ini, gambarnya naik dari keadaan terakhir yang dilihat ke yang sekarang, dengan kalimat
 * "Hari ini Anda lebih dekat ke …". Kata-katanya selalu kabar baik: tidak pernah menagih dan tidak pernah turun.
 */
export function DreamHero({ d }: { d: DreamDay }) {
  const box = useRef<HTMLElement>(null);
  const id = d.dream.id;
  const [glow, setGlow] = useState(d.glow);
  const [shine, setShine] = useState(false);
  const pct = d.dream.target ? Math.min(100, Math.floor((d.dream.saved / d.dream.target) * 100)) : null;

  useEffect(() => {
    const key = `eclub_mimpi_${id}`;
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const [last, said] = (read(key) ?? "").split("|");
    const was = last ? Number(last) : d.glow;
    const word = d.closer ? `${day} ${d.closer}` : (said ?? "");
    write(key, `${d.glow}|${word}`);
    const news = !!d.closer && word !== said;
    if (!news && was >= d.glow) return void setGlow(d.glow);
    setGlow(Math.min(was, d.glow));
    const timers = [window.setTimeout(() => setGlow(d.glow), 350)];
    if (news) {
      setShine(true);
      timers.push(window.setTimeout(() => setShine(false), 3200));
      const r = box.current?.getBoundingClientRect();
      // Mencentang dari daftar di bawah: kabar baiknya menyusul ke tempat orangnya berada.
      if (r && (r.bottom < 80 || r.top > window.innerHeight)) timers.push(window.setTimeout(() => toast(`Hari ini Anda lebih dekat ke "${d.dream.title}" ✨`, "cheer"), 900));
    }
    return () => timers.forEach(clearTimeout);
  }, [id, d.glow, d.closer, d.dream.title]);

  return (
    <section ref={box} id="mimpi" aria-label="Mimpi utama" className="card scroll-mt-24 overflow-hidden p-0">
      <div className={`relative h-48 overflow-hidden sm:h-60 ${shine ? "dream-shine" : ""}`}>
        <Link href={`/goals/${id}`} aria-label={`Buka mimpi ${d.dream.title}`} className="block h-full">
          <DreamPicture d={{ id, title: d.dream.title, category: d.dream.category, scene: d.dream.scene }} photo={d.photo} glow={glow} className="sc-live block h-full w-full" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/75 via-black/35 to-transparent" />
          <span className="absolute inset-x-0 bottom-0 block p-4 text-white">
            <b className="line-clamp-2 block text-xl leading-tight font-extrabold break-words drop-shadow">{d.dream.title}</b>
            {d.dream.why && !d.closer && <span className="mt-1 line-clamp-2 block text-[13px] leading-snug text-white/90">“{d.dream.why}”</span>}
            {d.closer && <span className="mt-1 block text-[13px] leading-snug font-semibold text-gold">Hari ini Anda lebih dekat: {d.closer} 🎉</span>}
          </span>
        </Link>
        <div className="absolute top-3 right-3 flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm"><Info light title="Mimpi utama" className="ml-0!">Mimpi yang paling ingin Anda wujudkan sekarang. Setiap langkah kecil atau uang yang disisihkan membuat gambarnya makin jelas dan hidup. Hari yang terlewat tidak mengurangi apa pun.</Info></span>
          <PicturePicker d={{ id, title: d.dream.title, category: d.dream.category, scene: d.dream.scene }} photo={d.photo} className="grid h-9 w-9 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm"><Camera className="h-[18px] w-[18px]" /></PicturePicker>
        </div>
      </div>
      <div className="px-4 pt-3 pb-3">
        <div className="flex items-center gap-3 text-xs">
          {pct !== null && (
            <span className="block h-2 flex-1 overflow-hidden rounded-full bg-paper"><span className="block h-full rounded-full bg-gold transition-[width] duration-1000" style={{ width: `${Math.max(pct, 3)}%` }} /></span>
          )}
          <span className="font-bold text-brand">{pct !== null ? `${pct}%` : ""}</span>
          <span className={`text-muted ${pct === null ? "flex-1" : ""}`}>{d.days > 0 ? `${d.days} hari bergerak` : "Mulai dari hari ini"}</span>
          <Link href={`/goals/${id}#harian`} className="font-semibold text-brand">Atur ›</Link>
        </div>
        <DreamToday d={d} />
      </div>
    </section>
  );
}
