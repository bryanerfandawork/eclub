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
 *   loan    = uang pribadi yang saya pinjamkan ke kas buku
 *   repay   = sudah diganti · capital = direlakan jadi modal
 *   offset  = saling melunasi dengan uang usaha yang saya pegang (SQL 119)
 * Belanja dari kas buku TIDAK masuk klaim: uangnya sudah dihitung lewat pinjaman.
 */
export type ClaimKind = "cost" | "loan" | "repay" | "capital" | "offset";
/** Mengurangi klaim. */
export const isMinus = (k: ClaimKind) => k !== "cost" && k !== "loan";
export type ClaimRow = { id: string; /** Catatan pindah dana di baliknya (untuk ganti jenis). */ tx: string | null; date: string; kind: ClaimKind; title: string; cat: string; amount: number; proof: string | null };
export type Claim = { opening: number; rows: ClaimRow[]; cost: number; loan: number; repaid: number; capital: number; offset: number; closing: number; kasOut: number; /** Uang usaha di kantong pribadi saya pada akhir periode (hanya bila hitung gabungan nyala). */ held: number | null };

type Adv = { id: string; tx_id?: string | null; kind: "lend" | "repay" | "capital" | "offset"; amount: number; created_at: string; tx: Pick<Tx, "tx_date" | "category" | "note" | "link_id"> | null };
const PAGE = 1000;
const wib = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

const DEMO_ADVS: Adv[] = [
  { id: "d1", tx_id: "d1", kind: "lend", amount: 350_000, created_at: "", tx: { tx_date: todayJakarta(), category: "talangan", note: "Token listrik toko", link_id: "o1" } },
  { id: "d2", tx_id: "d2", kind: "lend", amount: 500_000, created_at: "", tx: { tx_date: todayJakarta(), category: "pinjam_usaha", note: "Isi kas toko", link_id: null } },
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
      .select("id, tx_id, kind, amount, created_at, tx:fin_transactions(tx_date, category, note, link_id)")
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
  const c: Claim = { opening: 0, rows: [], cost: 0, loan: 0, repaid: 0, capital: 0, offset: 0, closing: 0, kasOut: 0, held: null };
  for (const a of advs) {
    const amount = Number(a.amount);
    const date = a.tx?.tx_date ?? wib(a.created_at);
    if (date >= to) continue;
    if (date < from) {
      c.opening += a.kind === "lend" ? amount : -amount;
      continue;
    }
    const kind: ClaimKind = a.kind === "lend" ? (a.tx?.category === "pinjam_usaha" ? "loan" : "cost") : a.kind;
    const out = a.tx?.link_id ? byId.get(a.tx.link_id) : undefined;
    const cat = kind === "loan" ? "Pinjaman ke usaha" : kind === "repay" ? "Sudah diganti" : kind === "capital" ? "Dijadikan modal" : kind === "offset" ? "Dipotong uang usaha yang dipegang" : out ? catInfo(out, cats).label : "Talangan";
    c.rows.push({ id: a.id, tx: a.tx_id ?? null, date, kind, title: a.tx?.note || cat, cat, amount, proof: out?.proof_url ?? null });
    if (kind === "cost") c.cost += amount;
    else if (kind === "loan") c.loan += amount;
    else if (kind === "repay") c.repaid += amount;
    else if (kind === "offset") c.offset += amount;
    else c.capital += amount;
  }
  c.rows.sort((x, y) => x.date.localeCompare(y.date));
  c.closing = c.opening + c.cost + c.loan - c.repaid - c.capital - c.offset;
  c.kasOut = outs.filter((t) => !t.link_id).reduce((n, t) => n + Number(t.amount), 0);
  return c;
}

export type CapitalRow = { id: string; tx: boolean; date: string; kind: "in" | "out" | "ext" | "from_debt"; key: string; who: string; mine: boolean; amount: number; note: string | null; route: string };
export type Capital = { rows: CapitalRow[]; mine: number; total: number; byPerson: { key: string; name: string; mine: boolean; amount: number }[]; /** Pindah dana biasa dari uang pribadi saya: bisa dijadikan modal atau pinjaman. */ moves: { id: string; date: string; amount: number; note: string | null; route: string; pass?: boolean }[] };

