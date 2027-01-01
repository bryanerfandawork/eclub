import { panggil } from "@/lib/greet";
import { Info } from "@/components/info";

import { MenuRow, PageHeader } from "@/components/ui";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { GratitudeForm } from "./client";
import { IkhtiarSyukur } from "@/components/ikhtiar/recommend-card";
import { Suspense } from "react";
import { FoodFocus } from "@/components/avatar/food-focus";
import { FeedCelebrate } from "@/components/avatar/feed-celebrate";
import { getAvatarState } from "@/lib/avatar-server";
import { getConsistency, getProfile } from "@/lib/data";
import { getMeals, readyFeed } from "@/lib/feed-plan-server";

export const metadata = { title: "Jurnal Syukur" };

type Entry = { entry_date: string; items: string[]; mood: number | null };
const MOODS = ["", "😞", "😕", "😐", "🙂", "😄"];

export default async function SyukurPage() {
  const today = todayJakarta();
  let entries: Entry[] = [];
  let ready = true;
  if (isDemoMode) {
    entries = [{ entry_date: todayJakarta(-1), items: ["Pesanan katering 50 box", "Anak juara kelas"], mood: 5 }];
  } else {
    const supabase = await createClient();
    const g = await supabase.from("gratitude_entries").select("entry_date, items, mood").order("entry_date", { ascending: false }).limit(14);
    if (g.error) ready = false;
    entries = (g.data ?? []) as Entry[];
  }
  if (!ready) return <div className="card p-6 text-sm text-muted">Fitur ini sedang disiapkan.</div>;
  const todayEntry = entries.find((e) => e.entry_date === today);
  const past = entries.filter((e) => e.entry_date !== today);

  return (
    <>
      <PageHeader eyebrow="Evaluasi harian · Syukur" title="Tutup hari dengan syukur" desc="Rasa syukur adalah bahan bakar spark Anda. Cukup 1 menit sebelum tidur." />
      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-5 lg:col-span-3">
        <section id="isi-syukur" className="card scroll-mt-24 p-5 lg:p-6">
          <h2 className="font-bold text-heading">Jurnal syukur hari ini<Info>Riset psikologi positif: menulis 3 hal yang disyukuri secara rutin membantu suasana hati dan optimisme.</Info></h2>
          <GratitudeForm items={todayEntry?.items ?? []} mood={todayEntry?.mood ?? null} />
        </section>
        {todayEntry && (
          <Suspense fallback={null}>
            <IkhtiarSyukur mood={todayEntry.mood} items={todayEntry.items} day={today} />
          </Suspense>
        )}
        </div>
        <aside className="space-y-5 lg:col-span-2">
          <div className="card divide-y divide-line">
            <MenuRow href="/today" emoji="✅" title="Kebiasaan & rencana aksi" />
            <MenuRow href="/diary" emoji="📔" title="Cerita lebih panjang di Diary" />
          </div>
          {past.length > 0 && (
            <section className="card p-5">
              <h3 className="font-bold text-heading">Catatan sebelumnya</h3>
              <ul className="mt-2 space-y-3">
                {past.slice(0, 7).map((e) => (
                  <li key={e.entry_date} className="text-sm">
                    <p className="text-xs font-semibold text-muted">
                      {new Date(e.entry_date + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" })} {e.mood ? MOODS[e.mood] : ""}
                    </p>
                    <ul className="mt-1 list-disc pl-5 text-ink">
                      {e.items.map((it, i) => (
                        <li key={i}>{it}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
      <Suspense fallback={null}>
        <FoodFocus />
      </Suspense>
      <Suspense fallback={null}>
        <Thanks date={today} />
      </Suspense>
    </>
  );
}

/** Pop-up terima kasih Teman Tumbuh setelah syukur tersimpan. Menyusul sendiri, halaman tidak menunggunya. */
async function Thanks({ date }: { date: string }) {
  const r = await Promise.all([getConsistency(), getMeals(), getAvatarState(), getProfile()]).catch(() => null);
  if (!r) return null;
  const [cons, food, { avatar }, profile] = r;
  if (!(avatar.born_at || isDemoMode) || !cons.feed) return null;
  return <FeedCelebrate feed={readyFeed(food, cons.feed)} snacks={cons.snacks} meals={food.meals} a={avatar} first={panggil(profile.full_name)} date={date} />;
}
