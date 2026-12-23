import "server-only";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { catInfo, type CustomCat, type Tx } from "./finance";
import { getCustomCats, getPockets } from "./finance-server";
import { todayJakarta } from "./format";

/**
 * Rekap klaim: uang pribadi saya yang dipakai satu buku (SQL 032/034/114).
 *   cost    = biaya buku yang saya bayar langsung (talangan)
 *   topup   = kas buku yang saya isi sebagai talangan
 *   repay   = sudah diganti · capital = direlakan jadi modal
 *   offset  = saling melunasi dengan uang usaha yang saya pegang (SQL 119)
 * Belanja dari kas buku TIDAK masuk klaim: uangnya sudah dihitung lewat top up.
 */
export type ClaimKind = "cost" | "topup" | "repay" | "capital" | "offset";
/** Mengurangi klaim. */
export const isMinus = (k: ClaimKind) => k !== "cost" && k !== "topup";
export type ClaimRow = { id: string; date: string; kind: ClaimKind; title: string; cat: string; amount: number; proof: string | null };
export type Claim = { opening: number; rows: ClaimRow[]; cost: number; topup: number; repaid: number; capital: number; offset: number; closing: number; kasOut: number; /** Uang usaha di kantong pribadi saya pada akhir periode (hanya bila hitung gabungan nyala). */ held: number | null };

type Adv = { id: string; kind: "lend" | "repay" | "capital" | "offset"; amount: number; created_at: string; tx: Pick<Tx, "tx_date" | "category" | "note" | "link_id"> | null };
const PAGE = 1000;
const wib = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

const DEMO_ADVS: Adv[] = [
  { id: "d1", kind: "lend", amount: 350_000, created_at: "", tx: { tx_date: todayJakarta(), category: "talangan", note: "Token listrik toko", link_id: "o1" } },
  { id: "d2", kind: "lend", amount: 500_000, created_at: "", tx: { tx_date: todayJakarta(), category: "pinjam_usaha", note: "Top up kas toko", link_id: null } },
  { id: "d3", kind: "repay", amount: 500_000, created_at: "", tx: { tx_date: todayJakarta(), category: "talangan_kembali", note: "Talangan dikembalikan", link_id: null } },
];
const DEMO_OUTS: Tx[] = [{ id: "o1", wallet: "business", kind: "out", to_wallet: null, amount: 350_000, category: "utilitas", note: "Token listrik toko", tx_date: todayJakarta(), link_id: "x" }];

/** Uang buku di kantong pribadi saya sebelum tanggal `to`. */
async function heldAt(bookId: string, to: string): Promise<number> {
  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  let sum = 0;
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_holds").select("id, kind, amount, created_at, tx:fin_transactions(tx_date)").eq("user_id", me.user?.id ?? "").eq("book_id", bookId).order("created_at").order("id").range(i, i + PAGE - 1);
    if (error) throw new Error(error.message);
    for (const h of (data ?? []) as unknown as { kind: string; amount: number; created_at: string; tx: { tx_date: string } | null }[])
      if ((h.tx?.tx_date ?? wib(h.created_at)) < to) sum += (h.kind === "hold" ? 1 : -1) * Number(h.amount);
    if ((data ?? []).length < PAGE) break;
  }
  return Math.max(0, sum);
}

/** from termasuk, to tidak termasuk (YYYY-MM-DD). net = hitung gabungan dinyalakan. */
export async function getClaim(bookId: string, from: string, to: string, net = false): Promise<Claim> {
  if (isDemoMode) return buildClaim(DEMO_ADVS, DEMO_OUTS, [], from, to);
  const [supabase, me, cats] = await Promise.all([createClient(), getMe(), getCustomCats()]);
  const advs: Adv[] = [];
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase
      .from("fin_advances")
      .select("id, kind, amount, created_at, tx:fin_transactions(tx_date, category, note, link_id)")
      .eq("user_id", me.user?.id ?? "")
      .eq("book_id", bookId)
      .order("created_at")
      .order("id")
      .range(i, i + PAGE - 1);
    if (error) throw new Error(error.message);
    advs.push(...((data ?? []) as unknown as Adv[]));
    if ((data ?? []).length < PAGE) break;
  }
  // Pengeluaran buku pada periode ini: rincian biaya yang ditalangi (kategori, bukti) & belanja dari kas buku.
  const outs: Tx[] = [];
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_transactions").select("*").eq("book_id", bookId).eq("kind", "out").gte("tx_date", from).lt("tx_date", to).order("tx_date").order("id").range(i, i + PAGE - 1);
    if (error) throw new Error(error.message);
    outs.push(...((data ?? []) as Tx[]));
    if ((data ?? []).length < PAGE) break;
  }
  return { ...buildClaim(advs, outs, cats, from, to), held: net ? await heldAt(bookId, to) : null };
}

