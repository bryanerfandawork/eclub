"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { CATEGORIES, LINKED_CATS, MOVE, PASS, catList, isPass, scopeCats, TRANSFERS, type Tx, type TxKind, type Wallet } from "@/lib/finance";
import { hourWib, todayJakarta } from "@/lib/format";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { PROVIDERS, type PocketType } from "@/lib/pockets";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getBooks, getCustomCats, getPockets } from "@/lib/finance-server";
import { getCapital } from "@/lib/networth-server";
import { getMe } from "@/lib/me";
import type { FormState } from "./auth";
import { buyInvestmentFromCatat } from "./networth";
import { payDebtFromCatat } from "./debts";
import { addSavingToChallenge, markMoneyChallenge } from "./challenge";

type PK = { id: string; wallet: Wallet; book_id?: string | null };
const SOURCES = ["manual", "scan", "chat"];

// Cepat (20 Des): tidak menunggu halaman digambar ulang di server. Form memanggil router.refresh() sendiri
// lewat { refresh: true } (useActionState dari @/lib/action-state); Simpan semua memanggilnya sekali di akhir.
export async function saveTx(prev: FormState, formData: FormData): Promise<FormState> {
  const r = await saveTxRow(prev, formData);
  // Sejak pukul 17 catatan hari ini dianggap laporan hari itu, sama dengan jam munculnya tantangan "Catat semua pengeluaran".
  if (r?.message && !formData.get("id") && hourWib() >= 17 && [todayJakarta(), ""].includes(String(formData.get("tx_date") ?? ""))) after(markMoneyChallenge);
  return r;
}

