import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { daysBetween } from "./debts";
import { rupiah } from "./format";
import { notifyMember } from "./member-notify";

const jktDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Laporan uang QRIS yang belum di-ACC (SQL 121): pemegang rekening diingatkan di hari ke-1, 3, dan 7. Satu pesan per orang. */
export async function sendMoneyReminders(db: SupabaseClient, today: string) {
  const { data } = await db.from("ws_task_fin").select("holder_id, amount, created_at").eq("status", "pending").not("holder_id", "is", null).limit(5000);
  const by = new Map<string, { n: number; sum: number; due: boolean }>();
  for (const r of (data ?? []) as { holder_id: string; amount: number; created_at: string }[]) {
    const x = by.get(r.holder_id) ?? { n: 0, sum: 0, due: false };
    x.n++;
    x.sum += Number(r.amount);
    if ([1, 3, 7].includes(daysBetween(jktDay(r.created_at), today))) x.due = true;
    by.set(r.holder_id, x);
  }
  for (const [uid, x] of by) {
    if (!x.due) continue;
    await notifyMember(db, uid, {
      key: "lapor_uang",
      ref: today,
      title: `⏰ ${x.n} uang masuk menunggu ACC Anda`,
      body: `Total ${rupiah(x.sum)}. Cek rekening Anda, lalu ACC atau tolak.`,
      url: "/keuangan#lapor-uang",
      channels: ["bell", "push"],
    });
  }
}
