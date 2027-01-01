import "server-only";

import { getMyShift } from "@/lib/shift-server";
import { overdue, type MyShiftShop } from "@/lib/shift";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";

export type BridgeKind = "mulai" | "selesai" | "beres" | "shift-mulai" | "shift-selesai";
export type BridgeTask = { id: string; ws: string; title: string; ws_name: string; /** Aktivitasnya memakai Mulai kerjakan. */ timer: boolean; started: boolean };
export type BridgeView =
  | { type: "shift"; /** Muncul karena sudah waktunya, bukan karena menekan Mulai kerjakan. */ due?: boolean; key: string; shop: MyShiftShop; plan: string; planName: string; starts: string; ends: string }
  | { type: "end"; key: string; shopName: string; planName: string; ends: string | null; allDone: boolean; /** Tugas sendiri yang masih tersisa. */ left: number; /** Muncul karena jadwalnya sudah selesai. */ due?: boolean }
  | { type: "tasks"; after: "mulai" | "selesai"; tasks: BridgeTask[]; count: number };

const UUID = /^[0-9a-f-]{36}$/;

/** Berapa lama sebelum jam mulai pop-up "Waktunya mulai shift" boleh muncul. */
const DUE_BEFORE = 5 * 60_000;
/** Tugas selesai saat masih ada tugas lain: shift ditanyakan bila jadwalnya tinggal segini. */
const NEAR_END = 90 * 60_000;

type Plan = MyShiftShop["mine_days"][number];
const shiftView = (shop: MyShiftShop, d: Plan): Extract<BridgeView, { type: "shift" }> => ({ type: "shift", key: `${d.plan}-${d.day}`, shop, plan: d.plan, planName: shop.plans.find((p) => p.id === d.plan)?.name ?? "", starts: d.starts, ends: d.ends });

/**
 * Shift saya yang sudah waktunya mulai, atau yang jadwalnya sudah selesai tapi masih berjalan (dicek saat aplikasi dibuka, tanpa bergantung pada timer tugas).
 * member = ikut tim bisnis; next = kapan perlu dicek lagi.
 */
export async function getDueShift(): Promise<{ member: boolean; next: string | null; view: BridgeView | null }> {
  if (isDemoMode) return { member: false, next: null, view: null };
  const my = await getMyShift();
  if (!my?.shops.length) return { member: false, next: null, view: null };
  const run = my.running;
  if (run) {
    if (overdue(run)) return { member: true, next: null, view: { type: "end", due: true, key: run.id, shopName: run.shop_name, planName: run.plan_name, ends: run.plan_end, allDone: false, left: 0 } };
    return { member: true, next: run.plan_end ? new Date(Math.max(Date.parse(run.plan_end), Date.parse(run.started_at) + 3600_000)).toISOString() : null, view: null };
  }
  const now = Date.now();
  const days = my.shops.flatMap((shop) => shop.mine_days.filter((d) => !d.done && Date.parse(d.ends) > now).map((d) => ({ shop, d }))).sort((x, y) => x.d.starts.localeCompare(y.d.starts));
  const hit = days.find(({ d }) => Date.parse(d.starts) - now <= DUE_BEFORE);
  const next = days.find(({ d }) => Date.parse(d.starts) - now > DUE_BEFORE);
  return { member: true, next: next ? new Date(Date.parse(next.d.starts) - DUE_BEFORE).toISOString() : null, view: hit ? { ...shiftView(hit.shop, hit.d), due: true } : null };
}

/**
 * Pop-up sambungan Shift dan Aktivitas (SQL 156). id = Aktivitas untuk mulai/selesai/beres, bisnis untuk shift-*.
 * null = tidak ada yang perlu ditanyakan.
 */
export async function getBridge(kind: BridgeKind, id: string): Promise<BridgeView | null> {
  if (isDemoMode || !UUID.test(id)) return null;
  const fromShift = kind === "shift-mulai" || kind === "shift-selesai";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shift_bridge", fromShift ? { p_shop: id } : { p_ws: id });
  if (error || !data) return null;
  const b = data as { shops: string[]; count: number; /** SQL 184. */ own?: number; running: boolean; tasks: BridgeTask[] };
  if (!b.shops.length) return null;

  if (fromShift) {
    if (!b.count || (kind === "shift-mulai" && b.running)) return null;
    return { type: "tasks", after: kind === "shift-mulai" ? "mulai" : "selesai", tasks: b.tasks, count: b.count };
  }

  const my = await getMyShift();
  if (!my) return null;
  if (kind === "mulai") {
    // Hanya saat memang terjadwal: mulai paling cepat 3 jam lagi dan jamnya belum lewat.
    if (my.running) return null;
    const now = Date.now();
    const hit = my.shops
      .filter((s) => b.shops.includes(s.id))
      .flatMap((shop) => shop.mine_days.filter((d) => !d.done && Date.parse(d.starts) - now < 3 * 3600_000 && Date.parse(d.ends) > now).map((d) => ({ shop, d })))
      .sort((x, y) => x.d.starts.localeCompare(y.d.starts))[0];
    if (!hit) return null;
    return shiftView(hit.shop, hit.d);
  }
  const run = my.running;
  if (!run || !b.shops.includes(run.shop_id)) return null;
  // Tugas orang lain yang saya bantu tidak dihitung: tugas saya sendiri sudah beres.
  const left = b.own ?? b.count;
  if (kind === "beres" && left > 0 && run.plan_end && Date.parse(run.plan_end) - Date.now() > NEAR_END) return null;
  return { type: "end", key: run.id, shopName: run.shop_name, planName: run.plan_name, ends: run.plan_end, allDone: left === 0, left };
}
