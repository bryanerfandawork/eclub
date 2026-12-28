"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Coins, Gift, Lock, Sparkles, X, ZoomIn } from "lucide-react";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { itemFits, RARITY, SETS, SHOP_ITEMS, SLOT_LABEL, itemOf, type AvatarConfig, type ShopSlot, type Wear } from "@/lib/avatar";
import type { AvatarShop } from "@/lib/game-server";
import { answerGift, buyAvatarItem, claimSet, sendGift, wearAvatarItem } from "@/app/actions/avatar";
import { toast } from "@/components/toast";
import { BackLayer } from "@/lib/back-layer";

const SLOTS: ShopSlot[] = ["head", "face", "body", "item", "move"];

/** Pakaian satu set: satu barang per tempat (tidak saling tumpang tindih). */
function wearOfSet(items: string[]): Wear {
  const w: Wear = {};
  for (const k of items) {
    const s = itemOf(k)?.slot;
    if (s && s !== "move" && !w[s]) w[s] = k;
  }
  return w;
}

/** Gambar besar: ketuk gambar barang untuk melihat detail ornamennya. Gerakan diputar berulang. */
function Zoom({ a, title, sub, move, onClose, children }: { a: AvatarConfig; title: string; sub?: string; move?: string; onClose: () => void; children?: React.ReactNode }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-3 sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <div className="w-full max-w-sm rounded-3xl bg-card p-5 text-center shadow-lift" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full bg-paper">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-auto -mt-4 grid h-[300px] items-end justify-items-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#FBE9D0] to-[#F4D9B4] pb-4">
          <div key={n} className={move ? `tr-${move}` : ""} onAnimationEnd={() => move && setTimeout(() => setN((x) => x + 1), 600)}>
            <TemanTumbuh a={a} mood="girang" size={210} still={!!move} />
          </div>
        </div>
        <p className="mt-3 text-lg font-bold text-heading">{title}</p>
        {sub && <p className="text-sm text-muted">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

/** Toko Avatar: coba (pratinjau) gratis untuk semua, tukar poin khusus Plus. Tidak ada rupiah. */
export function ShopView({ islam, a, shop }: { /** Barang khas Islam ditampilkan. */ islam: boolean; a: AvatarConfig; shop: AvatarShop }) {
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
  const [zoom, setZoom] = useState<{ a: AvatarConfig; title: string; sub?: string; move?: string } | null>(null);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const tgl = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric" });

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
  const [semua, setSemua] = useState(false);
  const cocok = (key: string) => semua || owned.includes(key) || itemFits(key, a.gender, islam);
  const sets = SETS.filter((x) => x.key !== "lebaran" || islam || x.items.some((k) => owned.includes(k)));
  const takeSet = (key: string) =>
    start(async () => {
      const r = await claimSet(key);
      if (!r.ok) return toast(r.error ?? "Gagal.", "error");
      setClaimed((c) => [...c, key]);
      setBalance((b) => b + (r.points ?? 0));
      toast(`Bonus set +${r.points} poin! 🎉`);
    });

  const tryOn = (slot: ShopSlot, key: string) => {
    if (slot !== "move") setWear((w) => ({ ...w, [slot]: w[slot] === key ? undefined : key }));
  };
  const look = (key: string) => {
    const it = itemOf(key);
    if (!it) return;
    if (it.slot !== "move") setWear((w) => ({ ...w, [it.slot]: key }));
    const w = it.slot === "move" ? wear : { ...wear, [it.slot]: key };
    setZoom({ a: { ...a, wear: w }, title: it.label, sub: `${RARITY[it.rarity].label} · ${it.note}`, move: it.slot === "move" ? key.slice(6) : undefined });
  };

  const act = (key: string, slot: ShopSlot) => {
    const has = owned.includes(key);
    setBusy(key);
    start(async () => {
      if (has && slot === "move") {
        setBusy(null);
        return look(key);
      }
      if (has && slot !== "move") {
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
        if (!r.ok) toast(r.error ?? "Gagal menukar.", "error");
        else {
          setOwned((o) => [...o, key]);
          setBalance((b) => (typeof r.left === "number" ? r.left : b - (shop.prices[key] ?? 0)));
          if (slot === "move") toast("Gerakan didapat 🎉 Tombolnya muncul di Taman Tumbuh.");
          else {
            setSaved((w) => ({ ...w, [slot]: key }));
            setWear((w) => ({ ...w, [slot]: key }));
            toast("Berhasil ditukar & langsung dipakai 🎉");
          }
        }
      }
      setBusy(null);
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-6">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#FBE9D0] to-[#F4D9B4] p-5 text-center shadow-soft">
          <button type="button" onClick={() => setZoom({ a: preview, title: a.name, sub: "Gaya yang sedang dicoba" })} className="mx-auto block" aria-label="Lihat besar">
            <TemanTumbuh a={preview} mood="girang" size={150} className="mx-auto" />
          </button>
          <p className="mt-1 font-bold text-heading">{a.name}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-sm font-bold text-brand">
            <Coins className="h-4 w-4 text-gold" /> {balance.toLocaleString("id-ID")} poin
          </p>
          <p className="mt-1 text-[11px] text-muted">Poin datang dari laporan harian & misi. Belanja tidak menurunkan level.</p>
          <p className="mt-2 rounded-xl bg-white/70 px-2 py-1.5 text-[11px] text-heading">Pakai sekaligus tanpa tumpang tindih: 1 kepala, 1 wajah, 1 baju, 1 barang bawaan. Ketuk gambar untuk memperbesar.</p>
        </div>
        <Link href="/avatar/tukar" className="mt-3 flex items-center gap-2 rounded-2xl border border-line bg-card p-3 text-sm text-heading hover:shadow-soft">
          <span className="text-lg">🪙</span>
          <span className="flex-1">
            <b>Tukar Koleksi</b>
            <span className="block text-xs text-muted">Tawarkan & tukar barang dengan member lain</span>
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
            📒 Album koleksi <span className="font-normal text-muted">· {sets.filter((x) => x.items.every((k) => owned.includes(k))).length}/{sets.length} set lengkap, bonus poin tiap set</span>
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {sets.map((set) => {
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
                  <div className="mt-2 flex items-end gap-2">
                    <button type="button" onClick={() => setZoom({ a: { ...a, wear: wearOfSet(set.items) }, title: set.label, sub: set.items.map((k) => itemOf(k)?.label).join(" · ") })} className="relative shrink-0 rounded-xl bg-gradient-to-b from-[#FBE9D0] to-[#F4D9B4] px-1 pt-1" aria-label={`Lihat ${set.label}`}>
                      <TemanTumbuh a={{ ...a, wear: wearOfSet(set.items) }} mood="girang" size={64} still className={full ? "" : "opacity-80"} />
                      <ZoomIn className="absolute right-1 bottom-1 h-3.5 w-3.5 text-muted" />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                      {set.items.map((k) => {
                        const it = itemOf(k);
                        const mine = owned.includes(k);
                        return (
                          <button key={k} type="button" onClick={() => look(k)} className={`flex flex-col items-center rounded-xl px-1 pt-0.5 pb-1 ${mine ? "bg-success/10" : "bg-paper"}`} title={it?.label}>
                            <TemanTumbuh a={{ ...a, wear: it && it.slot !== "move" ? { [it.slot]: k } : {} }} size={30} still className={mine ? "" : "opacity-40 grayscale"} />
                            <span className={`max-w-[64px] truncate text-[9px] font-semibold ${mine ? "text-success" : "text-muted"}`}>
                              {mine ? "✓ " : ""}
                              {it?.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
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
            <h2 className="mb-2 text-sm font-bold text-heading">
              {SLOT_LABEL[slot]}
              {slot === "body" && <span className="ml-1 text-xs font-normal text-muted">· menggantikan baju bawaan</span>}
              {slot === "move" && <span className="ml-1 text-xs font-normal text-muted">· tukar sekali, tombolnya muncul di Taman Tumbuh</span>}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SHOP_ITEMS.filter((i) => i.slot === slot && cocok(i.key)).map((it) => {
                const has = owned.includes(it.key);
                const ws = slot === "move" ? null : slot;
                const worn = !!ws && saved[ws] === it.key;
                const trying = !!ws && wear[ws] === it.key;
                const price = shop.prices[it.key] ?? it.price;
                const short = !has && balance < price;
                const thumb = { ...a, wear: ws ? { [ws]: it.key } : {} };
                const soon = !!it.limited?.from && today < it.limited.from;
                const over = !!it.limited?.until && today > it.limited.until;
                const closed = soon || over || (!!it.limited && (shop.sold[it.key] ?? 0) >= it.limited.max);
                return (
                  <div key={it.key} className={`flex flex-col rounded-2xl border bg-card p-3 ${trying ? "border-brand shadow-soft" : "border-line"}`}>
                    <button type="button" onClick={() => look(it.key)} className="relative rounded-xl bg-paper py-1" aria-label={`Lihat besar ${it.label}`}>
                      <TemanTumbuh a={thumb} mood="ceria" size={70} still className="mx-auto" />
                      <span className="absolute right-1.5 bottom-1.5 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-muted shadow-sm">
                        {slot === "move" ? <span className="text-[11px]">▶</span> : <ZoomIn className="h-3.5 w-3.5" />}
                      </span>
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
                        {soon ? `Mulai ${tgl(it.limited.from!)}` : over ? "Masa tukar berakhir" : `Sisa ${Math.max(0, it.limited.max - (shop.sold[it.key] ?? 0))} dari ${it.limited.max}`}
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
                      {has && slot === "move" ? (
                        <button type="button" onClick={() => look(it.key)} className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-heading">
                          Putar
                        </button>
                      ) : has ? (
                        <button type="button" disabled={busy === it.key} onClick={() => act(it.key, slot)} className={`rounded-full px-3 py-1 text-xs font-semibold ${worn ? "bg-paper text-muted" : "bg-brand text-white"}`}>
                          {worn ? "Lepas" : "Pakai"}
                        </button>
                      ) : shop.canBuy && shop.ready ? (
                        <button type="button" disabled={closed || short || busy === it.key} onClick={() => act(it.key, slot)} className="rounded-full bg-gold px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">
                          {closed ? (soon ? "Segera" : "Habis") : short ? "Kurang" : "Tukar"}
                        </button>
                      ) : (
                        <button type="button" onClick={() => (slot === "move" ? look(it.key) : tryOn(slot, it.key))} className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-heading">
                          {slot === "move" ? "Lihat" : trying ? "Dicoba" : "Coba"}
                        </button>
                      )}
                    </div>
                    {has && shop.listed.includes(it.key) && <p className="mt-2 text-[11px] font-semibold text-gold">🪙 Sedang ditawarkan di Tukar Koleksi</p>}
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
        {!semua && SHOP_ITEMS.some((i) => !cocok(i.key)) && (
          <button type="button" data-no-busy onClick={() => setSemua(true)} className="btn-ghost w-full text-sm">
            Tampilkan semua barang, misalnya untuk hadiah
          </button>
        )}
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Sparkles className="h-3.5 w-3.5 text-gold" /> Barang baru & edisi terbatas terus ditambah. Barang milikmu bisa dihadiahkan ke teman atau ditawarkan di Tukar Koleksi (Plus).
        </p>
        <p className="rounded-2xl bg-paper px-4 py-3 text-center text-xs font-semibold text-heading">🪙 Poin dan barang koleksi hanya untuk main di EClub, tidak bisa diuangkan.</p>
      </div>
      {zoom && <Zoom a={zoom.a} title={zoom.title} sub={zoom.sub} move={zoom.move} onClose={() => setZoom(null)} />}
    </div>
  );
}
