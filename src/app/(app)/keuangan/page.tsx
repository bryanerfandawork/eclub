import Link from "next/link";
import { AskAi } from "@/components/ai/ask-ai";
import { BarChart3, ChevronDown, ChevronRight, Download, Lock, Plus, Settings2, ShieldCheck, Users } from "lucide-react";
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
import { PassCard } from "@/components/finance/pass-card";
import { StoryCard } from "@/components/finance/story-card";
import { buildStory } from "@/lib/finance-story";
import { txsSince } from "@/lib/finance-report";
import { TxRow } from "@/components/finance/tx-row";
import { PageHeader } from "@/components/ui";
import { Part } from "@/components/part";
import { warm } from "@/lib/warm";
import { BOOK_EMOJI, ROLE_LABEL, isAdvance, isEntrusted, isHold, LINKED_CATS, catInfo, catList, scopeCats, setEffect, WALLET_LABEL, bookWallet, type Book, type Tx, type Wallet } from "@/lib/finance";
import { getCustomCats, getFinToday, getFinance, getMonthly, getTxMonths, getViewTxs } from "@/lib/finance-server";
import { getDreams } from "@/lib/data";
import { getAdvances, getBookAdvances, getBookHolds, getDueSoon, getHolds, getNetView, getPass } from "@/lib/networth-server";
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
  // Buku yang bisa dibuka: Pribadi + buku usaha/keluarga (SQL 029). Sebelum itu: Pribadi & Usaha.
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
  const [txs, txMonths, customAll, later, passes] = await Promise.all([getViewTxs(month, view.ids.join(",")), getTxMonths(sp.k && view.ids.includes(sp.k) ? [sp.k] : view.ids), getCustomCats(), txsSince(view.ids, `${shift(month, 1)}-01`), getPass()]);
  // Kategori sendiri untuk buku yang sedang dibuka (SQL 112).
  const customCats = scopeCats(customAll, book ? book.id : null);
  const shortMonth = (m: string) => new Date(m + "-01T00:00:00").toLocaleDateString("id-ID", { month: "short", year: "2-digit" });
  const myPockets = pockets.filter((p) => set.has(p.id));
  const pname = (id?: string | null) => pockets.find((p) => p.id === id)?.name;
  // Satu pilihan kantong berlaku untuk seluruh layar: angka besar, perjalanan uang, dan riwayat (Ridha, 30 Des 2026).
  const only = myPockets.find((p) => p.id === sp.k) ?? null;
  const rowSet = only ? new Set([only.id]) : set;
  const mine = only ? txs.filter((t) => t.pocket_id === only.id || t.to_pocket_id === only.id) : txs;
  // Uang di akhir bulan yang dibuka = saldo sekarang dikurangi semua catatan sesudah bulan itu.
  const nowTotal = (only ? [only] : myPockets).reduce((n, p) => n + p.balance, 0);
  const st = buildStory(mine, rowSet, nowTotal - later.reduce((n, t) => n + setEffect(t, rowSet), 0), customCats);
  const passLeft = passes.get(view.key) ?? 0;
  const notedTotal = trackedBalance(only ? [] : myPockets);
  const paidSelf = txs.some((t) => t.kind === "transfer" && t.category === "gaji_diri");
  const canManage = !book || book.role !== "recorder";
  const href = (q: { b?: string; m?: string; k?: string }) => {
    const k = q.b ?? view.key;
    const m = q.m ?? month;
    // Pilihan kantong ikut saat ganti bulan, hilang saat ganti buku.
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
        { href: "/income", emoji: "🗺️", label: "Peta Income", note: "Uang dari mana" },
        { href: "/target", emoji: "🎯", label: "Target", note: "Jualan & uang" },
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
    ...(canManage ? [{ href: `/keuangan/cocokkan${book ? bookQ : ""}`, emoji: "✅", label: "Cocokkan saldo", note: "Dengan bank" }] : []),
    { href: "/bukti?kind=keuangan", emoji: "📎", label: "Backup nota" },
  ];
  const menu = <MoneyMenu groups={menuGroups} more={menuMore} />;
  const chip = (key: string, label: React.ReactNode, balance: number, on: boolean, to: string, note?: string) => (
    <Link key={key} href={to} scroll={false} aria-current={on} className={`min-w-0 rounded-2xl border px-3 py-2 ${on ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-gold"}`}>
      <span className={`flex items-center gap-1.5 text-xs ${on ? "text-white" : "text-muted"}`}>{label}</span>
      <span className={`mt-0.5 block font-bold tracking-tight whitespace-nowrap ${rupiah(balance).length > 13 ? "text-xs" : "text-sm"} ${on ? "text-white" : balance < 0 ? "text-danger" : "text-heading"}`}>{rupiah(balance)}</span>
      {note && <span className={`block text-[11px] ${on ? "text-white/80" : "text-gold"}`}>{note}</span>}
    </Link>
  );
  const pocketChip = (p: (typeof myPockets)[number]) =>
    chip(p.id, <><PocketBadge type={p.type} provider={p.provider} size={18} /> <span className="truncate">{p.name}</span></>, p.balance, only?.id === p.id, href({ k: p.id }), p.tracked_only ? "Hanya dicatat" : earmarked(p) > 0 ? `🐷 ${compactRupiah(earmarked(p))} mimpi` : undefined);
  // Semua kantong + 3 pertama terlihat, sisanya dilipat.
  const chipMax = myPockets.length > 4 ? 3 : 4;
  const minus = canManage ? (only ? (only.balance < 0 ? only : undefined) : myPockets.find((p) => p.balance < 0 && !p.tracked_only)) : undefined;
  const checkOf = only ?? (myPockets.length === 1 ? myPockets[0] : null);
  const heldAll = !book ? [...held.values()].reduce((n, v) => n + v, 0) : 0;
  const passHere = only ? 0 : passLeft;
  const ownMoney = view.balance - passHere - heldAll;
  // Beberapa catatan terbaru terlihat, sisanya dibuka lewat "Semua".
  const RECENT = 5;
  const recentIds = new Set(only ? mine.map((t) => t.id) : mine.slice(0, RECENT).map((t) => t.id));
  const byDay = (list: Tx[]) => {
    const g = new Map<string, Tx[]>();
    for (const t of list) g.set(t.tx_date, [...(g.get(t.tx_date) ?? []), t]);
    return [...g.entries()];
  };
  const txList = (list: Tx[]) => (
    <div className="mt-2 space-y-4">
      {byDay(list).map(([d, rows]) => (
        <div key={d}>
          <p className="sticky top-0 bg-white py-1.5 text-xs font-semibold text-muted capitalize">{dayLabel(d)}</p>
          <ul className="divide-y divide-line/70">
            {rows.map((t) => {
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
  );

  return (
    <>
      <PageHeader eyebrow="Uang Anda" title="Keuangan" desc={<>Buku = uang siapa (Pribadi, usaha, keluarga). Kantong = uangnya disimpan di mana (tunai, bank, e-wallet).<br /><br />Pilih bukunya, lalu tekan Catat. Ketuk angka mana pun untuk melihat rinciannya.</>} />

      <MoneyApprovals items={pending.filter((p) => p.mine)} recent={recentMoney} />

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

      {/* 1. Buku, bulan, dan kantong dipilih sekali di sini. Seluruh layar mengikuti. */}
      <div className="flex flex-wrap items-start gap-2">
        <details key={`buku-${view.key}`} className="group min-w-0 flex-1 open:basis-full">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-2 rounded-2xl border border-line bg-white px-4 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 truncate text-lg font-bold text-heading">{view.emoji} {view.label}</span>
            <ChevronDown className="h-5 w-5 shrink-0 text-brand transition group-open:rotate-180" />
            <span className="ml-auto shrink-0 text-xs text-muted">{views.length > 1 ? `${views.length} buku` : ""}</span>
          </summary>
          <div className="mt-2">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {views.map((x) => {
              const on = x.key === view.key;
              const noted = pockets.some((p) => p.tracked_only && x.ids.includes(p.id));
              return (
                <Link
                  key={x.key}
                  href={href({ b: x.key })}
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
                <Plus className="h-5 w-5 shrink-0 text-brand" /> Tambah buku
              </Link>
            )}
          </div>
          </div>
        </details>
        <details key={`bulan-${month}`} className="group open:basis-full">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-1.5 rounded-2xl border border-line bg-white px-4 text-sm font-semibold text-heading capitalize [&::-webkit-details-marker]:hidden">
            {shortMonth(month)} <ChevronDown className="h-4 w-4 text-brand transition group-open:rotate-180" />
          </summary>
          <div className="mt-2 flex flex-wrap gap-2 rounded-2xl border border-line bg-white p-3">
            {[...new Set([thisMonth, shift(thisMonth, -1), month, ...txMonths.map((x) => x.month)])].filter((m) => m <= thisMonth).sort().reverse().slice(0, 24).map((m) => {
              const n = txMonths.find((x) => x.month === m)?.count ?? 0;
              return (
                <Link key={m} href={href({ m })} className={`rounded-full border px-3.5 py-2 text-sm font-semibold capitalize ${m === month ? "border-brand bg-brand text-white" : "border-line text-heading hover:bg-paper"}`}>
                  {monthName(m)}{n > 0 && <span className={`ml-1 text-xs font-normal ${m === month ? "text-white/80" : "text-muted"}`}>· {n}</span>}
                </Link>
              );
            })}
          </div>
        </details>
      </div>
      {book && isEntrusted(book) && (
        <p className="mt-2 px-1 text-xs text-muted">
          {book.kind === "fund" ? "📒 Uang titipan (kas, arisan, iuran, infaq)." : "🤝 Usaha yang Anda kelola."} Tidak dihitung sebagai uang atau kekayaan Anda.
        </p>
      )}
      {myPockets.length > 0 && (
        <div className="mt-3">
          <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-3 lg:grid-cols-5">
            {myPockets.length > 1 && chip("semua", "Semua kantong", myPockets.reduce((n, p) => n + p.balance, 0) - notedTotal, !only, href({ k: "" }))}
            {myPockets.slice(0, chipMax).map(pocketChip)}
          </div>
          <div className="flex items-start justify-between gap-3">
            {myPockets.length > chipMax ? (
              <details className="group min-w-0 flex-1" open={!!only && myPockets.indexOf(only) >= chipMax}>
                <summary className="inline-flex cursor-pointer list-none items-center gap-1 px-1 py-2.5 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
                  {myPockets.length - chipMax} kantong lagi <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                </summary>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{myPockets.slice(chipMax).map(pocketChip)}</div>
              </details>
            ) : <span />}
            {canManage && (
              <Link href={`/keuangan/kantong${book ? `#${book.id}` : ""}`} className="flex shrink-0 items-center gap-1 px-1 py-2.5 text-sm font-semibold text-brand">
                <Settings2 className="h-4 w-4" /> Atur kantong
              </Link>
            )}
          </div>
          {book?.role === "recorder" && book.pocket_ids && <p className="text-xs text-muted">Yang tampil hanya kantong yang diizinkan pemilik.</p>}
        </div>
      )}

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
        <div className="mt-2 grid gap-4 lg:grid-cols-5 lg:gap-6">
          <div className="min-w-0 space-y-4 lg:col-span-2">
            {/* 2. Satu angka besar */}
            <section className="card p-5">
              <p className="text-sm text-muted">{month === thisMonth ? (only ? `Uang di ${only.name}` : book ? `Uang di ${book.name}` : "Uang di tangan Anda") : `Uang di akhir ${monthName(month)}`}</p>
              <p className={`mt-0.5 text-[32px] leading-tight font-bold tracking-tight whitespace-nowrap ${st.closing - notedTotal < 0 ? "text-danger" : "text-heading"}`}>{rupiah(month === thisMonth ? st.closing - notedTotal : st.closing)}</p>
              {month === thisMonth && (passHere > 0 || (!only && heldAll > 0)) && (
                <dl className="mt-2 space-y-1 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-muted">Milik {book ? book.name : "Anda"}</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(ownMoney)}</dd></div>
                  {passHere > 0 && <div className="flex justify-between gap-3"><dt className="text-muted">Uang lewat, milik orang lain</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(passHere)}</dd></div>}
                  {!only && heldAll > 0 && <div className="flex justify-between gap-3"><dt className="text-muted">Uang usaha, belum disetor</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(heldAll)}</dd></div>}
                </dl>
              )}
              {month === thisMonth && notedTotal !== 0 && <p className="mt-1 text-xs text-muted">Di luar itu, {rupiah(notedTotal)} hanya dicatat karena dipegang orang lain.</p>}
              {minus ? (
                <Link href={`/keuangan/cocokkan?k=${minus.id}`} className="mt-3 flex items-center gap-3 rounded-xl bg-danger/8 px-3.5 py-3 text-sm">
                  <span className="min-w-0 flex-1"><b className="block text-heading">Saldo {minus.name} minus</b><span className="block text-xs text-muted">Biasanya saldo awalnya belum diisi. Cocokkan sekarang.</span></span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-danger" />
                </Link>
              ) : canManage && myPockets.length > 0 && (
                <Link href={`/keuangan/cocokkan${checkOf ? `?k=${checkOf.id}` : ""}`} className="mt-2 inline-flex items-center gap-1 py-1.5 text-sm font-semibold text-brand">
                  {checkOf?.checked_at ? <span className="text-success">✓ Dicocokkan {new Date(checkOf.checked_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" })}</span> : "Cocokkan dengan saldo asli"} <ChevronRight className="h-4 w-4" />
                </Link>
              )}
            </section>
            {/* Laporan keuangan harian (dari Home): catat, atau tandai hari ini tanpa transaksi. */}
            {hasAny && !finToday.reported && (
              <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/40 p-3.5">
                <span className="text-2xl">💰</span>
                <p className="min-w-[60%] flex-1 text-sm text-heading">
                  <b>Sudah catat uang hari ini?</b>
                </p>
                <span className="flex gap-2">
                  <CatatButton preset={{ wallet: w, book: view.key }} className="btn-primary py-2 text-sm">Catat</CatatButton>
                  <form action={markNoTx}>
                    <button className="btn-ghost py-2 text-sm">{finToday.count ? "Tidak ada uang lain" : "Tidak ada uang hari ini"}</button>
                  </form>
                </span>
              </section>
            )}
            {finToday.reported && month === thisMonth && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-success">✓ Keuangan hari ini sudah dilaporkan{finToday.noTx ? " (tidak ada uang masuk atau keluar)" : finToday.count ? ` · ${finToday.count} catatan` : ""}</p>
            )}
            {/* 3. Ceritanya */}
            <StoryCard book={book?.id} noted={month === thisMonth ? notedTotal : 0} story={st} month={monthName(month)} current={month === thisMonth} kind={!book && w === "personal" ? "personal" : w === "business" ? "business" : "shared"} pass={passHere > 0 && canManage ? <PassCard left={passHere} book={book?.id ?? ""} wallet={w} canTransfer={!book && books.some((b) => b.kind === "business" && b.role !== "recorder")} cats={catList(w, "in", book?.kind, customCats).filter((c) => !["lewat", "saldo_awal", "modal", "pinjaman_masuk"].includes(c.key)).map((c) => ({ key: c.key, label: `${c.emoji} ${c.label}` }))} /> : undefined} />

            {/* 4. Uang pribadi di usaha & uang usaha di pribadi: selalu berdampingan (Ridha, 24 Des 2026) */}
            {!book && <MixedMoney rows={mixed} />}
            {book && canManage && (myAdv > 0 || myHeld > 0 || othersAdv.length > 0 || othersHeld.length > 0 || netView?.on || !!netView?.offsets.length) && (
              <section id="uang-saya" className="card scroll-mt-24 p-4">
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
                    <p className="text-xs text-muted">Pemasukan {book.name} yang masuk ke rekening atau uang tunai pribadi Anda.</p>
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

          </div>

          <div className="min-w-0 space-y-4 lg:col-span-3">
            {/* 5. Catatan terakhir. Memilih kantong = semua catatannya langsung terlihat. */}
            <section id="riwayat" className="card scroll-mt-20 p-5">
              <h2 className="font-bold text-heading">{only ? `Riwayat ${only.name}` : "Catatan terakhir"}</h2>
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
                <>
                  {/* #riwayat-semua (dari Cocokkan saldo) tetap ada walau catatannya sedikit. */}
                  <div id={mine.length > recentIds.size ? undefined : "riwayat-semua"} className="scroll-mt-24">{txList(mine.filter((t) => recentIds.has(t.id)))}</div>
                  {mine.length > recentIds.size && (
                    <details className="group mt-2">
                      <summary className="flex cursor-pointer list-none items-center justify-center gap-1 rounded-xl bg-paper py-3 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
                        <span className="group-open:hidden">Lihat semua ({mine.length} catatan)</span><span className="hidden group-open:inline">Tutup</span> <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                      </summary>
                      <div id="riwayat-semua">{txList(mine.filter((t) => !recentIds.has(t.id)))}</div>
                    </details>
                  )}
                </>
              )}
            </section>
            {menu}
            {/* Grafik 6 bulan (Plus) + analisis AI, dilipat. Kategori terbesar ada di Perjalanan uang. */}
            <details className="group">
              <summary className="card flex cursor-pointer list-none items-center gap-3 p-4 text-sm hover:border-gold [&::-webkit-details-marker]:hidden">
                <span className="text-2xl" aria-hidden>📈</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-heading">Grafik 6 bulan</b>
                  <span className="block text-xs text-muted">Uang masuk dan keluar tiap bulan, serta analisis AI</span>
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

                <AskAi q="Bulan ini saya boros di mana? Beri 3 saran hemat yang realistis dari catatan saya.">Analisis dengan AI</AskAi>
              </div>
            </details>
          </div>
        </div>
      )}

      {!hasAny && <div className="mt-4">{menu}</div>}
      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
        <ShieldCheck className="h-3.5 w-3.5" /> {book && book.members > 1 ? `Buku ini dikelola ${book.members} orang. Keuangan Pribadi Anda tetap hanya bisa dilihat oleh Anda.` : "Catatan keuangan hanya bisa dilihat oleh Anda."}
      </p>
      <div className="h-16 lg:hidden" />
      {sp.catat && <AutoCatat note={sp.catat.slice(0, 120)} />}
      <QuickAdd custom={customAll} defaultWallet={w} defaultBook={books.length ? view.key : undefined} pockets={pockets} books={allBooks} plus={plus} teaser={assistantConfig(await getSettings()).teaser} dreams={dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, title: d.title }))} />
    </>
  );
}
