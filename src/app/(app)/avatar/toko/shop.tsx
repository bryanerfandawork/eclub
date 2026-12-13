"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Coins, Lock, Sparkles } from "lucide-react";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { SHOP_ITEMS, SLOT_LABEL, type AvatarConfig, type WearSlot } from "@/lib/avatar";
import type { AvatarShop } from "@/lib/game-server";
import { buyAvatarItem, wearAvatarItem } from "@/app/actions/avatar";
import { toast } from "@/components/toast";

const SLOTS: WearSlot[] = ["head", "face", "item"];

/** Toko Avatar: coba (pratinjau) gratis untuk semua, beli dengan poin khusus Plus. */
export function ShopView({ a, shop }: { a: AvatarConfig; shop: AvatarShop }) {
  const [wear, setWear] = useState(a.wear);
  const [saved, setSaved] = useState(a.wear);
  const [owned, setOwned] = useState(shop.owned);
  const [balance, setBalance] = useState(shop.balance);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const preview = { ...a, wear };

  const tryOn = (slot: WearSlot, key: string) => setWear((w) => ({ ...w, [slot]: w[slot] === key ? undefined : key }));

  const act = (key: string, slot: WearSlot) => {
    const has = owned.includes(key);
    setBusy(key);
    start(async () => {
      if (has) {
        const on = saved[slot] === key && wear[slot] === key;
        const r = await wearAvatarItem(slot, on ? null : key);
        if (!r.ok) toast(r.error ?? "Gagal.", "error");
        else {
          setSaved((w) => ({ ...w, [slot]: on ? undefined : key }));
          setWear((w) => ({ ...w, [slot]: on ? undefined : key }));
          toast(on ? "Dilepas ✓" : "Dipakai ✓");
        }
      } else {
        const r = await buyAvatarItem(key);
        if (!r.ok) toast(r.error ?? "Gagal membeli.", "error");
        else {
          setOwned((o) => [...o, key]);
          setBalance((b) => (typeof r.left === "number" ? r.left : b - (shop.prices[key] ?? 0)));
          setSaved((w) => ({ ...w, [slot]: key }));
          setWear((w) => ({ ...w, [slot]: key }));
          toast("Terbeli & langsung dipakai 🎉");
        }
      }
      setBusy(null);
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-6">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#FBE9D0] to-[#F4D9B4] p-5 text-center shadow-soft">
          <TemanTumbuh a={preview} mood="girang" size={150} className="mx-auto" />
          <p className="mt-1 font-bold text-heading">{a.name}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-sm font-bold text-brand">
            <Coins className="h-4 w-4 text-gold" /> {balance.toLocaleString("id-ID")} poin
          </p>
          <p className="mt-1 text-[11px] text-muted">Poin datang dari laporan harian & misi. Belanja tidak menurunkan level.</p>
        </div>
        {!shop.canBuy && (
          <Link href="/fitur-plus" className="mt-3 flex items-center gap-2 rounded-2xl border border-gold/50 bg-gold-soft/50 p-3 text-sm text-heading">
            <Lock className="h-4 w-4 shrink-0 text-gold" />
            <span>
              Coba semua barang gratis. <b>Belanja dengan poin khusus member Plus.</b>
            </span>
          </Link>
        )}
        {shop.canBuy && !shop.ready && <p className="mt-3 rounded-2xl bg-gold-soft px-4 py-3 text-xs text-heading">Toko bisa dicoba. Belanja aktif setelah admin menjalankan SQL 085.</p>}
      </aside>

      <div className="space-y-6">
        {SLOTS.map((slot) => (
          <section key={slot}>
            <h2 className="mb-2 text-sm font-bold text-heading">{SLOT_LABEL[slot]}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SHOP_ITEMS.filter((i) => i.slot === slot).map((it) => {
                const has = owned.includes(it.key);
                const worn = saved[slot] === it.key;
                const price = shop.prices[it.key] ?? it.price;
                const short = !has && balance < price;
                const thumb = { ...a, wear: { [slot]: it.key } };
                return (
                  <div key={it.key} className={`flex flex-col rounded-2xl border bg-card p-3 ${wear[slot] === it.key ? "border-brand shadow-soft" : "border-line"}`}>
                    <button type="button" onClick={() => tryOn(slot, it.key)} className="rounded-xl bg-paper py-1" aria-label={`Coba ${it.label}`}>
                      <TemanTumbuh a={thumb} mood="ceria" size={70} still className="mx-auto" />
                    </button>
                    <p className="mt-2 text-sm font-bold text-heading">{it.label}</p>
                    <p className="line-clamp-2 flex-1 text-[11px] text-muted">{it.note}</p>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      {has ? (
                        <span className="flex items-center gap-1 text-[11px] font-semibold text-success">
                          <Check className="h-3.5 w-3.5" /> Milikmu
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs font-bold text-brand">
                          <Coins className="h-3.5 w-3.5 text-gold" /> {price}
                        </span>
                      )}
                      {has ? (
                        <button type="button" disabled={busy === it.key} onClick={() => act(it.key, slot)} className={`rounded-full px-3 py-1 text-xs font-semibold ${worn ? "bg-paper text-muted" : "bg-brand text-white"}`}>
                          {worn ? "Lepas" : "Pakai"}
                        </button>
                      ) : shop.canBuy && shop.ready ? (
                        <button type="button" disabled={short || busy === it.key} onClick={() => act(it.key, slot)} className="rounded-full bg-gold px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">
                          {short ? "Kurang" : "Beli"}
                        </button>
                      ) : (
                        <button type="button" onClick={() => tryOn(slot, it.key)} className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-heading">
                          {wear[slot] === it.key ? "Dicoba" : "Coba"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Sparkles className="h-3.5 w-3.5 text-gold" /> Barang baru akan terus ditambah. Barang yang sudah dibeli tetap milikmu selamanya.
        </p>
      </div>
    </div>
  );
}
