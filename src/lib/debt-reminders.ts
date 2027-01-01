import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayJakarta } from "./format";
import { pageAll } from "./page-all";
import { sendPushToSubs } from "./push";
import { daysBetween, dueAmount, nextDue, type Debt } from "./debts";

const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;

function message(d: Debt, n: number): { title: string; body: string } | null {
  const amt = rp(dueAmount(d));
  if (d.kind === "receivable") {
    if (n !== 0) return null;
    return { title: `Hari ini jadwal ${d.party_name || "piutang"} membayar 🤲`, body: `${d.name}: ${amt}. Sudah diterima? Catat di EClub. Kalau belum, ingatkan dengan sopan lewat WA.` };
  }
  if (n === 0) return { title: `Hari ini jatuh tempo: ${d.name}`, body: `${d.name}: ${amt}. Sudah dibayar? Catat di EClub supaya sisanya ikut berkurang.` };
  if (n === 1) return { title: `Besok jatuh tempo: ${d.name}`, body: `Siapkan ${amt}. Bayar tepat waktu menghindari denda dan menjaga nama baik.` };
  if (n === 3) return { title: `3 hari lagi: tagihan ${d.name}`, body: `${amt}. Pastikan saldonya cukup ya.` };
  return null;
}

/** Pengingat tagihan & piutang (SQL 037) untuk jarak hari tertentu dari hari ini: lonceng + notifikasi HP. */
export async function sendDebtReminders(admin: SupabaseClient, offsets: number[]) {
  const today = todayJakarta();
  const { rows: data, error } = await pageAll<Debt & { user_id: string }>((a, b) => admin
    .from("fin_assets")
    .select("id, user_id, side, kind, name, value, installment, tenor, paid_count, due_day, maturity_date, status, party_name")
    .eq("status", "active")
    .or("side.eq.debt,kind.eq.receivable")
    .or("due_day.not.is.null,maturity_date.not.is.null")
    .order("id")
    .range(a, b));
  if (error || !data.length) return { sent: 0, pushed: 0 };
  const due: { id: string; user_id: string; title: string; body: string }[] = [];
  for (const r of data) {
    const d = { ...r, value: Number(r.value), installment: r.installment == null ? null : Number(r.installment) };
    const next = nextDue(d, today);
    if (!next) continue;
    const n = daysBetween(today, next);
    if (!offsets.includes(n)) continue;
    const m = message(d, n);
    if (m) due.push({ id: r.id, user_id: r.user_id, ...m });
  }
  if (!due.length) return { sent: 0, pushed: 0 };
  await admin.from("notifications").insert(due.map((x) => ({ user_id: x.user_id, title: x.title.slice(0, 120), body: x.body, url: "/keuangan/tagihan" })));
  const ids = [...new Set(due.map((x) => x.user_id))];
  let pushed = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids.slice(i, i + 200));
    for (const x of due.filter((y) => ids.slice(i, i + 200).includes(y.user_id))) {
      const mine = (subs ?? []).filter((s) => s.user_id === x.user_id);
      if (mine.length) pushed += await sendPushToSubs(admin, mine, { title: x.title, body: x.body, url: "/keuangan/tagihan", tag: `tagihan-${x.id}` });
    }
  }
  return { sent: due.length, pushed };
}