async function saveTxRow(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: transaksi belum bisa disimpan." };
  const kind = String(formData.get("kind")) as TxKind;
  const amount = Number(String(formData.get("amount") ?? "").replace(/[^\d]/g, ""));
  if (!amount || amount <= 0) return { error: "Isi nominalnya dulu." };
  const category = String(formData.get("category") ?? "");
  const date = String(formData.get("tx_date") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 200) || null;
  // Catatan panjang (opsional), terpisah dari keterangan singkat "untuk apa" (SQL 091).
  const detail = String(formData.get("detail") ?? "").trim().slice(0, 1000) || null;
  const proof = proofOf(formData);
  const supabase = await createClient();
  const editId = String(formData.get("id") ?? "");
  if (editId) return updateTx(supabase, editId, formData, kind, amount, category, date, note, detail);
  if (kind === "transfer" && category === "tabung") return saveDreamFund(supabase, formData, amount);
  // Beli investasi: pindah bentuk uang ke investasi, bukan pengeluaran (SQL 032).
  if (kind === "out" && category === "aset_beli") return buyInvestmentFromCatat(formData);
  if (kind === "out" && category === "cicilan" && String(formData.get("debt_id") ?? "")) return payDebtFromCatat(formData);
  // Kantong (SQL 022). Sebelum SQL dijalankan, daftar kantong kosong dan transaksi disimpan seperti dulu.
  // Setelah SQL 029 daftar ini juga berisi kantong buku bersama yang boleh saya pakai.
  const [all, books] = await Promise.all([getPockets(), getBooks()]);
  const pockets: PK[] = all;
  const isOwn = (p: PK) => !p.book_id || books.some((b) => b.id === p.book_id && b.mine);
  const manages = (p: PK) => !p.book_id || books.some((b) => b.id === p.book_id && (b.role === "owner" || b.role === "manager"));
  const pick = (id: string, w: Wallet, filter: (p: PK) => boolean = () => true) =>
    pockets.find((p) => p.id === id && p.wallet === w && filter(p)) ?? pockets.find((p) => p.wallet === w && !p.book_id && filter(p)) ?? pockets.find((p) => p.wallet === w && filter(p));
  let row: Record<string, unknown>;
  if (kind === "transfer") {
    if (category === MOVE.key) {
      const from = pockets.find((p) => p.id === String(formData.get("pocket_id")));
      const to = pockets.find((p) => p.id === String(formData.get("to_pocket_id")));
      if (!from || !to || from.id === to.id) return { error: "Pilih kantong asal dan tujuan yang berbeda." };
      const acc = await getAccount();
      // Pindah di dalam buku bersama mengikuti paket pemilik buku. Selain itu khusus Plus.
      const sharedPlus = !!from.book_id && from.book_id === to.book_id && books.some((b) => b.id === from.book_id && b.owner_plus);
      if (acc.plan !== "plus" && !isAdmin(acc.role) && !sharedPlus) return { error: "Pindah antar kantong khusus member Plus." };
      if (from.book_id !== to.book_id && !(manages(from) && manages(to))) return { error: "Hanya pemilik/pengelola yang bisa memindahkan uang antar buku." };
      row = { kind, wallet: from.wallet, to_wallet: to.wallet, pocket_id: from.id, to_pocket_id: to.id, category, amount, note };
    } else {
      const tr = TRANSFERS.find((t) => t.key === category);
      if (!tr) return { error: "Pilih jenis pindah dana." };
      row = { kind, wallet: tr.from, to_wallet: tr.to, category, amount, note };
      // Gaji diri / tambah modal: antara Pribadi saya dan buku usaha yang saya kelola.
      const from = pick(String(formData.get("pocket_id") ?? ""), tr.from, tr.from === "personal" ? isOwn : manages);
      const to = pick(String(formData.get("to_pocket_id") ?? ""), tr.to, tr.to === "personal" ? isOwn : manages);
      if (from && to) Object.assign(row, { pocket_id: from.id, to_pocket_id: to.id });
    }
  } else if (kind === "in" || kind === "out") {
    let wallet = String(formData.get("wallet")) as Wallet;
    const chosen = pockets.find((p) => p.id === String(formData.get("pocket_id") ?? ""));
    if (chosen) wallet = chosen.wallet;
    if (!(wallet in CATEGORIES)) return { error: "Pilih buku." };
    const bookKind = chosen?.book_id ? books.find((b) => b.id === chosen.book_id)?.kind : null;
    if (!catList(wallet, kind, bookKind, scopeCats(await getCustomCats(), chosen?.book_id ?? null), true).some((c) => c.key === category)) return { error: "Pilih kategori." };
    row = { kind, wallet, category, amount, note };
    const p = chosen ?? pick("", wallet, isOwn);
    if (p) row.pocket_id = p.id;
    // Pemasukan buku yang diterima di kantong pribadi = uang usaha di tangan pribadi (SQL 071).
    const payId = isPass(category) ? "" : String(formData.get("pay_personal") ?? "");
    if (kind === "in" && payId && p?.book_id) {
      const personal = pockets.find((x) => x.id === payId && !x.book_id && isOwn(x));
      if (!personal) return { error: "Pilih kantong pribadi tempat uang diterima." };
      const src = String(formData.get("source") ?? "manual");
      const { data: inId, error } = await supabase.rpc("fin_hold_receive", {
        p_personal: personal.id,
        p_pocket: p.id,
        p_amount: amount,
        p_category: category,
        p_note: note,
        p_date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
        p_source: SOURCES.includes(src) ? src : "manual",
      });
      if (error) return { error: /function|schema cache|fin_hold/i.test(error.message) ? "Fitur \"Diterima di uang pribadi\" aktif setelah SQL 071 dijalankan." : error.message };
      if (proof && inId) await supabase.from("fin_transactions").update({ proof_url: proof }).eq("id", String(inId));
      if (detail && inId) await supabase.from("fin_transactions").update({ detail }).eq("id", String(inId));
      return { message: "Tersimpan ✓", refresh: true };
    }
    // Biaya usaha dibayar pakai uang pribadi = talangan (SQL 032).
    if (kind === "out" && payId && p?.book_id) {
      const personal = pockets.find((x) => x.id === payId && !x.book_id && isOwn(x));
      if (!personal) return { error: "Pilih kantong pribadi yang dipakai membayar." };
      const src = String(formData.get("source") ?? "manual");
      const { error } = await supabase.rpc("fin_advance_pay", {
        p_personal: personal.id,
        p_pocket: p.id,
        p_amount: amount,
        p_category: category,
        p_note: note,
        p_date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
        p_source: SOURCES.includes(src) ? src : "manual",
      });
      if (error) return { error: /function|schema cache/i.test(error.message) ? "Fitur talangan aktif setelah SQL 032 dijalankan." : error.message };
      if (proof || detail) {
        // Bukti nota ditempel ke catatan pengeluaran usaha yang baru dibuat.
        const { data: last } = await supabase.from("fin_transactions").select("id").eq("pocket_id", p.id).eq("kind", "out").eq("amount", amount).order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (last && proof) await supabase.from("fin_transactions").update({ proof_url: proof }).eq("id", last.id);
        if (last && detail) await supabase.from("fin_transactions").update({ detail }).eq("id", last.id);
      }
      return { message: "Tersimpan ✓", refresh: true };
    }
  } else return { error: "Jenis transaksi tidak valid." };
  const source = String(formData.get("source") ?? "manual");
  if (SOURCES.includes(source) && source !== "manual" && pockets.some((p) => p.book_id !== undefined)) row.source = source;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) row.tx_date = date;
  // Uang yang keluar dari kantong melebihi saldo bebasnya = memakai uang yang disisihkan untuk mimpi.
  const fromPocket = row.pocket_id ? String(row.pocket_id) : null;
  let overlap = 0;
  let marks: Mark[] = [];
  if (fromPocket && (kind === "out" || kind === "transfer")) {
    marks = await pocketMarks(supabase, fromPocket);
    if (marks.length) {
      const { data: bal } = await supabase.rpc("fin_pocket_balances");
      const balance = Number(((bal ?? []) as { pocket_id: string; balance: number }[]).find((b) => b.pocket_id === fromPocket)?.balance ?? 0);
      const free = balance - marks.reduce((n, m) => n + m.amount, 0);
      overlap = Math.min(amount, Math.max(0, amount - Math.max(0, free)), marks.reduce((n, m) => n + m.amount, 0));
    }
  }
  const mode = String(formData.get("dream_mode") ?? "");
  const pickDream = String(formData.get("dream_pick") ?? "");
  if (overlap > 0 && kind === "out" && !(["for", "other"].includes(mode) && marks.some((m) => m.dream_id === pickDream)))
    return { error: "Uang ini sebagian disisihkan untuk mimpi. Pilih dulu: untuk mimpi tersebut, atau keperluan lain (dan mimpi mana yang dikorbankan)." };
  if (proof) row.proof_url = proof;
  if (detail) row.detail = detail;
  let { data: tx, error } = await supabase.from("fin_transactions").insert(row).select("id").single();
  if (error && detail && /detail/.test(error.message)) {
    // Sebelum SQL 091: simpan tanpa catatan panjang supaya transaksi tidak hilang.
    delete row.detail;
    ({ data: tx, error } = await supabase.from("fin_transactions").insert(row).select("id").single());
  }
  if (error && proof && /proof_url/.test(error.message)) return { error: "Simpan bukti aktif setelah SQL 063 dijalankan. Hapus link bukti dulu untuk menyimpan." };
  if (error) return { error: /kantong|buku/i.test(error.message) ? error.message : "Gagal menyimpan. Pastikan SQL tahap 12 sudah dijalankan." };
  // Uang pribadi ke kas usaha sebagai pinjaman (SQL 114). Hanya untuk tambah modal; pindah antar kantong tetap pindah dana biasa. Gagal = batalkan, jangan diam-diam jadi modal.
  if (kind === "transfer" && category === "tambah_modal" && formData.get("as_loan") === "1" && tx) {
    const { error: e } = await supabase.rpc("fin_transfer_to_loan", { p_tx: tx.id });
    if (e) {
      await supabase.from("fin_transactions").delete().eq("id", tx.id);
      return { error: /function|schema cache/i.test(e.message) ? "Pilihan pinjaman aktif setelah SQL 114 dijalankan. Belum ada yang tersimpan." : e.message };
    }
  }
  if (overlap > 0 && fromPocket) {
    if (kind === "out") await consumeMarks(supabase, fromPocket, marks, overlap, pickDream, mode === "for", tx?.id ?? null);
    else if (row.to_pocket_id) {
      // Pindah dana: tanda mimpi ikut pindah ke kantong tujuan.
      let left = overlap;
      for (const m of marks) {
        const take = Math.min(m.amount, left);
        if (take <= 0) break;
        await supabase.from("fin_dream_funds").insert([
          { dream_id: m.dream_id, pocket_id: fromPocket, amount: -take, kind: "release", tx_id: tx?.id ?? null },
          { dream_id: m.dream_id, pocket_id: String(row.to_pocket_id), amount: take, kind: "release", tx_id: tx?.id ?? null },
        ]);
        left -= take;
      }
    }
  }
  return { message: "Tersimpan ✓", refresh: true };
}

