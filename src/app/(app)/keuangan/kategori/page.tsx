import Link from "next/link";
import { ChevronLeft, Lock } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { BOOK_EMOJI, LOCKED_CATS, WALLET_LABEL, bookWallet, catList, isCustomKey, scopeCats, type BookKind, type Wallet } from "@/lib/finance";
import { getBooks, getCustomCats } from "@/lib/finance-server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";
import { CategoryManager, type CatItem } from "./client";

export const metadata = { title: "Atur Kategori Keuangan" };

/** Keuangan › Atur kategori (SQL 112): buat kategori sendiri, ganti nama/ikon, sembunyikan yang tidak dipakai. */
export default async function KategoriPage({ searchParams }: { searchParams: Promise<{ b?: string; w?: string }> }) {
  const sp = await searchParams;
  const [books, custom, limit, acc, me] = await Promise.all([getBooks(), getCustomCats(), getLimit("fin_categories"), getAccount(), isDemoMode ? Promise.resolve({ user: null }) : getMe()]);
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const active = books.filter((b) => b.status === "active" && b.role !== "recorder");
  // Dompet yang bisa diatur: Pribadi + buku yang saya kelola. Sebelum SQL 029: Pribadi & Usaha.
  const tabs: { key: string; label: string; wallet: Wallet; book: string | null; kind?: BookKind }[] = books.length
    ? [{ key: "", label: "🙂 Pribadi", wallet: "personal", book: null }, ...active.map((b) => ({ key: b.id, label: `${BOOK_EMOJI[b.kind]} ${b.name}`, wallet: bookWallet(b.kind), book: b.id, kind: b.kind }))]
    : (["personal", "business"] as Wallet[]).map((w) => ({ key: w === "personal" ? "" : "business", label: `${w === "personal" ? "🙂" : "🏪"} ${WALLET_LABEL[w]}`, wallet: w, book: null }));
  const want = sp.b ?? (sp.w === "business" ? "business" : "");
  const tab = tabs.find((t) => t.key === want) ?? tabs[0];
  const scoped = scopeCats(custom, tab.book);
  const items = (k: "in" | "out"): CatItem[] => {
    const shown = new Set(catList(tab.wallet, k, tab.kind, scoped).map((c) => c.key));
    return catList(tab.wallet, k, tab.kind, scoped, true)
      .filter((c) => !["saldo_awal", "lewat"].includes(c.key))
      .map((c) => ({ key: c.key, label: c.label, emoji: c.emoji, hidden: !shown.has(c.key), custom: isCustomKey(c.key), locked: LOCKED_CATS.has(c.key) }));
  };
  const used = custom.filter((r) => isCustomKey(r.key) && !r.hidden && r.user_id === me.user?.id).length;
  const href = (key: string) => `/keuangan/kategori${key ? (key === "business" ? "?w=business" : `?b=${key}`) : ""}`;

  return (
    <>
      <Link href="/keuangan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ChevronLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader eyebrow="Keuangan · Kategori" title="Kategori sesuai hidup Anda" desc="Buat kategori sendiri lengkap dengan ikon, ganti nama, atau sembunyikan yang tidak pernah dipakai. Catatan lama tetap aman." />

      {tabs.length > 1 && (
        <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
          {tabs.map((t) => (
            <Link key={t.key} href={href(t.key)} scroll={false} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap ${t.key === tab.key ? "border-brand bg-brand text-white" : "border-line text-ink hover:bg-paper"}`}>
              {t.label}
            </Link>
          ))}
        </div>
      )}

      {limit !== null && (
        <Link href="/paket" className="mb-4 flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/40 p-3.5 hover:border-gold">
          <Lock className="h-5 w-5 shrink-0 text-gold" />
          <span className="flex-1 text-sm">
            <b className="block text-heading">
              Kategori sendiri: {Math.min(used, limit)} dari {limit} terpakai
            </b>
            <span className="text-xs text-muted">Ganti nama & sembunyikan kategori bawaan gratis. Dengan Plus, buat kategori baru tanpa batas.</span>
          </span>
        </Link>
      )}

      <CategoryManager key={tab.key} scope={{ book: tab.book, wallet: tab.wallet }} out={items("out")} inc={items("in")} plus={plus} shared={!!tab.book} />
    </>
  );
}
