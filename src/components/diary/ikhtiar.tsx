"use client";

import { HajatCard } from "@/components/ikhtiar/hajat-card";
import type { HajatCtx } from "@/lib/amalanku-server";
import type { DiaryEntry } from "@/lib/diary";
import { butuhTolong, hajatOf, hajatOfDiary } from "@/lib/hajat";

/**
 * Saran doa dan amalan dari satu catatan Diary (Ridha, 27 Des 2026).
 * Dihitung di HP dari suasana hati dan kata-katanya. Isi catatan tidak dikirim, tidak dicatat, dan tidak dibaca AI.
 * Yang disimpan hanya amalan yang dipilih, tanpa keterangan dari Diary.
 */
export function DiaryIkhtiar({ e, ctx }: { e: Pick<DiaryEntry, "id" | "mood" | "title" | "body">; ctx: HajatCtx }) {
  const text = `${e.title ?? ""}\n${e.body ?? ""}`;
  const tolong = butuhTolong(text);
  const keys = hajatOfDiary(tolong ? "sedih" : e.mood, text, ctx.faith);
  const hati = keys.length > 0 && hajatOf(keys[0])!.hati;
  return (
    <>
      {tolong && (
        <section className="rounded-2xl border border-brand/40 bg-white p-5" role="note">
          <b className="block text-heading">Kamu tidak harus menanggung ini sendirian.</b>
          <p className="mt-1 text-sm text-ink">Yang kamu tulis terdengar sangat berat. Hubungi satu orang yang kamu percaya sekarang, atau bicara dengan konselor. Layanan 119 ekstensi 8 buka 24 jam.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="tel:119,8" className="btn-primary">
              Telepon 119 ext 8
            </a>
            <a href="https://www.healing119.id" target="_blank" rel="noopener noreferrer" className="btn-ghost">
              Buka healing119.id
            </a>
          </div>
          <p className="mt-2 text-xs text-muted">Kalau keadaannya darurat, telepon 112 atau datang ke IGD terdekat.</p>
        </section>
      )}
      {keys.length > 0 && <HajatCard key={`${e.id}${e.mood ?? ""}`} ctx={ctx} id={`diary-${e.id}`} keys={keys} rahasia title={hati ? (keys[0] === "syukur" ? "Supaya syukurnya terjaga" : "Doa dan amalan untuk hatimu") : "Doa dan amalan untuk hajat ini"} sub="Sarannya dihitung di HP ini. Catatanmu tidak dikirim untuk ini." />}
    </>
  );
}
