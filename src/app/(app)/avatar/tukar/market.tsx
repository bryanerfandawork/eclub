"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Coins, Lock, Repeat } from "lucide-react";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { RARITY, itemOf, type AvatarConfig } from "@/lib/avatar";
import type { AvatarShop, MarketRow } from "@/lib/game-server";
import { marketBuy, marketCancel, marketList } from "@/app/actions/avatar";
import { toast } from "@/components/toast";

/** Tukar Koleksi (dulu Pasar): lihat = semua member, tawarkan/tukar = Plus. Pemilik dapat 90% poin, 10% hangus. Tidak ada rupiah. */
export function MarketView({ a, shop, market }: { a: AvatarConfig; shop: AvatarShop; market: { ready: boolean; rows: MarketRow[]; sold: { item: string; price: number; sold_at: string }[] } }) {
  const [rows, setRows] = useState(market.rows);
  const [balance, setBalance] = useState(shop.balance);
  const [owned, setOwned] = useState(shop.owned);
  const [listed, setListed] = useState(shop.listed);
  const [sellKey, setSellKey] = useState<string | null>(null);
  const [price, setPrice] = useState(100);
  const [pending, start] = useTransition();
  const can = shop.canBuy && market.ready && shop.market;
  const giftOut = new Set(shop.giftsOut.map((g) => g.item));
  const sellable = owned.filter((k) => itemOf(k) && !listed.includes(k) && !giftOut.has(k));
  const thumb = (key: string) => ({ ...a, wear: { [itemOf(key)?.slot ?? "item"]: key } });

  const buy = (r: MarketRow) =>
    start(async () => {
      const res = await marketBuy(r.id, r.item);
      if (!res.ok) return toast(res.error ?? "Gagal menukar.", "error");
      setRows((x) => x.filter((y) => y.id !== r.id));
      setOwned((o) => [...o, r.item]);
      setBalance((b) => (typeof res.left === "number" ? res.left : b - r.price));
      toast("Berhasil ditukar & langsung dipakai 🎉");
    });
  const cancel = (r: MarketRow) =>
    start(async () => {
      const res = await marketCancel(r.id);
      if (!res.ok) return toast(res.error ?? "Gagal.", "error");
      setRows((x) => x.filter((y) => y.id !== r.id));
      setListed((l) => l.filter((k) => k !== r.item));
      toast("Tawaran ditarik.");
    });
  const sell = () =>
    start(async () => {
      if (!sellKey) return;
      const res = await marketList(sellKey, price);
      if (!res.ok) return toast(res.error ?? "Gagal.", "error");
      setListed((l) => [...l, sellKey]);
      setRows((x) => [{ id: `new-${sellKey}`, item: sellKey, price, seller: "Anda", mine: true, created_at: new Date().toISOString() }, ...x]);
      setSellKey(null);
      toast("Barang ditawarkan 🪙");
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-sm font-bold text-brand">
          <Coins className="h-4 w-4 text-gold" /> {balance.toLocaleString("id-ID")} poin
        </span>
        <Link href="/avatar/toko" className="text-sm font-semibold text-brand">Toko Avatar ›</Link>
      </div>
      {!shop.canBuy && (
        <Link href="/fitur-plus" className="flex items-center gap-2 rounded-2xl border border-gold/50 bg-gold-soft/50 p-3 text-sm text-heading">
          <Lock className="h-4 w-4 shrink-0 text-gold" />
          <span>
            Semua bisa melihat Tukar Koleksi. <b>Menawarkan & menukar khusus member Plus.</b>
          </span>
        </Link>
      )}
      {shop.canBuy && !(market.ready && shop.market) && <p className="rounded-2xl bg-gold-soft px-4 py-3 text-xs text-heading">Tukar Koleksi aktif setelah admin menjalankan SQL 089.</p>}

      {can && (
        <section className="card p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-heading">
            <Repeat className="h-4 w-4 text-brand" /> Tawarkan barangku
          </h2>
          {sellable.length ? (
            <>
              <div className="mt-2 flex flex-wrap gap-2">
                {sellable.map((k) => (
                  <button key={k} type="button" onClick={() => setSellKey(k === sellKey ? null : k)} className={`flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold ${sellKey === k ? "border-brand bg-brand/5 text-brand" : "border-line text-heading"}`}>
                    <TemanTumbuh a={thumb(k)} size={26} still /> {itemOf(k)?.label}
                  </button>
                ))}
              </div>
              {sellKey && (
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <label className="text-xs text-muted">
                    Ditukar dengan (poin)
                    <input type="number" min={10} max={5000} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="input mt-1 w-28 py-1.5 text-sm" />
                  </label>
                  <button type="button" disabled={pending} onClick={sell} className="btn-primary px-4 py-2 text-sm">Tawarkan</button>
                  <p className="w-full text-[11px] text-muted">
                    Saat ditukar Anda menerima <b>{Math.floor(Math.max(0, price) * 0.9)} poin</b> (90%). Di Toko: {shop.prices[sellKey] ?? "-"} poin.
                  </p>
                </div>
              )}
            </>
          ) : (
            <p className="mt-1 text-xs text-muted">Belum ada barang koleksi yang bisa ditawarkan. Gaya & warna tidak bisa ditawarkan.</p>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-bold text-heading">Sedang ditawarkan</h2>
        {rows.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {rows.map((r) => {
              const it = itemOf(r.item)!;
              const has = owned.includes(r.item);
              return (
                <div key={r.id} className="flex flex-col rounded-2xl border border-line bg-card p-3">
                  <span className="rounded-xl bg-paper py-1">
                    <TemanTumbuh a={thumb(r.item)} mood="ceria" size={64} still className="mx-auto" />
                  </span>
                  <span className={`mt-2 self-start rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${RARITY[it.rarity].cls}`}>{RARITY[it.rarity].label}</span>
                  <p className="mt-1 text-sm font-bold text-heading">{it.label}</p>
                  <p className="text-[11px] text-muted">dari {r.seller}</p>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1 text-xs font-bold text-brand">
                      <Coins className="h-3.5 w-3.5 text-gold" /> {r.price}
                    </span>
                    {r.mine ? (
                      !r.id.startsWith("new-") && (
                        <button type="button" disabled={pending} onClick={() => cancel(r)} className="text-xs font-semibold text-muted">Tarik</button>
                      )
                    ) : can ? (
                      <button type="button" disabled={pending || has || balance < r.price} onClick={() => buy(r)} className="rounded-full bg-gold px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">
                        {has ? "Punya" : balance < r.price ? "Kurang" : "Tukar"}
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="rounded-2xl bg-paper px-4 py-6 text-center text-sm text-muted">Belum ada barang ditawarkan. Jadilah yang pertama menawarkan!</p>
        )}
      </section>

      {market.sold.length > 0 && (
        <details className="rounded-2xl border border-line bg-card p-3">
          <summary className="cursor-pointer text-sm font-bold text-heading">Riwayat ditukar ({market.sold.length})</summary>
          <ul className="mt-2 space-y-1 text-xs text-ink">
            {market.sold.map((s, i) => (
              <li key={i} className="flex justify-between">
                <span>{itemOf(s.item)?.label ?? s.item}</span>
                <span className="text-muted">+{Math.floor(s.price * 0.9)} poin</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-xs text-muted">Aturan: 10–5.000 poin, pemilik barang menerima 90% (10% hangus), barang edisi terbatas tetap membawa nomornya. Poin tidak bisa dibeli dengan uang.</p>
      <p className="rounded-2xl bg-paper px-4 py-3 text-center text-xs font-semibold text-heading">🪙 Poin dan barang koleksi hanya untuk main di EClub, tidak bisa diuangkan.</p>
    </div>
  );
}
