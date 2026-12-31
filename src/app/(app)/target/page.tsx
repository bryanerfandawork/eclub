import { Suspense } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { stopTarget } from "@/app/actions/target";
import { HashOpen } from "@/components/hash-open";
import { ActionPlan } from "@/components/links/action-plan";
import { Info } from "@/components/info";
import { PageHeader } from "@/components/ui";
import { TargetRow } from "@/components/today/target-bar";
import { getDreams } from "@/lib/data";
import { rupiah, todayJakarta } from "@/lib/format";
import { catList, isEntrusted, scopeCats, isFlow } from "@/lib/finance";
import { getBooks, getCustomCats } from "@/lib/finance-server";
import { IncomePage } from "@/lib/income-page";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { getOwnBiz } from "@/lib/own-biz";
import { pageAll } from "@/lib/page-all";
import { getCatalogs } from "@/lib/shop-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { start, warm } from "@/lib/warm";
import { Part, Wait } from "@/components/part";
import type { Dream } from "@/lib/types";
import { getLastMonthMoney, getTargetPlaces, getTargets, getTargetsNow, type DailyTarget } from "@/lib/target-server";
import { TargetMaker, type DreamLite, type ProductLite, type SourceLite, type Start } from "./planner";

export const metadata = { title: "Target" };

const nameKey = (v: string) => v.trim().toLowerCase();

/** Produk yang bisa jadi target: Bisnisku milik sendiri dulu (terisi dari Kasir), lalu produk dari Kalkulator HPP. Usaha yang hanya dikelola tidak ikut. */
async function getProducts(): Promise<ProductLite[]> {
  if (isDemoMode) return [{ id: "d1", pid: null, name: "Keripik pedas", hpp: 2000, price: 5000 }];
  const supabase = await createClient();
  const hpp = start(supabase.from("fin_products").select("id, name, hpp, price").order("created_at", { ascending: false }).limit(20));
  const { own, managed } = await getOwnBiz();
  const [mineAll, others, p] = await Promise.all([
    getCatalogs(own),
    managed.length ? supabase.from("shop_products").select("name").in("shop_id", managed.map((m) => m.id)).limit(1000) : null,
    hpp,
  ]);
  const mine: ProductLite[] = mineAll.filter((c) => c.price > 0).slice(0, 20).map((c) => ({ id: c.id, pid: c.id, name: c.name, hpp: Number(c.cost) || 0, price: c.price }));
  // Kalkulator HPP tidak mencatat usahanya: yang namanya sama dengan produk usaha kelolaan juga dilewati.
  const skip = new Set([...mine.map((m) => nameKey(m.name)), ...((others?.data ?? []) as { name: string }[]).map((x) => nameKey(x.name))]);
  return [...mine, ...((p.data ?? []) as Omit<ProductLite, "pid">[]).filter((x) => !skip.has(nameKey(x.name))).map((x) => ({ ...x, pid: null }))];
}

/** Laba kas usaha milik sendiri, rata-rata per hari dari catatan 30 hari terakhir. */
async function getProfitPerDay(): Promise<number | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const [books, tx] = await Promise.all([
    getBooks(),
    pageAll<{ kind: string; category: string; amount: number; book_id: string | null }>((a, b) => supabase.from("fin_transactions").select("id, kind, category, amount, book_id").eq("wallet", "business").gte("tx_date", todayJakarta(-30)).in("kind", ["in", "out"]).order("id").range(a, b)),
  ]);
  const mine = new Set(books.filter((b) => b.mine && !isEntrusted(b)).map((b) => b.id));
  const rows = tx.rows.filter((r) => !r.book_id || mine.has(r.book_id));
  if (rows.length < 3) return null;
  return Math.round(rows.reduce((s, r) => s + (!isFlow(r.category) ? 0 : r.kind === "in" ? Number(r.amount) : r.category === "cicilan" ? 0 : -Number(r.amount)), 0) / 30);
}

type Query = { ubah?: string; jenis?: string; nama?: string; nominal?: string; mimpi?: string; cara?: string };

/**
 * Halaman tampil begitu daftar target terbaca. Isi formulir (produk, sumber uang, laba) dan Action Plan menyusul,
 * supaya "Jadikan target" tidak membuka layar kosong (Ridha, 31 Des 2026). Data baru untuk formulir masuk ke MakerForm, bukan ke sini.
 */