/** SQL 115 belum dijalankan, atau pesan jelas dari fungsinya. */
const editError = (m: string) => (/function|schema cache/i.test(m) ? "Ubah pindah dana & talangan aktif setelah SQL 115 dijalankan. Belum ada yang berubah." : m);

/** Ubah catatan dari Riwayat (Ridha, 22 Des 2026: semua jenis catatan bisa diubah). Pindah dana & talangan lewat SQL 115 supaya hutangnya ikut benar. */
async function updateTx(supabase: Sb, id: string, formData: FormData, kind: TxKind, amount: number, category: string, date: string, note: string | null, detail: string | null = null): Promise<FormState> {
  const { data: old } = await supabase.from("fin_transactions").select("*").eq("id", id).maybeSingle();
  const cur = old as Tx | null;
  if (!cur) return { error: "Transaksi tidak ditemukan atau Anda tidak punya akses." };
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  // Isian yang tidak dikirim formulir tetap memakai nilai lama.
  const newDetail = formData.has("detail") ? detail : (cur.detail ?? null);
  const all = await getPockets();
  const chosen = all.find((p) => p.id === String(formData.get("pocket_id") ?? ""));

  // Pindah dana, modal, pinjaman, pengembalian, setoran.
  if (cur.kind === "transfer" && cur.category === "modal_kembali") {
    const from = all.find((p) => p.id === String(formData.get("pocket_id") ?? ""));
    const to = all.find((p) => p.id === String(formData.get("to_pocket_id") ?? ""));
    const { data: me } = await supabase.auth.getUser();
    if (cur.user_id !== me.user?.id) return { error: "Hanya yang mencatat yang bisa mengubah catatan ini." };
    if (!from?.book_id || from.book_id !== cur.book_id || !to || to.book_id || to.own === false || to.wallet !== "personal") return { error: "Modal dikembalikan dari kantong usaha yang sama ke kantong pribadi Anda." };
    const left = ((await getCapital()).get(from.book_id) ?? 0) + Number(cur.amount);
    if (amount > left) return { error: `Melebihi modal Anda di usaha ini (Rp${left.toLocaleString("id-ID")}).` };
    const row: Record<string, unknown> = { amount, note, pocket_id: from.id, to_pocket_id: to.id };
    if (day) row.tx_date = day;
    if (formData.has("detail")) row.detail = detail;
    const { data: done, error } = await supabase.from("fin_transactions").update(row).eq("id", id).select("id");
    return error || !done?.length ? { error: "Gagal menyimpan perubahan." } : { message: "Tersimpan ✓", refresh: true };
  }
  if (cur.kind === "transfer" && !cur.link_id) {
    const { error } = await supabase.rpc("fin_tx_edit_move", {
      p_tx: id,
      p_amount: amount,
      p_date: day,
      p_note: note,
      p_detail: newDetail,
      p_from: String(formData.get("pocket_id") ?? "") || null,
      p_to: String(formData.get("to_pocket_id") ?? "") || null,
      p_loan: cur.category !== "pindah" && formData.get("as_loan") === "1",
    });
    return error ? { error: editError(error.message) } : { message: "Tersimpan ✓", refresh: true };
  }

  // Terhubung ke investasi/tagihan: nominal & kategorinya diatur di halamannya, sisanya boleh diubah di sini.
  if (LINKED_CATS.includes(cur.category)) {
    const row: Record<string, unknown> = { note };
    if (formData.has("detail")) row.detail = detail;
    if (day) row.tx_date = day;
    if (chosen && !chosen.book_id && chosen.wallet === cur.wallet) row.pocket_id = chosen.id;
    if (formData.has("proof_url")) row.proof_url = proofOf(formData);
    const { data: done, error } = await supabase.from("fin_transactions").update(row).eq("id", id).select("id");
    if (error || !done?.length) return { error: "Gagal menyimpan perubahan." };
    return { message: "Tersimpan ✓", refresh: true };
  }

  if (kind !== "in" && kind !== "out") return { error: "Jenis catatan ini tidak bisa diganti menjadi pindah dana." };
  let wallet = String(formData.get("wallet")) as Wallet;
  if (chosen) wallet = chosen.wallet;
  if (!(wallet in CATEGORIES)) return { error: "Pilih buku." };
  const books = await getBooks();
  const bookKind = chosen?.book_id ? books.find((b) => b.id === chosen.book_id)?.kind : null;
  // Kategori khusus (penyesuaian saldo, saldo awal hasil ringkasan) tidak ada di daftar pilihan, tetapi tetap boleh dipertahankan.
  const same = category === cur.category && kind === cur.kind;
  if (!same && !catList(wallet, kind, bookKind, scopeCats(await getCustomCats(), chosen?.book_id ?? null), true).some((c) => c.key === category)) return { error: "Pilih kategori." };

  // Berpasangan dengan kantong pribadi (talangan / uang usaha di pribadi), atau baru akan dipasangkan.
  const personal = String(formData.get("pay_personal") ?? "") || null;
  if (isPass(category) && personal) return { error: "Uang lewat dicatat langsung di kantong tempat uangnya berada. Pilih kantongnya dulu." };
  if (cur.link_id || personal) {
    const mainId = cur.kind === "transfer" ? cur.link_id : id;
    const { error } = await supabase.rpc("fin_tx_edit_pair", {
      p_tx: mainId,
      p_kind: kind,
      p_amount: amount,
      p_category: category,
      p_date: day,
      p_note: note,
      p_detail: newDetail,
      p_pocket: chosen?.id ?? cur.pocket_id ?? null,
      p_personal: personal,
    });
    if (error) return { error: editError(error.message) };
    if (formData.has("proof_url")) {
      const { error: e } = await supabase.from("fin_transactions").update({ proof_url: proofOf(formData) }).eq("id", mainId);
      if (e) return { error: "Perubahan tersimpan, tetapi buktinya gagal disimpan. Coba lampirkan lagi." };
    }
    return { message: "Tersimpan ✓", refresh: true };
  }

  const row: Record<string, unknown> = { kind, wallet, category, amount, note, to_wallet: null, to_pocket_id: null };
  if (chosen) row.pocket_id = chosen.id;
  if (day) row.tx_date = day;
  if (formData.has("proof_url")) row.proof_url = proofOf(formData);
  if (formData.has("detail")) row.detail = detail;
  let { data: done, error } = await supabase.from("fin_transactions").update(row).eq("id", id).select("id");
  if (error && formData.has("detail") && /detail/.test(error.message)) {
    delete row.detail;
    ({ data: done, error } = await supabase.from("fin_transactions").update(row).eq("id", id).select("id"));
  }
  if (error && /proof_url/.test(error.message)) return { error: "Simpan bukti aktif setelah SQL 063 dijalankan." };
  if (!error && !done?.length) return { error: "Anda tidak punya akses untuk mengubah catatan ini." };
  if (error) return { error: /kantong|buku/i.test(error.message) ? error.message : "Gagal menyimpan perubahan. Hanya pencatat atau pengelola buku yang bisa mengubah." };
  return { message: "Tersimpan ✓", refresh: true };
}

