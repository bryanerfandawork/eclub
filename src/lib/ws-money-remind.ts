import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { daysBetween } from "./debts";
import { rupiah } from "./format";
import { notifyMember } from "./member-notify";

const jktDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

type Wait = { holder_id: string | null; book_id: string | null; kind: "in" | "out"; amount: number; created_at: string };

/**
 * Laporan uang yang belum di-ACC (SQL 121/122): yang berhak ACC diingatkan di hari ke-1, 3, dan 7. Satu pesan per orang.
 * QRIS = pemegang rekening. Kantong usaha = pemilik / pengelola buku.
 */
export async function sendMoneyReminders(db: SupabaseClient, today: string) {
  const { data } = await db.from("ws_task_fin").select("holder_id, book_id, kind, amount, created_at").eq("status", "pending").limit(5000);
  const rows = (data ?? []) as Wait[];
  const books = [...new Set(rows.filter((r) => !r.holder_id && r.book_id).map((r) => r.book_id as string))];
  const bosses = new Map<string, string[]>();
  for (let i = 0; i < books.length; i += 200) {
    const { data: m } = await db.from("fin_book_members").select("book_id, user_id").in("book_id", books.slice(i, i + 200)).eq("status", "active").in("role", ["owner", "manager"]);
    for (const x of (m ?? []) as { book_id: string; user_id: string }[]) bosses.set(x.book_id, [...(bosses.get(x.book_id) ?? []), x.user_id]);
  }
  const by = new Map<string, { n: number; in: number; out: number; due: boolean }>();
  for (const r of rows) {
    for (const uid of r.holder_id ? [r.holder_id] : (bosses.get(r.book_id ?? "") ?? [])) {
      const x = by.get(uid) ?? { n: 0, in: 0, out: 0, due: false };
      x.n++;
      x[r.kind] += Number(r.amount);
      if ([1, 3, 7].includes(daysBetween(jktDay(r.created_at), today))) x.due = true;
      by.set(uid, x);
    }
  }
  for (const [uid, x] of by) {
    if (!x.due) continue;
    await notifyMember(db, uid, {
      key: "lapor_uang",
      ref: today,
      title: `⏰ ${x.n} laporan uang menunggu ACC Anda`,
      body: `${[x.in && `Masuk ${rupiah(x.in)}`, x.out && `keluar ${rupiah(x.out)}`].filter(Boolean).join(", ")}. Cek, lalu ACC atau minta revisi.`,
      url: "/keuangan#lapor-uang",
      channels: ["bell", "push"],
    });
  }
}
