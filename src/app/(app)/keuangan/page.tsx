import Link from "next/link";
import { AskAi } from "@/components/ai/ask-ai";
import { BarChart3, ChevronDown, ChevronLeft, ChevronRight, Download, Lock, Plus, Settings2, ShieldCheck, Users } from "lucide-react";
import { PocketBadge } from "@/components/finance/pocket-badge";
import { getAccount, getLimit, getSettings, isAdmin } from "@/lib/plans";
import { assistantConfig } from "@/lib/assistant-config";
import { compactRupiah } from "@/lib/format";
import { markNoTx } from "@/app/actions/finance";
import { respondBook } from "@/app/actions/finance-books";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import { getMe } from "@/lib/me";
import { AutoCatat } from "@/components/finance/auto-catat";
import { CatatButton, QuickAdd, type QuickPreset } from "@/components/finance/quick-add";
import { NetCard } from "@/components/finance/net-card";
import { MoneyMenu, type MenuItem } from "@/components/finance/money-menu";
import { MixedMoney, MoneyFold, PeopleList } from "@/components/finance/own-money";
import { HashOpen } from "@/components/hash-open";
import { TxRow } from "@/components/finance/tx-row";
import { PageHeader } from "@/components/ui";
import { Part } from "@/components/part";
import { warm } from "@/lib/warm";
import { BOOK_EMOJI, ROLE_LABEL, isAdvance, isEntrusted, isHold, LINKED_CATS, catInfo, scopeCats, setEffect, setSummary, WALLET_LABEL, bookWallet, type Book, type Tx, type Wallet } from "@/lib/finance";
import { getCustomCats, getFinToday, getFinance, getMonthly, getTxMonths, getViewTxs } from "@/lib/finance-server";
import { getDreams } from "@/lib/data";
import { getAdvances, getBookAdvances, getBookHolds, getDueSoon, getHolds, getNetView } from "@/lib/networth-server";
import { partsText } from "@/lib/advance-split";
import { getProjectDue } from "@/lib/project-money-server";
import { getPendingMoney, getRecentMoney } from "@/lib/ws-money-server";
import { MoneyApprovals, WaitingMoney } from "@/components/finance/money-approvals";
import { AdvanceActions, HoldActions } from "./kekayaan/client";
import { earmarked, heldBalance, pocketName, trackedBalance } from "@/lib/pockets";
import { rupiah, todayJakarta } from "@/lib/format";

export const metadata = { title: "Keuangan" };

function shift(month: string, d: number) {
  const [y, m] = month.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}