/** Link bukti/nota (Google Drive atau link lain). Hanya https, maks 500 huruf. */
function proofOf(f: FormData): string | null {
  const v = String(f.get("proof_url") ?? "").trim();
  return /^https:\/\/\S+$/.test(v) && v.length <= 500 ? v : null;
}

/** Tempel / ganti / hapus bukti di satu catatan (dari Riwayat). Semua jenis catatan boleh, termasuk talangan. */
export async function setTxProof(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: belum bisa disimpan." };
  const id = String(formData.get("id") ?? "");
  const raw = String(formData.get("proof_url") ?? "").trim();
  const proof = proofOf(formData);
  if (raw && !proof) return { error: "Link harus diawali https://" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("fin_transactions").update({ proof_url: proof }).eq("id", id).select("id");
  if (error) return { error: /proof_url/.test(error.message) ? "Simpan bukti aktif setelah SQL 063 dijalankan." : "Gagal menyimpan bukti." };
  if (!data?.length) return { error: "Anda tidak punya akses untuk mengubah catatan ini." };
  revalidateFin();
  return { message: proof ? "Bukti tersimpan ✓" : "Bukti dihapus" };
}

type Mark = { dream_id: string; amount: number };
type Sb = Awaited<ReturnType<typeof createClient>>;

async function pocketMarks(supabase: Sb, pocketId: string): Promise<Mark[]> {
  const { data, error } = await supabase.from("fin_dream_funds").select("dream_id, amount").eq("pocket_id", pocketId);
  if (error) return [];
  const m = new Map<string, number>();
  for (const r of data ?? []) m.set(r.dream_id as string, (m.get(r.dream_id as string) ?? 0) + Number(r.amount));
  return [...m.entries()].filter(([, a]) => a > 0).map(([dream_id, amount]) => ({ dream_id, amount }));
}

/** Kurangi tanda mimpi. Bukan untuk mimpi itu = dikorbankan: tabungan mimpinya berkurang (sisa target bertambah). */
async function consumeMarks(supabase: Sb, pocketId: string, marks: Mark[], overlap: number, first: string, forDream: boolean, txId: string | null) {
  const order = [...marks].sort((a, b) => (a.dream_id === first ? -1 : b.dream_id === first ? 1 : 0));
  let left = overlap;
  for (const m of order) {
    const take = Math.min(m.amount, left);
    if (take <= 0) break;
    const sacrifice = !(forDream && m.dream_id === first);
    await supabase.from("fin_dream_funds").insert({ dream_id: m.dream_id, pocket_id: pocketId, amount: -take, kind: sacrifice ? "sacrifice" : "use", tx_id: txId });
    if (sacrifice) {
      const { data: d } = await supabase.from("dreams").select("saved_amount").eq("id", m.dream_id).maybeSingle();
      if (d) await supabase.from("dreams").update({ saved_amount: Math.max(0, Number(d.saved_amount) - take) }).eq("id", m.dream_id);
    }
    left -= take;
  }
}

/** Tabung untuk mimpi: tandai uang di kantong untuk mimpi tertentu (tabungan mimpi ikut bertambah). */
async function saveDreamFund(supabase: Sb, formData: FormData, amount: number): Promise<FormState> {
  const dreamId = String(formData.get("dream_id") ?? "");
  const toId = String(formData.get("to_pocket_id") ?? "");
  const fromId = String(formData.get("pocket_id") ?? "") || toId;
  // Tabungan mimpi hanya di kantong milik sendiri (pribadi atau buku yang saya miliki).
  const pk = (await getPockets()).filter((p) => p.own !== false && !p.tracked_only);
  if (!pk.length) return { error: "Fitur ini aktif setelah SQL 022 dan 023 dijalankan." };
  const to = pk.find((p) => p.id === toId);
  const from = pk.find((p) => p.id === fromId);
  if (!to || !from) return { error: "Pilih kantong tempat tabungan disimpan." };
  const { data: dream } = await supabase.from("dreams").select("id, saved_amount").eq("id", dreamId).maybeSingle();
  if (!dream) return { error: "Pilih mimpi yang ingin ditabung." };
  // Tidak boleh menyisihkan lebih dari saldo bebas kantong asal.
  const { data: bal } = await supabase.rpc("fin_pocket_balances");
  const balance = Number(((bal ?? []) as { pocket_id: string; balance: number }[]).find((b) => b.pocket_id === from.id)?.balance ?? 0);
  const marks = await pocketMarks(supabase, from.id);
  const free = balance - marks.reduce((n, m) => n + m.amount, 0);
  if (amount > free) return { error: `Saldo bebas di kantong ini hanya Rp${Math.max(0, free).toLocaleString("id-ID")}. Catat pemasukan dulu, atau kurangi nominalnya.` };
  let txId: string | null = null;
  if (from.id !== to.id) {
    const acc = await getAccount();
    if (acc.plan !== "plus" && !isAdmin(acc.role)) return { error: "Memindahkan ke kantong lain khusus member Plus. Pilih kantong yang sama untuk menyisihkan uangnya." };
    const { data: tx, error } = await supabase
      .from("fin_transactions")
      .insert({ kind: "transfer", wallet: from.wallet, to_wallet: to.wallet, pocket_id: from.id, to_pocket_id: to.id, category: MOVE.key, amount, note: "Tabung untuk mimpi" })
      .select("id")
      .single();
    if (error) return { error: "Gagal memindahkan uang. Coba lagi." };
    txId = tx?.id ?? null;
  }
  const { error } = await supabase.from("fin_dream_funds").insert({ dream_id: dream.id, pocket_id: to.id, amount, kind: "save", tx_id: txId });
  if (error) return { error: "Gagal menyimpan. Pastikan SQL 023 sudah dijalankan." };
  await supabase.from("dreams").update({ saved_amount: Number(dream.saved_amount) + amount }).eq("id", dream.id);
  await addSavingToChallenge(amount);
  revalidateFin();
  revalidatePath("/goals");
  revalidatePath(`/goals/${dream.id}`);
  return { message: "Tersimpan ✓" };
}

const need157 = (m: string) => (/could not find the function|schema cache/i.test(m) ? "Fitur ini aktif setelah SQL 157 dijalankan." : m);

/** Cocokkan saldo kantong dengan saldo asli (SQL 157). Selisihnya jadi satu catatan yang bisa dihapus lagi dari Riwayat. */
export async function matchPocket(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: belum bisa disimpan." };
  const raw = String(formData.get("real") ?? "").replace(/[^\d]/g, "");
  if (!raw) return { error: "Isi saldo asli Anda dulu. Kalau kosong, tulis 0." };
  const how = String(formData.get("how") ?? "") === "opening" ? "opening" : "adjust";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fin_pocket_match", { p_pocket: String(formData.get("pocket_id") ?? ""), p_real: Number(raw), p_how: how });
  if (error) return { error: need157(error.message) };
  revalidateFin();
  revalidatePath("/keuangan/cocokkan");
  return { message: Number(data) ? "Saldo sudah sama dengan aslinya ✓" : "Saldo sudah cocok ✓", refresh: true };
}

/** Sisa uang lewat ternyata bagian saya: menjadi pemasukan biasa, saldo tetap (SQL 157). */
export async function keepPass(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: belum bisa disimpan." };
  const amount = Number(String(formData.get("amount") ?? "").replace(/[^\d]/g, ""));
  if (!amount) return { error: "Isi nominalnya dulu." };
  const bookId = String(formData.get("book_id") ?? "") || null;
  const book = bookId ? (await getBooks()).find((b) => b.id === bookId) : null;
  if (bookId && !book) return { error: "Buku tidak ditemukan." };
  const category = String(formData.get("category") ?? "");
  if (category === PASS || category === "saldo_awal" || !catList(book?.kind === "business" ? "business" : "personal", "in", book?.kind, scopeCats(await getCustomCats(), bookId), true).some((c) => c.key === category)) return { error: "Pilih jenis pemasukannya." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_pass_keep", { p_book: bookId, p_amount: amount, p_category: category });
  if (error) return { error: need157(error.message) };
  revalidateFin();
  return { message: "Sudah dicatat sebagai pemasukan Anda ✓", refresh: true };
}

export async function deleteTx(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  const id = String(formData.get("id"));
  // Catatan berpasangan (talangan): hapus keduanya supaya saldo & sisa talangan tetap benar.
  const { data } = await supabase.from("fin_transactions").select("link_id, category, pocket_id").eq("id", id).maybeSingle();
  const tx = data as { link_id?: string | null; category: string; pocket_id: string | null } | null;
  const link = tx?.link_id;
  // Catatan hasil Cocokkan saldo dihapus = kantongnya tidak lagi dianggap cocok (SQL 157).
  if (tx?.pocket_id && ["saldo_awal", "penyesuaian"].includes(tx.category)) await supabase.from("fin_pockets").update({ checked_at: null }).eq("id", tx.pocket_id);
  await supabase.from("fin_transactions").delete().eq("id", id);
  if (link) await supabase.from("fin_transactions").delete().eq("id", link);
  revalidateFin();
  revalidatePath("/keuangan/kekayaan");
}

function revalidateFin() {
  for (const p of ["/keuangan", "/keuangan/klaim", "/keuangan/ringkasan", "/keuangan/kekayaan", "/keuangan/tagihan", "/keuangan/kantong", "/keuangan/buku", "/dashboard", "/today"]) revalidatePath(p);
}

function pocketFields(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 40);
  const provider = String(formData.get("provider") ?? "") || null;
  const prov = PROVIDERS.find((p) => p.key === provider);
  let type = String(formData.get("type") ?? "cash") as PocketType;
  if (prov) type = prov.type;
  if (!["cash", "bank", "ewallet", "other"].includes(type)) type = "cash";
  return { name: name || prov?.label || "", type, provider: prov ? prov.key : null };
}

export async function addPocket(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: kantong belum bisa disimpan." };
  const f = pocketFields(formData);
  const bookId = String(formData.get("book_id") ?? "");
  if (!f.name) return { error: "Beri nama kantong, misal: Uang tunai, BCA, GoPay." };
  const supabase = await createClient();
  if (bookId) {
    const book = (await getBooks()).find((b) => b.id === bookId && b.status === "active");
    if (!book || (book.role !== "owner" && book.role !== "manager")) return { error: "Hanya pemilik/pengelola yang bisa menambah kantong di buku ini." };
    if (!book.mine && !book.owner_plus) return { error: "Paket Plus pemilik buku sudah berakhir, jadi kantong baru belum bisa ditambah." };
    if (book.mine && (await overLimit(supabase))) return { error: LIMIT_MSG(await getLimit("fin_pockets")) };
    const tracked = formData.get("tracked_only") === "1";
    const { error } = await supabase.from("fin_pockets").insert({ ...f, wallet: book.kind === "business" ? "business" : "personal", book_id: book.id, ...(tracked ? { tracked_only: true } : {}) });
    if (error && tracked && /tracked_only/.test(error.message)) return { error: NEED_114 };
    if (error) return { error: "Gagal menyimpan. Pastikan SQL 029 sudah dijalankan." };
  } else {
    const wallet = String(formData.get("wallet") ?? "personal") as Wallet;
    if (wallet !== "personal" && wallet !== "business") return { error: "Pilih pribadi atau usaha." };
    if (await overLimit(supabase)) return { error: LIMIT_MSG(await getLimit("fin_pockets")) };
    const { error } = await supabase.from("fin_pockets").insert({ ...f, wallet });
    if (error) return { error: "Gagal menyimpan. Pastikan SQL 022 sudah dijalankan." };
  }
  revalidateFin();
  return { message: "Kantong ditambahkan ✓" };
}

const NEED_114 = "Pilihan \"hanya dicatat\" aktif setelah SQL 114 dijalankan.";
const LIMIT_MSG = (limit: number | null) =>
  `Paket gratis punya ${limit} kantong (1 pribadi + 1 usaha). Anda bisa mengganti nama/jenis kantong yang ada, atau upgrade ke Plus untuk kantong tanpa batas.`;

/** Batas kantong dihitung dari kantong atas nama saya (pribadi + buku milik saya). */
async function overLimit(supabase: Sb) {
  const limit = await getLimit("fin_pockets");
  if (limit === null) return false;
  const me = await getMe();
  const { count } = await supabase.from("fin_pockets").select("id", { count: "exact", head: true }).eq("archived", false).eq("user_id", me.user?.id ?? "");
  return (count ?? 0) >= limit;
}

export async function updatePocket(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: kantong belum bisa disimpan." };
  const f = pocketFields(formData);
  if (!f.name) return { error: "Nama kantong wajib diisi." };
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const p = (await getPockets()).find((x) => x.id === id);
  const tracked = formData.get("tracked_only") === "1";
  const change = !!p?.book_id && formData.has("tracked_only") && tracked !== !!p.tracked_only;
  if (change && tracked && (p.earmarks ?? []).some((e) => e.amount > 0)) return { error: "Kantong ini masih menyimpan tabungan mimpi. Pindahkan dulu tabungannya." };
  const { error } = await supabase.from("fin_pockets").update({ ...f, ...(change ? { tracked_only: tracked } : {}) }).eq("id", id);
  if (error && change && /tracked_only/.test(error.message)) return { error: NEED_114 };
  if (error) return { error: "Gagal menyimpan." };
  revalidateFin();
  return { message: "Tersimpan ✓" };
}

export async function archivePocket(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  const id = String(formData.get("id"));
  // Kantong terakhir di dompet itu tidak boleh diarsipkan.
  const p = (await getPockets()).find((x) => x.id === id);
  if (!p) return;
  const same = (await getPockets()).filter((x) => (x.book_id ?? null) === (p.book_id ?? null) && x.wallet === p.wallet && (p.book_id || x.own !== false));
  const count = same.length;
  if (count <= 1) return;
  // Saldo harus nol dulu (pindahkan isinya), supaya uang tidak "hilang" dari saldo dompet.
  const { data: bal } = await supabase.rpc("fin_pocket_balances");
  if (Number(((bal ?? []) as { pocket_id: string; balance: number }[]).find((b) => b.pocket_id === id)?.balance ?? 0) !== 0) return;
  await supabase.from("fin_pockets").update({ archived: true }).eq("id", id);
  revalidateFin();
}

/** Laporan keuangan harian: "Hari ini tidak ada transaksi". */
export async function markNoTx(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  if (formData.get("undo") === "1") await supabase.from("fin_checks").delete().eq("check_date", todayJakarta());
  else {
    await supabase.from("fin_checks").upsert({ check_date: todayJakarta() }, { onConflict: "user_id,check_date" });
    await markMoneyChallenge();
  }
  revalidateFin();
}