export function buildClaim(advs: Adv[], outs: Tx[], cats: CustomCat[], from: string, to: string): Claim {
  const byId = new Map(outs.map((t) => [t.id, t]));
  const c: Claim = { opening: 0, rows: [], cost: 0, topup: 0, repaid: 0, capital: 0, offset: 0, closing: 0, kasOut: 0, held: null };
  for (const a of advs) {
    const amount = Number(a.amount);
    const date = a.tx?.tx_date ?? wib(a.created_at);
    if (date >= to) continue;
    if (date < from) {
      c.opening += a.kind === "lend" ? amount : -amount;
      continue;
    }
    const kind: ClaimKind = a.kind === "lend" ? (a.tx?.category === "pinjam_usaha" ? "topup" : "cost") : a.kind;
    const out = a.tx?.link_id ? byId.get(a.tx.link_id) : undefined;
    const cat = kind === "topup" ? "Top up kas" : kind === "repay" ? "Sudah diganti" : kind === "capital" ? "Dijadikan modal" : kind === "offset" ? "Dipotong uang usaha yang dipegang" : out ? catInfo(out, cats).label : "Talangan";
    c.rows.push({ id: a.id, date, kind, title: a.tx?.note || cat, cat, amount, proof: out?.proof_url ?? null });
    if (kind === "cost") c.cost += amount;
    else if (kind === "topup") c.topup += amount;
    else if (kind === "repay") c.repaid += amount;
    else if (kind === "offset") c.offset += amount;
    else c.capital += amount;
  }
  c.rows.sort((x, y) => x.date.localeCompare(y.date));
  c.closing = c.opening + c.cost + c.topup - c.repaid - c.capital - c.offset;
  c.kasOut = outs.filter((t) => !t.link_id).reduce((n, t) => n + Number(t.amount), 0);
  return c;
}

/** Transfer pribadi ke buku ini yang tercatat sebagai modal atau pindah dana biasa: bisa dijadikan talangan. */
export async function getModalTransfers(bookId: string): Promise<{ id: string; date: string; move: boolean; amount: number; note: string | null; from: string; to: string }[]> {
  if (isDemoMode) return [
    { id: "demo-m1", date: todayJakarta(-3), move: false, amount: 500_000, note: "Top up kas toko", from: "BCA", to: "Kas usaha" },
    { id: "demo-m2", date: todayJakarta(-5), move: true, amount: 200_000, note: null, from: "BCA", to: "Kas usaha" },
  ];
  const [supabase, me, pockets] = await Promise.all([createClient(), getMe(), getPockets()]);
  const { data } = await supabase
    .from("fin_transactions")
    .select("id, tx_date, category, amount, note, pocket_id, to_pocket_id")
    .eq("book_id", bookId)
    .eq("kind", "transfer")
    .eq("user_id", me.user?.id ?? "")
    .in("category", ["tambah_modal", "pindah"])
    .order("tx_date", { ascending: false })
    .limit(300);
  const pk = new Map(pockets.map((p) => [p.id, p]));
  return ((data ?? []) as { id: string; tx_date: string; category: string; amount: number; note: string | null; pocket_id: string | null; to_pocket_id: string | null }[]).flatMap((t) => {
    const a = pk.get(t.pocket_id ?? ""), b = pk.get(t.to_pocket_id ?? "");
    return a && b && !a.book_id && b.book_id === bookId ? [{ id: t.id, date: t.tx_date, move: t.category === "pindah", amount: Number(t.amount), note: t.note, from: a.name, to: b.name }] : [];
  });
}