/** Catatan modal satu buku: siapa menyetor, siapa mengambil kembali. to = batas akhir (tidak termasuk). */
export async function getCapitalLog(bookId: string, to?: string): Promise<Capital> {
  type Row = { id: string; user_id: string; tx_date: string; kind: string; category: string; amount: number; note: string | null; pocket_id: string | null; to_pocket_id: string | null };
  let txs: Row[] = [];
  let debts: { id: string; user_id: string; amount: number; created_at: string }[] = [];
  let names = new Map<string, string>();
  let uid = "me";
  const pockets = await getPockets();
  if (isDemoMode) {
    const biz = pockets.find((p) => p.book_id === bookId)?.id ?? null, own = pockets.find((p) => !p.book_id)?.id ?? null;
    const base = { user_id: uid, kind: "transfer", pocket_id: own, to_pocket_id: biz };
    txs = [
      { ...base, id: "demo-m1", tx_date: todayJakarta(-3), category: "tambah_modal", amount: 500_000, note: "Modal awal" },
      { ...base, id: "demo-m2", tx_date: todayJakarta(-5), category: "pindah", amount: 200_000, note: null },
    ];
  } else {
    const [supabase, me] = await Promise.all([createClient(), getMe()]);
    uid = me.user?.id ?? "";
    const [{ data: people }, { data: caps }] = await Promise.all([
      supabase.rpc("fin_book_people", { p_book: bookId }),
      supabase.from("fin_advances").select("id, user_id, amount, created_at").eq("book_id", bookId).eq("kind", "capital").order("created_at").limit(PAGE),
    ]);
    names = new Map(((people ?? []) as { user_id: string; full_name: string | null }[]).map((p) => [p.user_id, (p.full_name ?? "Anggota").split(" ")[0]]));
    debts = (caps ?? []) as typeof debts;
    for (let i = 0; ; i += PAGE) {
      const { data, error } = await supabase.from("fin_transactions").select("id, user_id, tx_date, kind, category, amount, note, pocket_id, to_pocket_id").eq("book_id", bookId).in("category", ["tambah_modal", "modal_kembali", "modal", "pindah", "lewat"]).order("tx_date").order("id").range(i, i + PAGE - 1);
      if (error) throw new Error(error.message);
      txs.push(...((data ?? []) as Row[]));
      if ((data ?? []).length < PAGE) break;
    }
  }
  const pk = new Map(pockets.map((p) => [p.id, p]));
  const who = (id: string) => (id === uid ? "Anda" : names.get(id) ?? "Anggota");
  const route = (t: Row) => [t.pocket_id, t.to_pocket_id].filter(Boolean).map((id) => pk.get(id!)?.name ?? "kantong pribadi").join(" → ");
  const rows: CapitalRow[] = [];
  const moves: Capital["moves"] = [];
  for (const t of txs) {
    if (to && t.tx_date >= to) continue;
    const base = { id: t.id, date: t.tx_date, amount: Number(t.amount), note: t.note, route: route(t) };
    if (t.category === "pindah" || t.category === "lewat") {
      const a = pk.get(t.pocket_id ?? ""), b = pk.get(t.to_pocket_id ?? "");
      if (t.user_id === uid && a && b && !a.book_id && b.book_id === bookId) moves.push({ ...base, pass: t.category === "lewat" });
    } else if (t.category === "modal") {
      if (t.kind === "in") rows.push({ ...base, tx: true, kind: "ext", key: "ext", who: "Pihak luar", mine: false });
    } else if (t.kind === "out") rows.push({ ...base, tx: true, kind: "out", key: "ext", who: "Pihak luar", mine: false });
    else if (t.kind === "transfer") rows.push({ ...base, tx: true, key: t.user_id, kind: t.category === "tambah_modal" ? "in" : "out", who: who(t.user_id), mine: t.user_id === uid });
  }
  for (const d of debts) {
    const date = wib(d.created_at);
    if (!to || date < to) rows.push({ id: d.id, tx: false, date, kind: "from_debt", key: d.user_id, who: who(d.user_id), mine: d.user_id === uid, amount: Number(d.amount), note: null, route: "" });
  }
  rows.sort((a, b) => b.date.localeCompare(a.date));
  const per = new Map<string, { key: string; name: string; mine: boolean; amount: number }>();
  for (const r of rows) {
    const p = per.get(r.key) ?? { key: r.key, name: r.who, mine: r.mine, amount: 0 };
    p.amount += r.kind === "out" ? -r.amount : r.amount;
    per.set(r.key, p);
  }
  const byPerson = [...per.values()].filter((p) => p.amount !== 0).sort((a, b) => Number(b.mine) - Number(a.mine) || b.amount - a.amount);
  return { rows, moves: moves.reverse(), byPerson, mine: byPerson.find((p) => p.mine)?.amount ?? 0, total: byPerson.reduce((n, p) => n + p.amount, 0) };
}
