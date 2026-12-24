import { PageHeader } from "@/components/ui";
import { getDreams } from "@/lib/data";
import { todayJakarta } from "@/lib/format";
import { isFlow } from "@/lib/finance";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { TargetPlanner, type DreamLite, type ProductLite } from "./planner";
import { getDailyTarget, getTargetPlaces } from "@/lib/target-server";
import { getLimit } from "@/lib/plans";

export const metadata = { title: "Target Jualan" };

export default async function TargetPage() {
  const [dreams, current, places, autoLimit] = await Promise.all([getDreams(), getDailyTarget(), getTargetPlaces(), getLimit("target_auto")]);
  let products: ProductLite[] = [];
  let profitPerDay: number | null = null;
  if (isDemoMode) {
    products = [{ id: "d1", name: "Keripik pedas", hpp: 2000, price: 5000 }];
  } else {
    const supabase = await createClient();
    const [p, t] = await Promise.all([
      supabase.from("fin_products").select("id, name, hpp, price").order("created_at", { ascending: false }).limit(20),
      supabase.from("fin_transactions").select("kind, category, amount").eq("wallet", "business").gte("tx_date", todayJakarta(-30)).in("kind", ["in", "out"]),
    ]);
    products = (p.data ?? []) as ProductLite[];
    const rows = (t.data ?? []) as { kind: string; category: string; amount: number }[];
    if (rows.length >= 3) {
      const net = rows.reduce((s, r) => s + (r.kind === "in" ? (!isFlow(r.category) ? 0 : Number(r.amount)) : r.category === "cicilan" || !isFlow(r.category) ? 0 : -Number(r.amount)), 0);
      profitPerDay = Math.round(net / 30);
    }
  }
  const dreamList: DreamLite[] = dreams
    .filter((d) => d.status === "active" && d.target_amount && d.target_date)
    .map((d) => ({ id: d.id, title: d.title, target: d.target_amount!, saved: d.saved_amount, date: d.target_date! }));


  return (
    <>
      <PageHeader eyebrow="Langkah 4 · Target Jualan" title="Dari mimpi ke jualan hari ini" desc="Ubah mimpi besar menjadi angka kecil setiap hari. Simpan sebagai target: progresnya tampil di Hari ini dan terisi sendiri dari Kasir & catatan uang masuk usaha." />
      <TargetPlanner dreams={dreamList} products={products} profitPerDay={profitPerDay} current={current} places={places} autoAllowed={autoLimit !== 0} />
    </>
  );
}
