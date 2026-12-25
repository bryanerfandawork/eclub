"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { catList, type BookKind, bookWallet, scopeCats } from "@/lib/finance";
import { getBooks, getCustomCats } from "@/lib/finance-server";
import { normWa } from "@/lib/shop";
import type { FormState } from "./auth";

/**
 * Utang & piutang buku usaha/keluarga/kas (SQL 132). Semua uang & sisa dihitung di database:
 *  - Biaya yang belum dibayar (expense) dan pemasukan yang belum diterima (income) baru masuk laporan saat dibayar.
 *  - Uang pinjaman (loan) bukan biaya/pemasukan; memakai kategori utang_* / piutang_*.
 */
const DEMO: FormState = { error: "Mode demo: belum bisa disimpan." };
const NEED_SQL = "Fitur ini aktif setelah SQL 132 dijalankan.";
const UUID = /^[0-9a-f-]{36}$/;
const money = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/[^\d]/g, "")) || 0;
const str = (f: FormData, k: string, max = 60) => String(f.get(k) ?? "").trim().slice(0, max);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const fail = (m: string): FormState => ({ error: /does not exist|schema cache|Could not find|relation/i.test(m) ? NEED_SQL : m });

function refresh() {
  for (const p of ["/keuangan", "/keuangan/tagihan", "/keuangan/ringkasan", "/keuangan/klaim", "/keuangan/kekayaan", "/keuangan/laporan", "/keuangan/laba-rugi", "/keuangan/kantong", "/bisnis", "/dashboard", "/today", "/pengingat"]) revalidatePath(p);
}

/** Pilihan di formulir → jenis catatan. cat kosong = kategori dipilih sendiri. */
const TYPES: Record<string, { side: "owe" | "lend"; kind: "expense" | "income" | "loan"; cat?: Partial<Record<BookKind, string>> }> = {
  supplier: { side: "owe", kind: "expense", cat: { business: "bahan" } },
  sewa: { side: "owe", kind: "expense", cat: { business: "sewa", family: "tagihan" } },
  tagihan: { side: "owe", kind: "expense" },
  pinjaman: { side: "owe", kind: "loan" },
  pelanggan: { side: "lend", kind: "income", cat: { business: "penjualan" } },
  iuran: { side: "lend", kind: "income", cat: { fund: "iuran" } },
  arisan: { side: "lend", kind: "income", cat: { fund: "arisan_setor" } },
  karyawan: { side: "lend", kind: "loan" },
  meminjamkan: { side: "lend", kind: "loan" },
};
const DEF_NAME: Record<string, string> = { supplier: "Belanja", sewa: "Sewa tempat", tagihan: "Tagihan", pinjaman: "Pinjaman", pelanggan: "Belum dibayar", iuran: "Iuran", arisan: "Setoran arisan", karyawan: "Kasbon", meminjamkan: "Dipinjam" };

