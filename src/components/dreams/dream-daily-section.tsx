import { getDreamFocus, getDreamTrail, getMainDream, canDreamDaily } from "@/lib/dream-daily-server";
import { perDay } from "@/lib/dream-daily";
import { todayJakarta } from "@/lib/format";
import type { Dream } from "@/lib/types";
import { DreamDailyCard } from "./dream-daily-card";

/** Kosong sebelum SQL 177 dijalankan. */
export async function DreamDailySection({ d }: { d: Dream }) {
  const [{ focus, ready }, main, full] = await Promise.all([getDreamFocus(), getMainDream(), canDreamDaily()]);
  if (!ready) return null;
  const trail = await getDreamTrail(d.id, full ? 30 : 7);
  return <DreamDailyCard id={d.id} main={main?.id === d.id} focus={focus} need={perDay(d, todayJakarta())} money={!!d.target_amount} full={full} trail={trail} />;
}
