"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { hourWib, todayJakarta } from "@/lib/format";
import { claimAmalanPoints, getAmalanState } from "@/lib/amalan-server";
import { addDzikirToChallenge } from "./challenge";
import { getIkhtiar, ikhtiarNever, ikhtiarUse } from "@/lib/ikhtiar-server";
import { getNotifOff } from "@/lib/notif-server";
import { inFaith, ownIn, rib, setTitle, sum } from "@/lib/ikhtiar";
import { clock, currentPrayer } from "@/lib/prayer";
import { DOA, DZIKIR, GAMES, afirmasiList, type AmalanKind, type GameKey } from "@/lib/amalan";

export type AmalanResult = { ok: boolean; points?: number; saved?: boolean; error?: string; left?: number | null };

const PERSONAL = /^af_(tugas|mimpi|ai)_[0-9]$/;

/**
 * Simpan satu permainan Doa & Afirmasi yang selesai (SQL 100). Hak paket dicek lagi di server:
 * Gratis: batas 0 = tidak bisa main (khusus Plus ke atas). Bila >0: Afirmasi dasar + Lompat level 1, maks N kali/hari.
 * Poin: 5 untuk 3 permainan pertama tiap hari (game_claims amalan_1..3).
 */
export async function saveAmalan(input: { kind: AmalanKind; item: string; label: string; target: number; said: number; game: GameKey; level: number; seconds: number }): Promise<AmalanResult> {
  if (isDemoMode) return { ok: true, saved: false };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const st = await getAmalanState();
  const kind = input.kind;
  if (!["dzikir", "doa", "afirmasi"].includes(kind) || !(input.game in GAMES)) return { ok: false, error: "Permainan tidak dikenal." };
  const known = [...DZIKIR, ...DOA, ...afirmasiList("L"), ...afirmasiList("P")].find((i) => i.key === input.item && i.kind === kind);
  if (!known && !(kind === "afirmasi" && PERSONAL.test(input.item))) return { ok: false, error: "Bacaan tidak dikenal." };
  if (!st.full) {
    if (st.limit === 0) return { ok: false, error: "Main Doa & Afirmasi khusus member Plus ke atas.", left: 0 };
    if (!known?.free || !GAMES[input.game].free || input.level !== 1) return { ok: false, error: "Pilihan ini khusus member Plus." };
    if (st.limit !== null && st.playedToday >= st.limit) return { ok: false, error: `Hari ini sudah ${st.limit} kali main. Besok bisa main lagi, atau buka Plus untuk main sepuasnya.`, left: 0 };
  }
  if (!st.ready) return { ok: true, saved: false };
  const target = Math.max(1, Math.min(1000, Math.round(input.target)));
  const row = {
    kind,
    item: input.item,
    label: String(known?.latin ?? input.label).replace(/\s+/g, " ").trim().slice(0, 120) || "Afirmasi",
    target,
    said: Math.max(0, Math.min(target, Math.round(input.said))),
    game: input.game,
    level: Math.max(1, Math.min(3, Math.round(input.level))),
    seconds: Math.max(0, Math.min(7200, Math.round(input.seconds))),
    day: todayJakarta(),
  };
  const supabase = await createClient();
  const { error } = await supabase.from("amalan_logs").insert(row);
  if (error) return { ok: false, error: "Belum bisa menyimpan. Coba lagi sebentar." };
  if (kind === "dzikir") await addDzikirToChallenge(row.said);
  const n = st.playedToday + 1;
  const points = await claimAmalanPoints();
  revalidatePath("/amalan");
  revalidatePath("/dashboard");
  revalidatePath("/today");
  return { ok: true, saved: true, points, left: st.full || st.limit === null ? null : Math.max(0, st.limit - n) };
}

export type AmalanReminder = { show: boolean; /** Jenis yang bisa dimatikan langsung dari pop-up. */ kind?: "sholat" | "ikhtiar_kenal" | "ikhtiar_sapa" | "ikhtiar_lanjut"; /** Kunci "sudah ditutup" di HP. */ key?: string; title?: string; body?: string; url?: string; cta?: string };

const SLOT_NAME = { subuh: "Subuh", dzuhur: "Dzuhur", ashar: "Ashar", maghrib: "Maghrib", isya: "Isya" } as const;