export default async function TargetPage({ searchParams }: { searchParams: Promise<Query> }) {
  // Dimulai sekarang, dibaca oleh bagian yang menyusul.
  warm(getTargetsNow, getOwnBiz, getCustomCats, getBooks);
  const [sp, dreams, { list, ready }] = await Promise.all([searchParams, getDreams(), getTargets()]);
  const active = dreams.filter((d) => d.status === "active");
  const edit = ready ? (list.find((t) => t.id === sp.ubah) ?? null) : null;
  const openForm = !!edit || !list.length || !!sp.jenis || !!sp.mimpi;

  return (
    <>
      <HashOpen />
      <PageHeader eyebrow="Action Plan · dari mimpi ke angka harian" title="Target" desc="Ubah mimpi jadi angka kecil: jual berapa per hari, atau uang masuk berapa per bulan. Progresnya terisi sendiri dari Kasir dan catatan Keuangan, dan tampil di Hari ini." />

      {!ready && !isDemoMode && <p className="mb-4 rounded-xl border border-gold/50 bg-gold-soft/60 p-3 text-xs text-heading">Target baru bisa disimpan setelah admin menjalankan SQL 162.</p>}

      {list.length > 0 && (
        <Part wait={<Wait h="mb-5 h-40" />}>
          <Running list={list} ready={ready} />
        </Part>
      )}

      {list.length > 0 && (
        <Suspense fallback={<div className="card mb-5 h-72 animate-pulse" />}>
          <ActionPlan dreams={active.filter((d) => list.some((t) => t.dream_id === d.id)).map((d) => ({ id: d.id, title: d.title }))} pick={sp.cara} />
        </Suspense>
      )}

      <details open={openForm} className="group mb-5">
        <summary id="buat" className="flex scroll-mt-24 cursor-pointer list-none items-center justify-between rounded-2xl border border-line bg-card px-4 py-3.5 font-bold text-heading">
          {edit ? `Ubah target ${edit.product}` : list.length ? "Buat target baru" : "Buat target pertama"}
          <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" />
        </summary>
        <div className="mt-4">
          <Part wait={<Wait h="h-96" />}>
            <MakerForm sp={sp} list={list} ready={ready} active={active} edit={edit} />
          </Part>
        </div>
      </details>

      <details className="group">
        <summary id="ide" className="flex scroll-mt-24 cursor-pointer list-none items-center justify-between rounded-2xl border border-line bg-card px-4 py-3.5 font-bold text-heading">
          <span>
            💡 Ide penghasilan
            <Info>Ide sampingan dan rencana dari mana tambahan uangnya. Isinya sama dengan Rencana Income yang dulu, jadi data lama tetap ada. Ide yang cocok bisa langsung dijadikan target.</Info>
          </span>
          <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" />
        </summary>
        <div className="mt-4">
          <Suspense fallback={<p className="py-6 text-center text-sm text-muted">Memuat ide…</p>}>
            <IncomePage mode="rencana" targets={list.filter((t) => t.kind === "money").map((t) => t.product)} />
          </Suspense>
        </div>
      </details>
    </>
  );
}

