import "server-only";
import type { MyEventBonus } from "./event-offer";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";

/** Bonus paket event milik member yang sedang login (SQL 170). Kosong bila belum ada atau SQL belum jalan. */
export async function getMyEventBonuses(): Promise<MyEventBonus[]> {
  if (isDemoMode)
    return [
      { id: "b1", event_id: "demo", title: "Nyala Lagi", kind: "plus", need: 7, done: 3, from: new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 10), claimed_at: null },
      { id: "b2", event_id: "demo", title: "Nyala Lagi", kind: "pro", need: 0, done: 0, from: "2027-01-30", claimed_at: null },
    ];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_event_bonuses");
  return error ? [] : (data as MyEventBonus[]);
}