/**
 * Pop-up kecil Ikhtiar Langit, satu saja yang paling penting:
 * 1. baru masuk waktu sholat (bila pengingat sholat dinyalakan), 2. hitungan yang belum selesai,
 * 3. sapaan pagi 04-10 / sore 15-17 (WIB) bila sesi itu belum diisi. Hanya untuk yang memakainya 14 hari terakhir,
 * 4. perkenalan untuk yang belum memilih agama dan belum pernah memakainya, 2 kali seminggu (Ridha, 27 Des 2026).
 *    Jatah mingguannya dihitung di HP: kenal = jatahnya masih ada. Akun baru disapa mulai hari ketiga, sesudah tur awal.
 * Nomor 2 sampai 4 bisa dimatikan member (SQL 150), nomor 1 lewat tombol pengingat sholat.
 */
export async function amalanReminder(kenal = false): Promise<AmalanReminder> {
  if (isDemoMode) return { show: false };
  const { user } = await getMe();
  if (!user) return { show: false };
  const [ik, off] = await Promise.all([getIkhtiar(), getNotifOff()]);
  const st = { ...ik, own: ownIn(ik.faith, ik.own) };
  const islam = !st.faith || st.faith === "islam";
  const now = st.prayOn && islam ? currentPrayer(st.place) : null;
  // Sampai 90 menit setelah masuk waktu, selama dzikir waktu itu belum selesai.
  if (now && now.ago <= 90 && !st.sessions.some((s) => s.slot === now.k && s.day === st.day && s.status === "done"))
    return { show: true, kind: "sholat", key: `sholat_${now.k}`, title: `🕌 Waktu ${SLOT_NAME[now.k]}, ${clock(now.at)}`, body: "Sudah sholat? Lanjut dzikir 33x, cuma 2 menit.", url: `/amalan?sholat=${now.k}`, cta: "Buka dzikir" };
  const half = off?.includes("ikhtiar_lanjut") ? undefined : st.sessions.find((s) => s.status === "open" && !s.slot && inFaith(st.faith, s.set_key) && Date.parse(s.updated_at) < Date.now() - 30 * 60_000 && sum(s.steps, "c") > 0);
  const title = half && setTitle(half.set_key, st.own);
  if (half && title) {
    const [c, n] = [sum(half.steps, "c"), sum(half.steps, "n")];
    return { show: true, kind: "ikhtiar_lanjut", key: `lanjut_${half.id.slice(0, 8)}`, title: `⏳ Sisa ${rib(n - c)} lagi`, body: `${title.length > 60 ? `${title.slice(0, 59)}…` : title}: sudah ${rib(c)} dari ${rib(n)}. Hitungannya masih tersimpan.`, url: `/amalan?buka=${encodeURIComponent(half.set_key)}`, cta: "Lanjutkan" };
  }
  const h = hourWib();
  // Hanya bila tombol matikannya sudah bisa dipakai (off terbaca). Isinya netral karena agamanya belum diketahui.
  if (kenal && !st.faith && !st.prayOn && st.ready && off && !off.includes("ikhtiar_kenal") && h >= 7 && h < 21 && Date.parse(user.created_at ?? "") < Date.now() - 2 * 86_400_000 && (await ikhtiarNever(user.id)))
    return { show: true, kind: "ikhtiar_kenal", key: "kenal", title: "🤲 Sudah kenal Ikhtiar Langit?", body: "Usaha jalan, doa juga jalan. Pilih bacaan yang cocok untuk Anda, cuma 2 menit.", url: "/amalan", cta: "Coba lihat" };
  const session = h >= 4 && h < 11 ? "pagi" : h >= 15 && h < 18 ? "sore" : null;
  if (!session || !st.ready || off?.includes("ikhtiar_sapa")) return { show: false };
  const supabase = await createClient();
  // Sedang menjalani tantangan ibadah: Mode Fokus sudah mengingatkan, jadi pop-up ini diam.
  const { count } = await supabase.from("challenges").select("id", { count: "exact", head: true }).eq("status", "active").eq("category", "ibadah");
  if (count) return { show: false };
  const use = await ikhtiarUse(user.id, (at) => {
    const x = hourWib(new Date(at));
    return session === "pagi" ? x >= 4 && x < 11 : x >= 11 && x < 18;
  });
  if (!use.used || use.done) return { show: false };
  return {
    show: true,
    kind: "ikhtiar_sapa",
    key: session,
    title: `${session === "pagi" ? "☀️ Pagi" : "🌇 Sore"}: waktunya ikhtiar langit`,
    body: st.faith === "umum" ? "Tenangkan diri dan ucapkan kalimat baik. Cuma 2 menit." : !st.faith ? "Doa atau afirmasi. Cuma 2 menit." : islam ? "Dzikir, doa, atau afirmasi. Cuma 2 menit." : "Doa singkat untuk hari ini. Cuma 2 menit.",
    url: "/amalan",
    cta: "Buka sekarang",
  };
}