export async function addBookDebt(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const book = (await getBooks()).find((b) => b.id === str(f, "book") && b.status === "active" && b.role !== "recorder");
  if (!book) return { error: "Hanya pemilik atau pengelola buku yang bisa mencatat di sini." };
  const type = str(f, "type", 20);
  const t = TYPES[type];
  if (!t) return { error: "Pilih jenisnya dulu." };
  const amount = money(f.get("amount"));
  if (!amount) return { error: "Isi jumlahnya dulu." };
  const party = str(f, "party_name");
  const staff = str(f, "staff", 36);
  if (type === "karyawan" && !party && !UUID.test(staff)) return { error: "Pilih atau tulis nama karyawannya." };
  if (type === "pelanggan" && !party) return { error: "Isi nama pelanggannya." };
  let category = "pinjaman";
  if (t.kind !== "loan") {
    const list = catList(bookWallet(book.kind), t.side === "owe" ? "out" : "in", book.kind, scopeCats(await getCustomCats(), book.id), true);
    const want = str(f, "category", 40) || t.cat?.[book.kind] || "lain";
    category = list.some((c) => c.key === want) ? want : "lain";
  }
  const fresh = t.kind === "loan" && f.get("fresh") === "on";
  const pocket = str(f, "pocket_id", 36);
  if (fresh && !UUID.test(pocket)) return { error: t.side === "owe" ? "Pilih kantong tempat uangnya masuk." : "Pilih kantong asal uangnya." };
  const monthly = f.get("monthly") === "on";
  const dueDay = monthly ? Math.min(31, money(f.get("due_day"))) : 0;
  if (monthly && !dueDay) return { error: "Isi tanggal jatuh tempo tiap bulan." };
  const due = str(f, "due_date", 10);
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_debt_add", {
    p: {
      book: book.id,
      side: t.side,
      kind: t.kind,
      name: (str(f, "name", 80) || `${DEF_NAME[type]}${party ? ` ${party}` : ""}`).slice(0, 80),
      party_type: type === "pinjaman" ? "bank" : type === "meminjamkan" ? "teman" : type,
      party_name: party,
      party_wa: normWa(str(f, "party_wa", 20)) ?? "",
      category,
      amount,
      due_date: !monthly && isDate(due) ? due : "",
      due_day: dueDay || "",
      installment: dueDay ? money(f.get("installment")) || "" : "",
      tenor: dueDay ? Math.min(480, money(f.get("tenor"))) || "" : "",
      staff: type === "karyawan" && UUID.test(staff) ? staff : "",
      note: str(f, "note", 300),
      pocket: fresh ? pocket : "",
    },
  });
  if (error) return fail(error.message);
  refresh();
  return { message: t.kind === "loan" ? "Tersimpan ✓" : t.side === "owe" ? "Tersimpan ✓ Biayanya baru dihitung saat Anda membayar." : "Tersimpan ✓ Pemasukannya baru dihitung saat uangnya diterima." };
}

/** Bayar utang buku / terima piutang buku. Kantong pribadi boleh: otomatis jadi talangan atau uang usaha di pribadi. */
export async function payBookDebt(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const total = money(f.get("amount"));
  const fee = money(f.get("interest"));
  if (!total) return { error: "Isi nominalnya dulu." };
  if (fee >= total) return { error: "Bunga atau biaya harus lebih kecil dari total yang dibayar." };
  const date = str(f, "date", 10);
  const pocket = str(f, "pocket_id", 36);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fin_debt_pay", { p_debt: str(f, "id", 36), p_pocket: UUID.test(pocket) ? pocket : null, p_amount: total - fee, p_fee: fee, p_date: isDate(date) ? date : null });
  if (error) return fail(error.message);
  refresh();
  const order = str(f, "order", 36);
  if (order) revalidatePath(`/bisnis/pesanan/${order}`);
  const left = Number(data ?? 0);
  return { message: left > 0 ? `Tercatat ✓ Sisa ${rp(left)}` : "Lunas! 🎉 Sudah tercatat di Keuangan." };
}

export async function setBookDebtLeft(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const left = money(f.get("value"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_debt_set_left", { p_debt: str(f, "id", 36), p_left: left });
  if (error) return fail(error.message);
  const due = str(f, "due_date", 10);
  const wa = normWa(str(f, "party_wa", 20));
  const { error: e2 } = await supabase.from("fin_book_debts").update({ ...(f.has("due_date") ? { due_date: isDate(due) ? due : null } : {}), ...(f.has("party_wa") ? { party_wa: wa || null } : {}) }).eq("id", str(f, "id", 36));
  if (e2) return fail(e2.message);
  refresh();
  return { message: left ? "Perubahan tersimpan ✓" : "Ditandai lunas ✓" };
}

export async function deleteBookDebt(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("fin_book_debts").delete().eq("id", str(f, "id", 36));
  refresh();
}

/** Pinjaman lama dari Catat ("Pinjaman usaha") dijadikan catatan di sini supaya bisa diberi jatuh tempo. Saldo tidak berubah. */
export async function moveOldLoans(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_debt_from_loans", { p_book: str(f, "book", 36) });
  if (error) return fail(error.message);
  refresh();
  return { message: "Sudah dipindahkan ✓ Sekarang bisa diberi jatuh tempo." };
}