async function Running({ list, ready }: { list: DailyTarget[]; ready: boolean }) {
  const [now, acc] = await Promise.all([getTargetsNow(), getAccount()]);
  if (!now.length) return null;
  const last = acc.plan === "plus" || isAdmin(acc.role) ? await getLastMonthMoney(list) : new Map<string, number>();
  return (
    <section className="card mb-5 divide-y divide-line px-4 py-1">
      <h2 className="py-3 text-sm font-bold text-heading">
        Target berjalan
        <Info title="Target berjalan">Target jualan dihitung per hari dan mulai lagi besok pagi. Target uang dihitung dari tanggal 1 sampai akhir bulan. Tulisan &quot;perlu Rp.../hari&quot; adalah sisa target dibagi sisa hari bulan ini.</Info>
      </h2>
      {now.map((n) => {
        const before = n.t.source ? last.get(n.t.source) : undefined;
        return (
          <div key={n.t.id} className="py-1.5">
            <TargetRow n={n} link={false} />
            <div className="-mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 pb-2 text-xs">
              {n.t.dream_title && <span className="min-w-0 truncate text-muted">✨ {n.t.dream_title}</span>}
              {n.managed && <span className="basis-full text-heading">🤝 Usaha ini hanya Anda kelola, jadi hasilnya tidak menambah uang Anda. Lebih pas memakai target Uang masuk dari gaji atau bagian Anda.</span>}
              {before !== undefined && <span className="text-muted">Bulan lalu {rupiah(before)}</span>}
              {ready && (
                <span className="ml-auto flex gap-4">
                  <Link href={`/target?ubah=${n.t.id}#buat`} className="font-semibold text-brand">Ubah</Link>
                  <form action={stopTarget}>
                    <input type="hidden" name="id" value={n.t.id} />
                    <button data-confirm={`Yakin hentikan target ${n.t.product}?`} data-confirm-ok="Hentikan" className="font-semibold text-muted hover:text-danger">Hentikan</button>
                  </form>
                </span>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

async function MakerForm({ sp, list, ready, active, edit }: { sp: Query; list: DailyTarget[]; ready: boolean; active: Dream[]; edit: DailyTarget | null }) {
  const [places, autoLimit, limit, acc, products, profitPerDay, books, custom, biz] = await Promise.all([
    getTargetPlaces(),
    getLimit("target_auto"),
    getLimit("targets"),
    getAccount(),
    getProducts(),
    getProfitPerDay(),
    getBooks(),
    getCustomCats(),
    getOwnBiz(),
  ]);
  const dreamList: DreamLite[] = active.filter((d) => d.target_amount && d.target_date).map((d) => ({ id: d.id, title: d.title, target: d.target_amount!, saved: d.saved_amount, date: d.target_date! }));
  const sources: SourceLite[] = [
    { key: "personal", label: "Semua uang masuk pribadi" },
    ...catList("personal", "in", null, scopeCats(custom, null)).filter((c) => isFlow(c.key)).map((c) => ({ key: `cat:${c.key}`, label: `Hanya ${c.label}` })),
    ...books.filter((b) => b.mine && b.status === "active" && b.kind === "business" && !isEntrusted(b)).map((b) => ({ key: `book:${b.id}`, label: `Uang masuk usaha ${b.name}` })),
  ];

  const full = !edit && ready && limit !== null && !isAdmin(acc.role) && list.length >= limit;
  const dreamId = edit ? edit.dream_id : (active.find((d) => d.id === sp.mimpi)?.id ?? null);
  // Belum punya produk: mulai dari target uang, karena lebih mudah diisi.
  const start: Start = edit
    ? { kind: edit.kind, name: edit.kind === "money" ? edit.product : "", amount: edit.amount, dreamId }
    : { kind: sp.jenis === "uang" || (sp.jenis !== "jualan" && !products.length) ? "money" : "sell", name: (sp.nama ?? "").slice(0, 80), amount: Math.min(99_999_999_999, Math.max(0, Math.round(Number(sp.nominal) || 0))), dreamId };

  return (
    <>
      {biz.managed.length > 0 && (
        <p className="mb-4 rounded-xl bg-paper p-3 text-xs text-muted">
          🤝 Produk dari usaha yang hanya Anda kelola tidak disarankan di sini ({biz.managed.slice(0, 3).map((m) => m.name).join(", ")}{biz.managed.length > 3 ? ", dan lainnya" : ""}), karena hasilnya bukan uang Anda. Dapat gaji atau bagian dari sana? Pilih <b className="text-heading">Uang masuk</b>.
        </p>
      )}
      <TargetMaker
        // Pindah dari "Ubah" ke target lain atau datang dari Peta Income: isian mulai dari awal.
        key={`${edit?.id ?? "baru"}:${sp.jenis ?? ""}:${sp.nama ?? ""}:${sp.nominal ?? ""}:${list.length}`}
        start={start}
        edit={edit}
        replace={full ? (list[list.length - 1] ?? null) : null}
        allDreams={active.map((d) => ({ id: d.id, title: d.title }))}
        sources={sources}
        dreams={dreamList}
        products={products}
        profitPerDay={profitPerDay}
        places={places}
        autoAllowed={autoLimit !== 0}
      />
    </>
  );
}
