"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { todayJakarta } from "@/lib/format";
import { getAmalanItems, getAmalanLimit, getSources } from "@/lib/amalanku-server";
import { getFaith } from "@/lib/ikhtiar-server";
import { partsOf, type NewAmalan } from "@/lib/amalanku";
import { isWaktu, type Waktu } from "@/lib/deeds";
import { hajatOf } from "@/lib/hajat";
import { MAX_COUNT, inFaith, ownIn, setTitle, type OwnItem } from "@/lib/ikhtiar";
import { logChallenge } from "./challenge";

export type AmalanResult = { ok: boolean; error?: string; /** Kunci yang sekarang ada di Amalanku. */ added?: string[]; /** Yang tidak muat di paket Gratis. */ over?: number };
const OUT: AmalanResult = { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const belum = (m: string): AmalanResult => ({ ok: false, error: /does not exist|schema cache/i.test(m) ? "Aktif setelah admin menjalankan SQL 149." : "Belum tersimpan. Coba lagi sebentar." });
const refresh = () => {
  for (const p of ["/amalan", "/today", "/dashboard"]) revalidatePath(p);
};

export async function addAmalan(list: NewAmalan[]): Promise<AmalanResult> {
  const want = (Array.isArray(list) ? list : []).slice(0, 20);
  if (isDemoMode) return { ok: true, added: want.map((x) => x.key), over: 0 };
  const { user } = await getMe();
  if (!user) return OUT;
  const db = await createClient();
  const [items, limit, faith, own] = await Promise.all([getAmalanItems(), getAmalanLimit(), getFaith(), db.from("ikhtiar_items").select("*").eq("user_id", user.id).limit(200)]);
  if (!items) return belum("does not exist");
  const mine = ownIn(faith, (own.data ?? []) as OwnItem[]);
  const have = new Set(items.map((i) => i.set_key));
  const ok = [...new Map(want.map((x) => [String(x.key), x])).values()].filter((x) => /^[acri]:/.test(x.key) && isWaktu(x.w) && inFaith(faith, x.key) && setTitle(x.key, mine));
  const fresh = ok.filter((x) => !have.has(x.key));
  const room = limit === null ? 100 - items.length : limit - items.length;
  const take = fresh.slice(0, Math.max(0, room));
  if (fresh.length && !take.length) return { ok: false, over: fresh.length, error: limit === null ? "Sudah 100 amalan. Lepas yang tidak dijalankan dulu, ya." : `Paketmu memantau ${limit} amalan. Di Plus tanpa batas.` };
  if (take.length) {
    // Dilepas lalu ditambahkan lagi oleh HP lain pada saat yang sama: satu baris saja, tanpa pesan kesalahan.
    const { error } = await db.from("ikhtiar_amalan").insert(
      take.map((x) => ({
        user_id: user.id,
        set_key: x.key,
        waktu: x.w,
        target: x.key.startsWith("r:") && Number(x.n) >= 1 ? Math.min(MAX_COUNT, Math.round(Number(x.n))) : null,
        hajat: hajatOf(x.hajat)?.key ?? null,
        dream_id: x.dream && UUID.test(x.dream) ? x.dream : null,
      })),
    );
    if (error && error.code !== "23505") return belum(error.message);
  }
  refresh();
  return { ok: true, added: [...ok.filter((x) => have.has(x.key)), ...take].map((x) => x.key), over: fresh.length - take.length };
}

export async function setAmalanWaktu(id: string, w: Waktu): Promise<AmalanResult> {
  if (isDemoMode) return { ok: true };
  if (!UUID.test(id) || !isWaktu(w)) return { ok: false, error: "Pilihan tidak dikenal." };
  const { error } = await (await createClient()).from("ikhtiar_amalan").update({ waktu: w }).eq("id", id);
  if (error) return belum(error.message);
  refresh();
  return { ok: true };
}

/** Dilepas dari daftar. Catatan hari-hari sebelumnya tetap ada. */
export async function removeAmalan(id: string): Promise<AmalanResult> {
  if (isDemoMode) return { ok: true };
  if (!UUID.test(id)) return { ok: false, error: "Amalan tidak dikenal." };
  const { error } = await (await createClient()).from("ikhtiar_amalan").update({ active: false }).eq("id", id);
  if (error) return belum(error.message);
  refresh();
  return { ok: true };
}

/** Centang hari ini. Bila Tantangan atau Kebiasaan yang sama berjalan, keduanya ikut tercatat. */
export async function tickAmalan(id: string, slots: string[]): Promise<AmalanResult> {
  if (isDemoMode) return { ok: true };
  const { user } = await getMe();
  if (!user) return OUT;
  const item = (await getAmalanItems())?.find((i) => i.id === id);
  if (!item) return { ok: false, error: "Amalan ini sudah dilepas." };
  const parts = partsOf(item.set_key);
  const keep = parts ? parts.map((p) => p.k).filter((k) => slots.includes(k)) : slots.length ? ["x"] : [];
  const day = todayJakarta();
  const db = await createClient();
  const { dari } = (await getSources())(item.set_key);
  if (dari?.t === "tantangan") {
    const on = keep.length > 0;
    // Angka yang sudah diisi lebih dari target (misalnya sedekah) tidak dihapus dari sini.
    if (dari.kind === "number" && !on && dari.value > dari.target) return { ok: false, error: "Angkanya diisi di Tantangan. Ubah dari sana, ya." };
    const r = await logChallenge(dari.kind === "slots" ? { id: dari.id, date: day, slots: keep } : dari.kind === "number" ? { id: dari.id, date: day, value: on ? Math.max(dari.value, dari.target) : 0 } : { id: dari.id, date: day, done: on });
    if (!r.ok) return { ok: false, error: r.error };
  } else if (dari?.t === "kebiasaan") {
    const { error } = keep.length ? await db.from("habit_logs").upsert({ habit_id: dari.id, log_date: day }, { onConflict: "habit_id,log_date", ignoreDuplicates: true }) : await db.from("habit_logs").delete().eq("habit_id", dari.id).eq("log_date", day);
    if (error) return belum(error.message);
  }
  const { error } = keep.length
    ? await db.from("ikhtiar_amalan_logs").upsert({ amalan_id: id, user_id: user.id, day, slots: keep }, { onConflict: "amalan_id,day" })
    : await db.from("ikhtiar_amalan_logs").delete().eq("amalan_id", id).eq("day", day);
  if (error) return belum(error.message);
  revalidatePath("/today");
  revalidatePath("/dashboard");
  return { ok: true };
}
