"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Coins, Gift, Lock, Sparkles } from "lucide-react";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { RARITY, SETS, SHOP_ITEMS, SLOT_LABEL, itemOf, type AvatarConfig, type WearSlot } from "@/lib/avatar";
import type { AvatarShop } from "@/lib/game-server";
import { answerGift, buyAvatarItem, claimSet, sendGift, wearAvatarItem } from "@/app/actions/avatar";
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
  const [giftFor, setGiftFor] = useState<string | null>(null);
  const [giftsIn, setGiftsIn] = useState(shop.giftsIn);
  const [giftsOut, setGiftsOut] = useState(shop.giftsOut);
  const [claimed, setClaimed] = useState(shop.setsClaimed);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const tgl = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

  const doGift = (key: string, form: HTMLFormElement) => {
    const fd = new FormData(form);
    setBusy(key);
    start(async () => {
      const r = await sendGift(key, String(fd.get("u") ?? ""), String(fd.get("note") ?? ""));
      setBusy(null);
      if (!r.ok) return toast(r.error ?? "Gagal mengirim.", "error");
      setGiftFor(null);
      setGiftsOut((g) => [...g, { id: `new-${key}`, item: key, to: r.to ?? "teman", created_at: new Date().toISOString() }]);
      toast(`Hadiah terkirim ke ${r.to ?? "teman"}. Menunggu diterima 🎁`);
    });
  };
  const answer = (id: string, accept: boolean, mine = false) =>
    start(async () => {
      const r = await answerGift(id, accept);
      if (!r.ok) return toast(r.error ?? "Gagal.", "error");
      if (mine) {
        setGiftsOut((g) => g.filter((x) => x.id !== id));
        return toast("Kiriman dibatalkan.");
      }
      const g = giftsIn.find((x) => x.id === id);
      setGiftsIn((list) => list.filter((x) => x.id !== id));
      if (accept && g) setOwned((o) => [...o, g.item]);
      toast(accept ? "Hadiah diterima 🎉 Sekarang milikmu." : "Hadiah ditolak.");
    });
  const takeSet = (key: string) =>
    start(async () => {
      const r = await claimSet(key);
      if (!r.ok) return toast(r.error ?? "Gagal.", "error");
      setClaimed((c) => [...c, key]);
      setBalance((b) => b + (r.points ?? 0));
      toast(`Bonus set +${r.points} poin! 🎉`);
    });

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
        <Link href="/avatar/pasar" className="mt-3 flex items-center gap-2 rounded-2xl border border-line bg-card p-3 text-sm text-heading hover:shadow-soft">
          <span className="text-lg">🪙</span>
          <span className="flex-1">
            <b>Pasar Koleksi</b>
            <span className="block text-xs text-muted">Jual-beli barang dengan member lain</span>
          </span>
          <span className="text-brand">›</span>
        </Link>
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
        {(giftsIn.length > 0 || giftsOut.length > 0) && (
          <section id="hadiah" className="scroll-mt-24 space-y-2">
            {giftsIn.map((g) => (
              <div key={g.id} className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/40 p-3">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-white">
                  <TemanTumbuh a={{ ...a, wear: { [itemOf(g.item)?.slot ?? "item"]: g.item } }} size={46} still />
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <b className="block text-heading">🎁 {g.from} mengirim {itemOf(g.item)?.label ?? "hadiah"}</b>
                  {g.note && <span className="block text-xs text-muted">“{g.note}”</span>}
                </span>
                <button type="button" onClick={() => answer(g.id, true)} className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">Terima</button>
                <button type="button" onClick={() => answer(g.id, false)} className="text-xs font-semibold text-muted">Tolak</button>
              </div>
            ))}
            {giftsOut.map((g) => (
              <p key={g.id} className="flex items-center justify-between rounded-xl bg-paper px-3 py-2 text-xs text-muted">
                <span>Menunggu {g.to} menerima {itemOf(g.item)?.label}</span>
                {!g.id.startsWith("new-") && (
                  <button type="button" onClick={() => answer(g.id, false, true)} className="font-semibold text-brand">Batalkan</button>
                )}
              </p>
            ))}
          </section>
        )}

        <details className="group rounded-2xl border border-line bg-card p-3">
          <summary className="cursor-pointer text-sm font-bold text-heading">
            📒 Album koleksi <span className="font-normal text-muted">· {SETS.filter((x) => x.items.every((k) => owned.includes(k))).length}/{SETS.length} set lengkap, bonus poin tiap set</span>
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {SETS.map((set) => {
              const got = set.items.filter((k) => owned.includes(k)).length;
              const full = got === set.items.length;
              const done = claimed.includes(set.key);
              return (
                <div key={set.key} className={`rounded-2xl border p-3 ${full ? "border-gold/60 bg-gold-soft/30" : "border-line bg-card"}`}>
                  <div className="flex items-center justify-between text-sm">
                    <b className="text-heading">
                      {set.emoji} {set.label}
                    </b>
                    <span className="text-xs text-muted">
                      {got}/{set.items.length}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {set.items.map((k) => (
                      <span key={k} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${owned.includes(k) ? "bg-success/15 text-success" : "bg-paper text-muted"}`}>
                        {itemOf(k)?.label}
                      </span>
                    ))}
                  </div>
                  {full && !done && shop.collect && (
                    <button type="button" onClick={() => takeSet(set.key)} className="mt-2 w-full rounded-full bg-gold py-1.5 text-xs font-bold text-white">
                      Ambil bonus +{set.bonus} poin
                    </button>
                  )}
                  {done && <p className="mt-2 text-center text-[11px] font-semibold text-success">✓ Bonus sudah diambil</p>}
                  {!full && <p className="mt-1.5 text-[10px] text-muted">Lengkapi untuk bonus +{set.bonus} poin</p>}
                </div>
              );
            })}
          </div>
        </details>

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
                const soon = !!it.limited?.from && today < it.limited.from;
                const over = !!it.limited?.until && today > it.limited.until;
                const closed = soon || over || (!!it.limited && (shop.sold[it.key] ?? 0) >= it.limited.max);
                return (
                  <div key={it.key} className={`flex flex-col rounded-2xl border bg-card p-3 ${wear[slot] === it.key ? "border-brand shadow-soft" : "border-line"}`}>
                    <button type="button" onClick={() => tryOn(slot, it.key)} className="rounded-xl bg-paper py-1" aria-label={`Coba ${it.label}`}>
                      <TemanTumbuh a={thumb} mood="ceria" size={70} still className="mx-auto" />
                    </button>
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${RARITY[it.rarity].cls}`}>{RARITY[it.rarity].label}</span>
                      {it.limited && <span className="rounded-full bg-brand/10 px-1.5 py-0.5 text-[9px] font-bold text-brand uppercase">{it.limited.label}</span>}
                      {has && shop.editions[it.key] && <span className="text-[10px] font-bold text-gold">#{shop.editions[it.key]}</span>}
                    </div>
                    <p className="mt-1 text-sm font-bold text-heading">{it.label}</p>
                    <p className="line-clamp-2 flex-1 text-[11px] text-muted">{it.note}</p>
                    {it.limited && !has && (
                      <p className="mt-0.5 text-[10px] font-semibold text-brand">
                        {soon ? `Mulai ${tgl(it.limited.from!)}` : over ? "Masa jual berakhir" : `Sisa ${Math.max(0, it.limited.max - (shop.sold[it.key] ?? 0))} dari ${it.limited.max}`}
                      </p>
                    )}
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
                        <button type="button" disabled={closed || short || busy === it.key} onClick={() => act(it.key, slot)} className="rounded-full bg-gold px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">
                          {closed ? (soon ? "Segera" : "Habis") : short ? "Kurang" : "Beli"}
                        </button>
                      ) : (
                        <button type="button" onClick={() => tryOn(slot, it.key)} className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-heading">
                          {wear[slot] === it.key ? "Dicoba" : "Coba"}
                        </button>
                      )}
                    </div>
                    {has && shop.listed.includes(it.key) && <p className="mt-2 text-[11px] font-semibold text-gold">🪙 Sedang dijual di Pasar</p>}
                    {has && shop.canBuy && shop.collect && !shop.listed.includes(it.key) && !giftsOut.some((g) => g.item === it.key) && (
                      giftFor === it.key ? (
                        <form
                          className="mt-2 space-y-1.5"
                          onSubmit={(e) => {
                            e.preventDefault();
                            doGift(it.key, e.currentTarget);
                          }}
                          data-no-busy
                        >
                          <input name="u" required placeholder="username teman" className="input py-1.5 text-xs" autoComplete="off" />
                          <input name="note" maxLength={120} placeholder="Pesan (boleh kosong)" className="input py-1.5 text-xs" />
                          <div className="flex gap-1.5">
                            <button disabled={busy === it.key} className="flex-1 rounded-full bg-brand py-1 text-xs font-semibold text-white">Kirim</button>
                            <button type="button" onClick={() => setGiftFor(null)} className="rounded-full px-2 text-xs text-muted">Batal</button>
                          </div>
                        </form>
                      ) : (
                        <button type="button" onClick={() => setGiftFor(it.key)} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand">
                          <Gift className="h-3.5 w-3.5" /> Hadiahkan ke teman
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Sparkles className="h-3.5 w-3.5 text-gold" /> Barang baru & edisi terbatas terus ditambah. Barang milikmu bisa dihadiahkan ke teman atau dijual di Pasar (Plus).
        </p>
      </div>
    </div>
  );
}