function monthName(month: string) {
  return new Date(month + "-01T00:00:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}
function dayLabel(iso: string) {
  if (iso === todayJakarta()) return "Hari ini";
  if (iso === todayJakarta(-1)) return "Kemarin";
  return new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" });
}

type View = { key: string; label: string; emoji: string; wallet: Wallet; ids: string[]; balance: number; book: Book | null };

/** Grafik 6 bulan ada di dalam lipatan dan membaca banyak catatan, jadi dimuat menyusul supaya saldo cepat tampil. */
async function SixMonths({ ids }: { ids: string[] }) {
  const monthly = await getMonthly(ids);
  const maxM = Math.max(1, ...monthly.flatMap((x) => [x.income, x.expense]));
  return (
    <>
      <div className="mt-4 flex h-32 items-end gap-2">
        {monthly.map((x) => (
          <div key={x.month} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-24 w-full items-end justify-center gap-0.5">
              <span className="w-1/3 rounded-t bg-success/70" style={{ height: `${Math.max(2, (x.income / maxM) * 100)}%` }} title={`Masuk ${rupiah(x.income)}`} />
              <span className="w-1/3 rounded-t bg-brand/70" style={{ height: `${Math.max(2, (x.expense / maxM) * 100)}%` }} title={`Keluar ${rupiah(x.expense)}`} />
            </div>
            <span className="text-[10px] text-muted">{new Date(x.month + "-01T00:00:00").toLocaleDateString("id-ID", { month: "short" })}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 flex gap-3 text-[11px] text-muted">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-success/70" /> Masuk</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand/70" /> Keluar</span>
        <span className="ml-auto">Rata-rata sisa {compactRupiah(Math.round(monthly.reduce((n, x) => n + x.income - x.expense, 0) / Math.max(1, monthly.length)))}/bln</span>
      </p>
    </>
  );
}

export default async function KeuanganPage({ searchParams }: { searchParams: Promise<{ w?: string; m?: string; b?: string; k?: string; catat?: string }> }) {
  const sp = await searchParams;
  const thisMonth = todayJakarta().slice(0, 7);
  warm(() => getHolds(), () => getCustomCats(), () => getSettings());
  const month = /^\d{4}-\d{2}$/.test(sp.m ?? "") && sp.m! <= thisMonth ? sp.m! : thisMonth;
  const [{ hasAny, pockets, books: allBooks }, acc, dreams, me, adv, projectDue, dueSoon, pending, recentMoney, finToday] = await Promise.all([getFinance(month), getAccount(), getDreams(), isDemoMode ? Promise.resolve({ user: null, row: null }) : getMe(), getAdvances(), getProjectDue(), getDueSoon(7), getPendingMoney(), getRecentMoney(), getFinToday()]);
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const books = allBooks.filter((b) => b.status === "active");
  const invites = allBooks.filter((b) => b.status === "invited");
  const sum = (ids: string[]) => heldBalance(pockets.filter((p) => ids.includes(p.id)));
  // Dompet yang bisa dibuka: Pribadi + buku usaha/keluarga (SQL 029). Sebelum itu: Pribadi & Usaha.
  const views: View[] = books.length
    ? [
        { key: "", label: "Pribadi", emoji: "🙂", wallet: "personal" as Wallet, ids: pockets.filter((p) => !p.book_id && p.own !== false).map((p) => p.id), book: null },
        ...books.map((b) => ({ key: b.id, label: b.name, emoji: BOOK_EMOJI[b.kind], wallet: bookWallet(b.kind), ids: pockets.filter((p) => p.book_id === b.id).map((p) => p.id), book: b })),
      ].map((v) => ({ ...v, balance: sum(v.ids) }))
    : (["personal", "business"] as Wallet[]).map((w) => {
        const ids = pockets.filter((p) => p.wallet === w).map((p) => p.id);
        return { key: w, label: WALLET_LABEL[w], emoji: w === "personal" ? "🙂" : "🏪", wallet: w, ids, balance: sum(ids), book: null };
      });
  const wanted = sp.b ?? (sp.w === "business" ? (books.length ? (books.find((b) => b.kind === "business" && b.mine) ?? books.find((b) => b.kind === "business"))?.id : "business") : undefined);
  const view = views.find((v) => v.key === wanted) ?? views[0];
  const w = view.wallet;
  const book = view.book;
  const set = new Set(view.ids);
  const [txs, txMonths, customAll] = await Promise.all([getViewTxs(month, view.ids.join(",")), getTxMonths(sp.k && view.ids.includes(sp.k) ? [sp.k] : view.ids), getCustomCats()]);
  // Kategori sendiri untuk dompet yang sedang dibuka (SQL 112).
  const customCats = scopeCats(customAll, book ? book.id : null);
  const shortMonth = (m: string) => new Date(m + "-01T00:00:00").toLocaleDateString("id-ID", { month: "short", year: "2-digit" });
  const myPockets = pockets.filter((p) => set.has(p.id));
  const pname = (id?: string | null) => pockets.find((p) => p.id === id)?.name;
  // Saring Riwayat ke satu kantong (Ridha, 22 Des 2026). Ringkasan bulan & grafik tetap seluruh dompet.
  const only = myPockets.find((p) => p.id === sp.k) ?? null;
  const rowSet = only ? new Set([only.id]) : set;
  const mine = only ? txs.filter((t) => t.pocket_id === only.id || t.to_pocket_id === only.id) : txs;
  const flow = mine.reduce((a, t) => { const v = setEffect(t, rowSet); return v > 0 ? { ...a, in: a.in + v } : { ...a, out: a.out - v }; }, { in: 0, out: 0 });
  const s = setSummary(txs, set);
  const net = s.income - s.expense;
  const paidSelf = txs.some((t) => t.kind === "transfer" && t.category === "gaji_diri");
  const canManage = !book || book.role !== "recorder";
  const href = (q: { b?: string; m?: string; k?: string }) => {
    const k = q.b ?? view.key;
    const m = q.m ?? month;
    // Pilihan kantong ikut saat ganti bulan, hilang saat ganti dompet.
    const only1 = q.k ?? (q.b === undefined ? (only?.id ?? "") : "");
    const qs = [k ? (books.length ? `b=${k}` : `w=${k}`) : "", m !== thisMonth ? `m=${m}` : "", only1 ? `k=${only1}` : ""].filter(Boolean).join("&");
    return `/keuangan${qs ? `?${qs}` : ""}`;
  };
  // Siapa yang mencatat (buku bersama).
  let people = new Map<string, string>();
  if (book && book.members > 1 && !isDemoMode) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("fin_book_people", { p_book: book.id });
    people = new Map(((data ?? []) as { user_id: string; full_name: string | null }[]).map((r) => [r.user_id, (r.full_name ?? "Anggota").split(" ")[0]]));
  }
  const who = (t: Tx) => (book && t.user_id && t.user_id !== me.user?.id ? people.get(t.user_id) : null);

  // Catatan berpasangan (talangan / uang usaha di pribadi): formulir Ubah memakai catatan utamanya + kantong pribadinya.
  const byId = new Map(txs.map((t) => [t.id, t]));
  const missing = txs.filter((t) => t.link_id && !byId.has(t.link_id)).map((t) => t.link_id!);
  if (missing.length && !isDemoMode) {
    const supabase = await createClient();
    const { data } = await supabase.from("fin_transactions").select("*").in("id", missing);
    for (const t of (data ?? []) as Tx[]) byId.set(t.id, { ...t, amount: Number(t.amount) });
  }
  const seen = new Set(pockets.map((p) => p.id));
  const editOf = (t: Tx): QuickPreset | null => {
    const own = isDemoMode || t.user_id === me.user?.id;
    if (!canManage && !own) return null;
    const pair = t.link_id ? byId.get(t.link_id) : undefined;
    if (t.link_id && (!own || !pair)) return null;
    const main = t.kind === "transfer" && pair ? pair : t;
    const move = pair ? (t.kind === "transfer" ? t : pair) : null;
    const bookId = pockets.find((p) => p.id === main.pocket_id)?.book_id ?? main.book_id ?? null;
    // Talangan / uang usaha di pribadi hanya bisa diatur pemilik & pengelola buku.
    if (pair && !["owner", "manager"].includes(books.find((b) => b.id === bookId)?.role ?? "")) return null;
    const base = { edit: main.id, kind: main.kind, wallet: main.wallet, book: books.length ? (bookId ?? "") : main.wallet, category: main.category, amount: Number(main.amount), pocket_id: main.pocket_id ?? null, date: main.tx_date, note: main.note ?? "", detail: main.detail ?? null, proof_url: main.proof_url ?? null };
    if (main.kind === "transfer") {
      // Pindah dana yang menyentuh kantong pribadi orang lain, atau pinjaman orang lain: hanya pencatatnya.
      if (!own && (isAdvance(main.category) || isHold(main.category) || !seen.has(main.pocket_id ?? "") || !seen.has(main.to_pocket_id ?? ""))) return null;
      return { ...base, to_pocket_id: main.to_pocket_id ?? null };
    }
    if (LINKED_CATS.includes(main.category)) return { ...base, locked: true };
    return { ...base, mine: own, pay_personal: move ? ((move.category === "talangan" ? move.pocket_id : move.to_pocket_id) ?? null) : null };
  };

  const bookAdv = book && canManage ? await getBookAdvances(book.id) : [];
  const [bookHeld, held] = book && canManage ? await Promise.all([getBookHolds(book.id), getHolds()]) : [[], await getHolds()];
  const [netView, claimLimit] = book && canManage ? await Promise.all([getNetView(book.id), getLimit("fin_claim")]) : [null, 0];
  const groups = new Map<string, Tx[]>();
  for (const t of mine) groups.set(t.tx_date, [...(groups.get(t.tx_date) ?? []), t]);

  // Uang pribadi di buku ini & uang buku ini di kantong pribadi.
  const myAdv = book ? (adv.get(book.id) ?? 0) : 0;
  const myHeld = book ? (held.get(book.id) ?? 0) : 0;
  const othersAdv = bookAdv.filter((a) => !a.me);
  const othersHeld = bookHeld.filter((a) => !a.me);
  const bizOpts = myPockets.map((p) => ({ id: p.id, name: pocketName(p), balance: p.balance }));
  const personalOpts = pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal").map((p) => ({ id: p.id, name: p.name, balance: p.balance }));
  const mixed = [...new Set([...adv.keys(), ...held.keys()])]
    .map((id) => {
      const b = books.find((x) => x.id === id);
      return { id, emoji: b ? BOOK_EMOJI[b.kind] : "🏪", name: b?.name ?? "Usaha", adv: adv.get(id) ?? 0, held: held.get(id) ?? 0, href: b && b.role !== "recorder" ? `/keuangan?b=${id}#uang-saya` : "/keuangan/kekayaan" };
    })
    .filter((r) => r.adv > 0 || r.held > 0);

  // Menu: yang sering dipakai terlihat, sisanya di "Menu lainnya".
  const isBiz = w === "business" && canManage;
  const bookQ = book ? `?b=${book.id}` : "";
  const members: MenuItem = { href: `/keuangan/buku${book ? `#${book.id}` : ""}`, emoji: "👥", label: "Anggota", note: book ? (book.mine ? "Ajak & atur" : ROLE_LABEL[book.role]) : undefined };
  const hpp: MenuItem = { href: "/keuangan/hpp", emoji: "🧮", label: "Hitung HPP", note: "Harga jual" };
  // Satu halaman Tagihan & Piutang; di buku ini langsung terbuka untuk buku itu.
  const dueHere = (id: string | null) => dueSoon.list.filter((d) => (d.book_id ?? null) === id).length;
  const bookDebtItem: MenuItem | null = book && canManage ? { href: `/keuangan/tagihan${bookQ}`, emoji: "🧾", label: "Tagihan & Piutang", note: dueHere(book.id) ? `${dueHere(book.id)} jatuh tempo` : "Belum lunas", alert: dueHere(book.id) > 0 } : null;
  const bookItems: MenuItem[] = [
    ...(bookDebtItem ? [bookDebtItem] : []),
    ...(book && canManage ? [{ href: `/keuangan/ringkasan${bookQ}`, emoji: "📋", label: "Ringkasan", note: "Modal & utang" }] : []),
    ...(isBiz ? [{ href: `/keuangan/laba-rugi${bookQ}`, emoji: "📊", label: "Laba rugi", note: "Untung bersih" }] : []),
    ...(!book && isBiz ? [hpp] : []),
    ...(book && canManage && !isBiz ? [members] : []),
  ];
  const menuGroups = [
    ...(bookItems.length ? [{ title: `Menu ${view.label}`, items: bookItems }] : []),
    {
      title: "Semua uang Anda",
      items: [
        { href: "/keuangan/tagihan", emoji: "🧾", label: bookDebtItem ? "Tagihan pribadi" : "Tagihan & Piutang", note: dueHere(null) ? `${dueHere(null)} jatuh tempo` : undefined, alert: dueHere(null) > 0 },
        { href: "/keuangan/laporan", emoji: "📑", label: "Laporan", note: "PDF & Excel" },
        { href: "/keuangan/kekayaan", emoji: "💎", label: "Kekayaan bersih", note: "Aset & tren" },
      ],
    },
  ];
  const menuMore: MenuItem[] = [
    ...(book && canManage ? [{ href: `/keuangan/klaim${bookQ}`, emoji: "🤝", label: "Uang saya", note: "Klaim & modal" }] : []),
    ...(isBiz && book ? [hpp] : []),
    ...(book && !bookItems.includes(members) ? [members] : []),
    { href: "/keuangan/project", emoji: "📁", label: "Keuangan project", note: projectDue.left > 0 ? `${projectDue.count} belum dibayar` : undefined, alert: projectDue.left > 0 },
    { href: "/keuangan/buku", emoji: "📒", label: "Buku bersama", note: plus ? "Keluarga & kas" : "🔒 Plus" },
    ...(canManage ? [{ href: `/keuangan/kategori${book ? bookQ : w === "business" && !books.length ? "?w=business" : ""}`, emoji: "🏷️", label: "Kategori" }] : []),
    { href: "/bukti?kind=keuangan", emoji: "📎", label: "Backup nota" },
  ];
  const pocketTile = (p: (typeof myPockets)[number]) => (
    <Link key={p.id} href={`${href({ k: p.id })}#riwayat`} title={`Lihat riwayat ${p.name}`} className={`block min-w-0 rounded-xl p-3 ring-1 hover:ring-gold ${only?.id === p.id ? "bg-gold-soft/50 ring-gold" : "bg-paper ring-transparent"}`}>
      <span className="flex items-center gap-2">
        <PocketBadge type={p.type} provider={p.provider} size={28} />
        <span className="min-w-0 truncate text-[13px] text-ink">{p.name}</span>
      </span>
      <span className="mt-1.5 block">
        <span className={`block font-bold tracking-tight whitespace-nowrap ${rupiah(p.balance).length > 13 ? "text-sm" : "text-base"} ${p.balance < 0 ? "text-danger" : "text-heading"}`}>{rupiah(p.balance)}</span>
        {p.tracked_only && <span className="block text-xs text-muted">Hanya dicatat</span>}
        {earmarked(p) > 0 && <span className="block text-xs font-semibold text-gold">🐷 {compactRupiah(earmarked(p))} mimpi</span>}
      </span>
    </Link>
  );
  const menu = <MoneyMenu groups={menuGroups} more={menuMore} />;
  const topCat = s.top[0] ? catInfo({ wallet: w, kind: "out", category: s.top[0][0], book_id: book ? book.id : null }, customCats).label : null;
  const hasNotes = s.advanceIn + s.advanceOut + s.holdIn + s.holdOut + s.moveIn + s.moveOut + s.extIn + s.loanPaid + s.capitalOut + s.transferIn + s.transferOut > 0;

  return (
    <>
      <PageHeader eyebrow="Uang Anda" title="Keuangan" desc="Pilih dompetnya, lalu tekan Catat." />
      <HashOpen />

      <MoneyApprovals items={pending.filter((p) => p.mine)} recent={recentMoney} />

      {/* Laporan keuangan harian (dari Home): catat, atau tandai hari ini tanpa transaksi. */}
      {hasAny && !finToday.reported && (
        <section className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/40 p-3.5">
          <span className="text-2xl">💰</span>
          <p className="min-w-[60%] flex-1 text-sm text-heading">
            <b>Sudah catat uang hari ini?</b>
          </p>
          <span className="flex gap-2">
            <CatatButton preset={{ wallet: w, book: view.key }} className="btn-primary py-2 text-sm">Catat</CatatButton>
            <form action={markNoTx}>
              <button className="btn-ghost py-2 text-sm">Tidak ada transaksi</button>
            </form>
          </span>
        </section>
      )}
      {finToday.reported && month === thisMonth && (
        <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-success">✓ Keuangan hari ini sudah dilaporkan{finToday.noTx ? " (tanpa transaksi)" : ` · ${finToday.count} catatan`}</p>
      )}
      {invites.map((b) => (
        <section key={b.id} className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-gold bg-gold-soft/50 p-4">
          <span className="text-2xl">{BOOK_EMOJI[b.kind]}</span>
          <p className="min-w-0 flex-1 text-sm text-heading">
            <b>{b.owner_name ?? "Seseorang"}</b> mengajak Anda mengelola <b>{b.name}</b> sebagai {ROLE_LABEL[b.role]}. Keuangan Pribadi Anda tetap rahasia.
          </p>
          <form action={respondBook} className="flex gap-2">
            <input type="hidden" name="book_id" value={b.id} />
            <button name="accept" value="1" className="btn-primary py-2">Terima</button>
            <button name="accept" value="0" className="btn-ghost py-2">Tolak</button>
          </form>
        </section>
      ))}

      {/* 1. Pilih dompet: Pribadi, usaha-usaha, keluarga. Semua terlihat tanpa digeser. */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {views.map((x) => {
          const on = x.key === view.key;
          const noted = pockets.some((p) => p.tracked_only && x.ids.includes(p.id));
          return (
            <Link
              key={x.key}
              href={href({ b: x.key })}
              scroll={false}
              aria-current={on}
              className={`min-w-0 rounded-2xl p-3.5 transition lg:p-4 ${on ? "bg-brand text-white shadow-lift" : "card hover:border-gold"}`}
            >
              <p className={`truncate text-sm font-semibold ${on ? "text-gold" : "text-muted"}`}>
                {x.emoji} {x.label}
              </p>
              <p className={`mt-1 font-bold tracking-tight whitespace-nowrap lg:text-xl ${rupiah(x.balance).length > 13 ? "text-sm" : "text-[15px] min-[360px]:text-[17px]"} ${x.balance < 0 ? (on ? "text-gold" : "text-danger") : on ? "" : "text-heading"}`}>{rupiah(x.balance)}</p>
              {x.book && x.book.members > 1 && (
                <p className={`mt-0.5 flex items-center gap-1 text-xs ${on ? "text-white/80" : "text-muted"}`}>
                  <Users className="h-3 w-3 shrink-0" /> <span className="truncate">{x.book.members} orang{!x.book.mine ? ` · milik ${(x.book.owner_name ?? "").split(" ")[0]}` : ""}</span>
                </p>
              )}
              {noted && <p className={`mt-0.5 text-xs ${on ? "text-white/80" : "text-muted"}`}>Hanya dicatat: {rupiah(trackedBalance(pockets.filter((p) => x.ids.includes(p.id))))}</p>}
            </Link>
          );
        })}
        {books.length > 0 && (
          <Link href="/keuangan/buku" className={`flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line p-3 text-center text-sm font-semibold text-muted hover:border-gold hover:text-heading ${views.length % 2 ? "" : "col-span-2 sm:col-span-1"}`}>
            <Plus className="h-5 w-5 shrink-0 text-brand" /> Tambah dompet
          </Link>
        )}
      </div>
      {book && isEntrusted(book) && (
        <p className="mt-2 px-1 text-xs text-muted">
          {book.kind === "fund" ? "📒 Uang titipan (kas, arisan, iuran, infaq)." : "🤝 Usaha yang Anda kelola."} Tidak dihitung sebagai uang atau kekayaan Anda.
        </p>
      )}

      {/* 2. Isi dompet yang dipilih */}
      {myPockets.length > 0 && (
        <section className="card mt-4 p-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="min-w-0 truncate text-sm font-bold text-heading">Kantong {view.label}</h2>
            {canManage && (
              <Link href={`/keuangan/kantong${book ? `#${book.id}` : ""}`} className="flex shrink-0 items-center gap-1 py-1 text-sm font-semibold text-brand">
                <Settings2 className="h-4 w-4" /> Atur
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{myPockets.slice(0, 4).map(pocketTile)}</div>
          {myPockets.length > 4 && (
            <details className="group mt-1" open={!!only && myPockets.indexOf(only) > 3}>
              <summary className="flex cursor-pointer list-none items-center justify-between px-1 py-2.5 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
                {myPockets.length - 4} kantong lagi <ChevronDown className="h-5 w-5 transition group-open:rotate-180" />
              </summary>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{myPockets.slice(4).map(pocketTile)}</div>
            </details>
          )}
          {book?.role === "recorder" && book.pocket_ids && <p className="mt-2 text-xs text-muted">Yang tampil hanya kantong yang diizinkan pemilik.</p>}
        </section>
      )}

      {/* 3. Uang pribadi di usaha & uang usaha di pribadi: selalu berdampingan (Ridha, 24 Des 2026) */}
      {!book && <MixedMoney rows={mixed} />}
      {book && canManage && (myAdv > 0 || myHeld > 0 || othersAdv.length > 0 || othersHeld.length > 0 || netView?.on || !!netView?.offsets.length) && (
        <section id="uang-saya" className="card mt-4 scroll-mt-24 p-4">
          <h2 className="text-sm font-bold text-heading">🤝 Uang Anda dan {book.name}</h2>
          {myAdv > 0 && (
            <MoneyFold emoji="📤" title={`Uang Anda di ${book.name}`} amount={myAdv} hint="Belum diganti. Ketuk untuk pilihan.">
              <p className="text-xs text-muted">{partsText(bookAdv.find((a) => a.me), rupiah)}</p>
              <Link href={`/keuangan/klaim?b=${book.id}`} className="mt-2 flex items-center justify-between rounded-xl bg-paper px-3.5 py-3 text-sm font-semibold text-brand">
                Lihat rincian & rekap klaim <ChevronRight className="h-4 w-4" />
              </Link>
              <AdvanceActions bookId={book.id} left={myAdv} bizPockets={bizOpts} personal={personalOpts} />
            </MoneyFold>
          )}
          {myHeld > 0 && (
            <MoneyFold emoji="📥" title={`Uang ${book.name} di kantong Anda`} amount={myHeld} hint="Belum disetor. Ketuk untuk pilihan.">
              <p className="text-xs text-muted">Pemasukan {book.name} yang masuk ke rekening atau dompet pribadi Anda.</p>
              <HoldActions bookId={book.id} left={myHeld} bizPockets={bizOpts} personal={personalOpts} owner={book.role === "owner"} />
            </MoneyFold>
          )}
          {netView && <NetCard bookId={book.id} name={book.name} adv={myAdv} held={myHeld} on={netView.on} canSettle={claimLimit !== 0 || isAdmin(acc.role)} offsets={netView.offsets} />}
          {othersAdv.length > 0 && (
            <MoneyFold emoji="👥" title={`Uang anggota lain di ${book.name}`} amount={othersAdv.reduce((n, a) => n + a.left, 0)} hint={`${othersAdv.length} orang. Ketuk untuk rincian.`}>
              <PeopleList items={othersAdv.map((a) => ({ ...a, note: partsText(a, rupiah) }))} />
              <p className="mt-2 text-xs text-muted">Dikembalikan oleh anggota itu sendiri dari akunnya.</p>
            </MoneyFold>
          )}
          {othersHeld.length > 0 && (
            <MoneyFold emoji="👥" title={`Uang ${book.name} di kantong anggota lain`} amount={othersHeld.reduce((n, a) => n + a.left, 0)} hint={`${othersHeld.length} orang. Ketuk untuk rincian.`}>
              <PeopleList items={othersHeld} />
              <p className="mt-2 text-xs text-muted">Disetor oleh anggota itu sendiri dari akunnya.</p>
            </MoneyFold>
          )}
        </section>
      )}
      {book && canManage && <WaitingMoney items={pending.filter((p) => p.book_id === book.id)} />}

      {/* 4. Semua menu di satu tempat. Akun yang masih kosong: isi saldo dulu, menu di bawahnya. */}
      {hasAny && menu}

      {!hasAny ? (
        <section className="card mt-5 p-6 text-center lg:p-8">
          <div className="text-4xl">👋</div>
          <h2 className="mt-3 text-lg font-bold text-heading">Mulai dari saldo yang Anda punya sekarang</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            Cukup isi berapa uang pribadi dan uang usaha Anda hari ini. Setelah itu, catat setiap uang masuk dan keluar. Butuh 5 detik saja.
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <CatatButton preset={{ kind: "in", wallet: "personal", category: "saldo_awal" }} className="btn-ghost">
              🙂 Isi saldo Pribadi
            </CatatButton>
            <CatatButton preset={{ kind: "in", wallet: "business", category: "saldo_awal" }} className="btn-primary">
              🏪 Isi saldo Usaha
            </CatatButton>
          </div>
          <div className="mx-auto mt-6 grid max-w-lg gap-3 text-left text-sm sm:grid-cols-3">
            {[
              ["🔀", "Tidak tercampur", "Uang usaha dan pribadi dicatat terpisah."],
              ["🧑‍💼", "Gaji diri sendiri", "Ambil uang usaha dengan cara yang sehat."],
              ["📊", "Tahu ke mana uang pergi", "Lihat pengeluaran terbesar tiap bulan."],
            ].map(([e, t, d]) => (
              <div key={t} className="rounded-xl bg-paper p-3">
                <p className="text-lg">{e}</p>
                <p className="mt-1 font-semibold text-heading">{t}</p>
                <p className="text-xs text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-5 lg:gap-6">
          <div className="space-y-5 lg:col-span-2">
            {/* Ringkasan bulan */}
            <section className="card p-5">
              <div className="flex items-center justify-between">
                <Link href={href({ m: shift(month, -1) })} scroll={false} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper" aria-label="Bulan sebelumnya">
                  <ChevronLeft className="h-5 w-5 text-muted" />
                </Link>
                <p className="font-bold text-heading capitalize">{monthName(month)}</p>
                {month < thisMonth ? (
                  <Link href={href({ m: shift(month, 1) })} scroll={false} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper" aria-label="Bulan berikutnya">
                    <ChevronRight className="h-5 w-5 text-muted" />
                  </Link>
                ) : (
                  <span className="h-9 w-9" />
                )}
              </div>
              {txMonths.length > 0 && (txMonths.length > 1 || txMonths[0].month !== month) && (
                <details className="group mt-1 text-center">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 px-2 py-1.5 text-xs font-semibold text-brand [&::-webkit-details-marker]:hidden">
                    Pilih bulan lain <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                  </summary>
                  <div className="mt-1 flex flex-wrap justify-center gap-1.5">
                    {txMonths.slice(0, 24).map((x) => (
                      <Link key={x.month} href={href({ m: x.month })} scroll={false} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs capitalize ${x.month === month ? "border-brand bg-brand text-white" : "border-line text-heading hover:bg-paper"}`}>
                        {shortMonth(x.month)} · {x.count}
                      </Link>
                    ))}
                  </div>
                </details>
              )}
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-success/8 p-3">
                  <p className="text-xs text-muted">{w === "business" ? "Uang masuk" : "Pemasukan"}</p>
                  <p className="mt-0.5 text-sm font-bold tracking-tight text-success min-[360px]:text-base">{rupiah(s.income)}</p>
                </div>
                <div className="rounded-xl bg-brand/5 p-3">
                  <p className="text-xs text-muted">{w === "business" ? "Uang keluar" : "Pengeluaran"}</p>
                  <p className="mt-0.5 text-sm font-bold tracking-tight text-brand min-[360px]:text-base">{rupiah(s.expense)}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl border border-line px-3.5 py-3">
                <span className="text-sm text-muted">{myPockets.some((p) => p.tracked_only) ? "Selisih bulan ini (semua kantong)" : w === "business" ? "Sisa kas usaha bulan ini" : "Sisa bulan ini"}</span>
                <span className={`font-bold ${net >= 0 ? "text-heading" : "text-danger"}`}>
                  {net > 0 ? "+" : ""}
                  {rupiah(net)}
                </span>
              </div>
              {hasNotes && (
                <details className="group mt-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-1 py-2 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
                    Rincian lain <ChevronDown className="h-5 w-5 transition group-open:rotate-180" />
                  </summary>
                  {(s.advanceIn > 0 || s.advanceOut > 0) && (
                    <p className="mt-3 text-xs text-muted">
                      🤝 {w === "business" || book ? `Uang pribadi yang dipakai (talangan & pinjaman): ${rupiah(s.advanceIn)}${s.advanceOut ? ` · sudah dikembalikan: ${rupiah(s.advanceOut)}` : ""}` : `Talangan & pinjaman untuk usaha: ${rupiah(s.advanceOut)}${s.advanceIn ? ` · dikembalikan: ${rupiah(s.advanceIn)}` : ""}`}
                    </p>
                  )}
                  {(s.holdIn > 0 || s.holdOut > 0) && (
                    <p className="mt-3 text-xs text-muted">
                      📲 {book ? `Pemasukan yang diterima di uang pribadi: ${rupiah(s.holdOut)}${s.holdIn ? ` · sudah disetor: ${rupiah(s.holdIn)}` : ""}` : `Uang usaha yang Anda terima di kantong pribadi: ${rupiah(s.holdIn)}${s.holdOut ? ` · disetor ke usaha: ${rupiah(s.holdOut)}` : ""}`}
                    </p>
                  )}
                  {(s.moveIn > 0 || s.moveOut > 0) && (
                    <p className="mt-3 text-xs text-muted">🔁 Pindah antar kantong: {[s.moveIn ? `masuk ${rupiah(s.moveIn)}` : "", s.moveOut ? `keluar ${rupiah(s.moveOut)}` : ""].filter(Boolean).join(" · ")}</p>
                  )}
                  {(s.extIn > 0 || s.loanPaid > 0 || s.capitalOut > 0) && (
                    <p className="mt-3 text-xs text-muted">🌱 Tidak dihitung pemasukan/pengeluaran: {[s.extIn ? `modal, pinjaman & piutang masuk ${rupiah(s.extIn)}` : "", s.loanPaid + s.capitalOut ? `modal & utang dikembalikan atau uang dipinjamkan ${rupiah(s.loanPaid + s.capitalOut)}` : ""].filter(Boolean).join(" · ")}</p>
                  )}
                  {(s.transferIn > 0 || s.transferOut > 0) && (
                    <p className="mt-3 text-xs text-muted">
                      {book && book.kind !== "business"
                        ? `Pindah dana keluar: ${rupiah(s.transferOut)}${s.transferIn ? ` · masuk: ${rupiah(s.transferIn)}` : ""}`
                        : w === "business"
                        ? `Gaji diri sendiri: ${rupiah(s.transferOut)}${s.transferIn ? ` · modal dari uang pribadi: ${rupiah(s.transferIn)}` : ""}`
                        : `Dari usaha (gaji diri sendiri): ${rupiah(s.transferIn)}${s.transferOut ? ` · modal ke usaha: ${rupiah(s.transferOut)}` : ""}`}
                    </p>
                  )}
                </details>
              )}
            </section>

            {/* Petunjuk gaji diri sendiri */}
            {month === thisMonth && !paidSelf && w === "business" && canManage && (!book || (book.mine && !book.managed)) && view.balance > 0 && (
              <section className="flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold-soft p-4">
                <span className="text-2xl">🧑‍💼</span>
                <div className="flex-1 text-sm">
                  <p className="font-bold text-heading">Sudah gaji diri sendiri bulan ini?</p>
                  <CatatButton preset={{ kind: "transfer", category: "gaji_diri" }} className="mt-1 font-semibold text-brand">
                    Catat gaji saya ›
                  </CatatButton>
                </div>
              </section>
            )}

            {/* Grafik 6 bulan (Plus) + kategori terbesar: dilipat supaya Riwayat cepat terlihat */}
            <details className="group">
              <summary className="card flex cursor-pointer list-none items-center gap-3 p-4 text-sm hover:border-gold [&::-webkit-details-marker]:hidden">
                <span className="text-2xl" aria-hidden>📈</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-heading">Ke mana uang pergi?</b>
                  <span className="block text-xs text-muted">{topCat ? `Terbanyak: ${topCat} ${Math.round((s.top[0][1] / s.expense) * 100)}%` : "Grafik 6 bulan terakhir"}</span>
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-3">
                {plus ? (
                  <section className="card p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 font-bold text-heading">
                        <BarChart3 className="h-4 w-4 text-brand" /> 6 bulan terakhir
                      </h3>
                      <a href={`/api/keuangan/export?m=${month}${book ? `&b=${book.id}` : view.key === "business" ? "&w=business" : ""}`} className="flex items-center gap-1 text-xs font-semibold text-brand">
                        <Download className="h-3.5 w-3.5" /> Ekspor Excel
                      </a>
                    </div>
                    <Part wait={<div className="mt-4 h-38 animate-pulse rounded-xl bg-line/40" />}>
                      <SixMonths ids={view.ids} />
                    </Part>
                  </section>
                ) : (
                  <Link href="/paket" className="card flex items-center gap-3 p-4 hover:border-gold">
                    <Lock className="h-5 w-5 shrink-0 text-gold" />
                    <span className="flex-1 text-sm">
                      <b className="block text-heading">Grafik 6 bulan, ekspor Excel & kantong tanpa batas</b>
                      <span className="text-muted">Khusus member Plus</span>
                    </span>
                  </Link>
                )}

                {/* Kategori terbesar */}
                {s.top.length > 0 && (
                  <section className="card p-5">
                    <h3 className="font-bold text-heading">Pengeluaran terbesar</h3>
                    <ul className="mt-3 space-y-3">
                      {s.top.map(([cat, amt]) => {
                        const c = catInfo({ wallet: w, kind: "out", category: cat, book_id: book ? book.id : null }, customCats);
                        const pct = Math.round((amt / s.expense) * 100);
                        return (
                          <li key={cat}>
                            <div className="mb-1 flex items-center justify-between text-sm">
                              <span className="flex items-center gap-2 text-ink">
                                <span className="text-lg">{c.emoji}</span> {c.label}
                              </span>
                              <span className="font-semibold text-heading">
                                {rupiah(amt)} <span className="text-xs font-normal text-muted">· {pct}%</span>
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-paper">
                              <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
                <AskAi q="Bulan ini saya boros di mana? Beri 3 saran hemat yang realistis dari catatan saya.">Analisis dengan AI</AskAi>
              </div>
            </details>
          </div>

          {/* Riwayat */}
          <section id="riwayat" className="card scroll-mt-20 p-5 lg:col-span-3">
            <h3 className="font-bold text-heading">Riwayat {only ? only.name : view.label}</h3>
            {/* Saring: dompet lalu kantong. Pilihan tersimpan di alamat halaman. */}
            <div className="mt-1 space-y-2">
              {(views.length > 1 || myPockets.length > 1) && (
                <details className="group">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 py-1.5 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
                    Saring: {only ? only.name : "semua kantong"} <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                  </summary>
                  <div className="mt-1 space-y-2">
                    {views.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="w-14 shrink-0 text-muted">Dompet</span>
                        {views.map((x) => (
                          <Link key={x.key} href={`${href({ b: x.key })}#riwayat`} scroll={false} aria-current={x.key === view.key} className={`shrink-0 rounded-full border px-3 py-1.5 font-semibold whitespace-nowrap ${x.key === view.key ? "border-brand bg-brand text-white" : "border-line text-ink hover:bg-paper"}`}>
                            {x.emoji} {x.label}
                          </Link>
                        ))}
                      </div>
                    )}
                    {myPockets.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="w-14 shrink-0 text-muted">Kantong</span>
                        <Link href={href({ k: "" })} scroll={false} aria-current={!only} className={`shrink-0 rounded-full border px-3 py-1.5 font-semibold ${!only ? "border-brand bg-brand/5 text-heading" : "border-line text-ink hover:bg-paper"}`}>Semua</Link>
                        {myPockets.map((p) => (
                          <Link key={p.id} href={href({ k: p.id })} scroll={false} aria-current={only?.id === p.id} className={`flex shrink-0 items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 font-semibold whitespace-nowrap ${only?.id === p.id ? "border-brand bg-brand/5 text-heading" : "border-line text-ink hover:bg-paper"}`}>
                            <PocketBadge type={p.type} provider={p.provider} size={22} /> {p.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </details>
              )}
              {only && (
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-paper p-3 text-xs">
                  <span className="min-w-0"><span className="block text-muted">Masuk</span><b className="block truncate text-success">{rupiah(flow.in)}</b></span>
                  <span className="min-w-0"><span className="block text-muted">Keluar</span><b className="block truncate text-brand">{rupiah(flow.out)}</b></span>
                  <span className="min-w-0"><span className="block text-muted">Saldo kini</span><b className={`block truncate ${only.balance < 0 ? "text-danger" : "text-heading"}`}>{rupiah(only.balance)}</b></span>
                </div>
              )}
            </div>
            {mine.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted">
                {only ? `Belum ada catatan ${only.name} di bulan ini.` : "Belum ada catatan di bulan ini."}
                {txMonths[0] && txMonths[0].month !== month && (
                  <div className="mt-2">
                    <Link href={href({ m: txMonths[0].month })} scroll={false} className="font-semibold text-brand capitalize">
                      Lihat catatan terakhir ({monthName(txMonths[0].month)}) →
                    </Link>
                  </div>
                )}
                <div className="mt-3">
                  <CatatButton preset={{ wallet: w, book: view.key }} className="btn-ghost">
                    Catat sekarang
                  </CatatButton>
                </div>
              </div>
            ) : (
              <div className="mt-2 space-y-4">
                {[...groups.entries()].map(([d, list]) => (
                  <div key={d}>
                    <p className="sticky top-0 bg-white py-1.5 text-xs font-semibold text-muted capitalize">{dayLabel(d)}</p>
                    <ul className="divide-y divide-line/70">
                      {list.map((t) => {
                        const c = catInfo(t, customCats);
                        const v = setEffect(t, rowSet);
                        const mineOrManage = canManage || t.user_id === me.user?.id;
                        const where = t.payer_label && t.kind === "out" ? `Diambil dari ${t.payer_label}` : t.payer_label && t.kind === "in" ? `Diterima di ${t.payer_label}` : t.kind === "transfer" && t.to_pocket_id ? `${pname(t.pocket_id) ?? t.payer_label ?? "Pribadi"} → ${pname(t.to_pocket_id) ?? (t.category === "titipan" ? t.payer_label : null) ?? "Pribadi"}` : pname(t.pocket_id);
                        const move = t.kind === "transfer" && v === 0;
                        return (
                          <TxRow
                            key={t.id}
                            id={t.id}
                            emoji={c.emoji}
                            title={t.note || c.label}
                            catLabel={c.label}
                            sub={[where, t.note ? c.label : null, who(t) ? `oleh ${who(t)}` : null, t.source === "scan" ? "📸" : t.source === "chat" ? "💬" : null].filter(Boolean).join(" · ")}
                            detail={t.detail}
                            amount={move ? `⇄ ${rupiah(t.amount)}` : `${v >= 0 ? "+" : "−"}${rupiah(Math.abs(v))}`}
                            tone={move ? "move" : v >= 0 ? "in" : "out"}
                            dateLabel={dayLabel(t.tx_date)}
                            proofUrl={t.proof_url}
                            proofLabel={`${c.label} · ${rupiah(t.amount)}${t.note ? ` · ${t.note}` : ""}`}
                            canProof={mineOrManage}
                            canDelete={mineOrManage}
                            edit={editOf(t)}
                            editNote={mineOrManage && !editOf(t) ? "Catatan ini memakai kantong pribadi. Hanya yang mencatat, selama masih menjadi pemilik atau pengelola buku, yang bisa mengubahnya." : null}
                          />
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {!hasAny && menu}
      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
        <ShieldCheck className="h-3.5 w-3.5" /> {book && book.members > 1 ? `Buku ini dikelola ${book.members} orang. Keuangan Pribadi Anda tetap hanya bisa dilihat oleh Anda.` : "Catatan keuangan hanya bisa dilihat oleh Anda."}
      </p>
      <div className="h-16 lg:hidden" />
      {sp.catat && <AutoCatat note={sp.catat.slice(0, 120)} />}
      <QuickAdd custom={customAll} defaultWallet={w} defaultBook={books.length ? view.key : undefined} pockets={pockets} books={allBooks} plus={plus} teaser={assistantConfig(await getSettings()).teaser} dreams={dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, title: d.title }))} />
    </>
  );
}
