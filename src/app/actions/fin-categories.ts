"use server";

import { CATEGORIES, FUND_CATS, LOCKED_CATS, bookWallet, isCustomKey, type CustomCat, type Wallet } from "@/lib/finance";
import { getBooks, getCustomCats } from "@/lib/finance-server";
import { getLimit } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";

/** Kategori keuangan buatan sendiri (SQL 112). Dipanggil langsung dari lembar Catat dan halaman Atur kategori. */
export type CatResult = { ok?: boolean; error?: string; locked?: boolean; cat?: CustomCat };
type Scope = { book: string | null; wallet: Wallet; kind: "in" | "out" };

const NEED_SQL = "Kategori sendiri aktif setelah SQL 112 dijalankan.";
const COLS = "id, user_id, book_id, wallet, kind, key, label, emoji, hidden, sort";

/** Cek dompet: Pribadi (book null) atau buku yang saya kelola. */
async function checkScope(s: Scope): Promise<{ error?: string; wallet: Wallet; book: string | null }> {
  if (s.kind !== "in" && s.kind !== "out") return { error: "Pilih pemasukan atau pengeluaran.", wallet: "personal", book: null };
  if (!s.book) return { wallet: s.wallet === "business" ? "business" : "personal", book: null };
  const b = (await getBooks()).find((x) => x.id === s.book && x.status === "active");
  if (!b) return { error: "Buku tidak ditemukan.", wallet: "personal", book: null };
  if (b.role === "recorder") return { error: "Hanya pemilik atau pengelola buku yang bisa mengatur kategori.", wallet: "personal", book: null };
  return { wallet: bookWallet(b.kind), book: b.id };
}

const cleanLabel = (v: string) => v.replace(/\s+/g, " ").trim().slice(0, 40);
const cleanEmoji = (v: string) => [...v.trim()].slice(0, 4).join("").slice(0, 16) || null;

export async function addCategory(input: Scope & { label: string; emoji?: string }): Promise<CatResult> {
  if (isDemoMode) return { error: "Mode demo: kategori belum bisa disimpan." };
  const sc = await checkScope(input);
  if (sc.error) return { error: sc.error };
  const label = cleanLabel(String(input.label ?? ""));
  if (!label) return { error: "Isi nama kategorinya dulu." };
  const [all, limit, me] = await Promise.all([getCustomCats(), getLimit("fin_categories"), getMe()]);
  const same = all.filter((r) => (r.book_id ?? null) === sc.book && r.wallet === sc.wallet && r.kind === input.kind);
  const dup = same.find((r) => isCustomKey(r.key) && (r.label ?? "").toLowerCase() === label.toLowerCase());
  const supabase = await createClient();
  // Nama yang sama pernah dibuat lalu disembunyikan: tampilkan lagi saja.
  if (dup && !dup.hidden) return { error: `Kategori "${label}" sudah ada.` };
  if (limit !== null) {
    const used = all.filter((r) => isCustomKey(r.key) && !r.hidden && r.user_id === me.user?.id).length;
    if (used >= limit)
      return {
        locked: true,
        error: limit === 0 ? "Kategori sendiri khusus member Plus." : `Akun Gratis bisa membuat ${limit} kategori sendiri. Sembunyikan yang tidak dipakai, atau upgrade ke Plus untuk kategori tanpa batas.`,
      };
  }
  if (dup) {
    const { data, error } = await supabase.from("fin_categories").update({ hidden: false, emoji: cleanEmoji(input.emoji ?? "") ?? dup.emoji, updated_at: new Date().toISOString() }).eq("id", dup.id).select(COLS).maybeSingle();
    if (error || !data) return { error: error ? NEED_SQL : "Gagal menyimpan kategori." };
    return { ok: true, cat: data as CustomCat };
  }
  const key = `x_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
  const sort = same.reduce((n, r) => Math.max(n, r.sort), 0) + 1;
  const { data, error } = await supabase
    .from("fin_categories")
    .insert({ book_id: sc.book, wallet: sc.wallet, kind: input.kind, key, label, emoji: cleanEmoji(input.emoji ?? "") ?? "🏷️", sort })
    .select(COLS)
    .single();
  if (error) return { error: /fin_categories|relation|schema cache/i.test(error.message) ? NEED_SQL : "Gagal menyimpan kategori. Coba lagi." };
  return { ok: true, cat: data as CustomCat };
}

/** Ganti nama/ikon atau sembunyikan/tampilkan. Kategori bawaan disimpan sebagai baris "perubahan". */
export async function updateCategory(input: Scope & { key: string; label?: string; emoji?: string; hidden?: boolean }): Promise<CatResult> {
  if (isDemoMode) return { error: "Mode demo: kategori belum bisa disimpan." };
  const sc = await checkScope(input);
  if (sc.error) return { error: sc.error };
  const key = String(input.key ?? "");
  if (LOCKED_CATS.has(key)) return { error: "Kategori ini tidak bisa diubah." };
  const builtin = [...CATEGORIES[sc.wallet][input.kind], ...FUND_CATS[input.kind]].some((c) => c.key === key);
  if (!builtin && !isCustomKey(key)) return { error: "Kategori tidak ditemukan." };
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.label !== undefined) {
    const l = cleanLabel(input.label);
    if (!l && !builtin) return { error: "Isi nama kategorinya." };
    patch.label = l || null;
  }
  if (input.emoji !== undefined) patch.emoji = cleanEmoji(input.emoji);
  if (input.hidden !== undefined) patch.hidden = !!input.hidden;
  const supabase = await createClient();
  const all = await getCustomCats();
  const row = all.find((r) => r.key === key && (r.book_id ?? null) === sc.book && r.wallet === sc.wallet && r.kind === input.kind);
  if (row) {
    // Menampilkan lagi kategori sendiri ikut batas paket.
    if (isCustomKey(key) && row.hidden && input.hidden === false) {
      const [limit, me] = await Promise.all([getLimit("fin_categories"), getMe()]);
      const used = all.filter((r) => isCustomKey(r.key) && !r.hidden && r.user_id === me.user?.id).length;
      if (limit !== null && used >= limit) return { locked: true, error: `Akun Gratis bisa memakai ${limit} kategori sendiri. Sembunyikan yang lain dulu, atau upgrade ke Plus.` };
    }
    const { data, error } = await supabase.from("fin_categories").update(patch).eq("id", row.id).select(COLS).maybeSingle();
    if (error || !data) return { error: error ? NEED_SQL : "Anda tidak punya akses mengubah kategori ini." };
    return { ok: true, cat: data as CustomCat };
  }
  if (!builtin) return { error: "Kategori tidak ditemukan." };
  const { data, error } = await supabase
    .from("fin_categories")
    .insert({ book_id: sc.book, wallet: sc.wallet, kind: input.kind, key, label: (patch.label as string | null) ?? null, emoji: (patch.emoji as string | null) ?? null, hidden: !!patch.hidden })
    .select(COLS)
    .single();
  if (error) return { error: /fin_categories|relation|schema cache/i.test(error.message) ? NEED_SQL : "Gagal menyimpan perubahan." };
  return { ok: true, cat: data as CustomCat };
}
