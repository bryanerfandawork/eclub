"use client";

import { useEffect, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { Search } from "lucide-react";
import { addAsset, advanceToCapital, assetIncome, deleteAsset, depositHold, drawHold, repayAdvance, sellAsset, topUpAsset, updateAssetValue } from "@/app/actions/networth";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";
import { BOND_TYPES, FUND_TYPES, GOLD_TYPES } from "@/lib/instruments";
import { KINDS, fmtQty, groupOf, nowValue, paperGain, type Asset, type AssetGroup, type AssetKind } from "@/lib/networth";

type PocketOpt = { id: string; name: string; balance: number };
const rp = (n: number) => `${n < 0 ? "−" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;

function PocketSelect({ pockets, name = "pocket_id", label }: { pockets: PocketOpt[]; name?: string; label: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">{label}</span>
      <select name={name} className="input mt-1" defaultValue={pockets[0]?.id}>
        {pockets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {rp(p.balance)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Kartu sisa talangan satu buku usaha: kembalikan atau jadikan modal. */
export function AdvanceActions({ bookId, left, bizPockets, personal }: { bookId: string; left: number; bizPockets: PocketOpt[]; personal: PocketOpt[] }) {
  const [mode, setMode] = useState<"" | "repay" | "capital">("");
  const [s1, repay] = useActionState<FormState, FormData>(repayAdvance, {});
  const [s2, capital] = useActionState<FormState, FormData>(advanceToCapital, {});
  const state = mode === "repay" ? s1 : s2;
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setMode(mode === "repay" ? "" : "repay")} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${mode === "repay" ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
          ↩️ Kembalikan talangan
        </button>
        <button type="button" onClick={() => setMode(mode === "capital" ? "" : "capital")} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${mode === "capital" ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
          🌱 Jadikan tambahan modal
        </button>
      </div>
      {mode && (
        <form action={mode === "repay" ? repay : capital} className="mt-3 space-y-2.5 rounded-2xl bg-white p-3 ring-1 ring-line">
          <input type="hidden" name="book_id" value={bookId} />
          <MoneyInput name="amount" defaultValue={left} />
          {mode === "repay" ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <PocketSelect pockets={bizPockets} name="from" label="Diambil dari kas usaha" />
              <PocketSelect pockets={personal} name="to" label="Masuk ke kantong pribadi" />
            </div>
          ) : (
            <p className="text-xs text-muted">Talangan ini tidak perlu dikembalikan. Uang Anda dianggap sebagai modal tambahan di usaha, jadi piutang pribadi berkurang.</p>
          )}
          <FormMessage state={state} />
          <SubmitButton className="btn-primary w-full py-2.5">Simpan</SubmitButton>
        </form>
      )}
    </div>
  );
}

/** Uang usaha yang diterima di kantong pribadi: setor ke usaha atau anggap sudah diambil (SQL 071). */
export function HoldActions({ bookId, left, bizPockets, personal, owner }: { bookId: string; left: number; bizPockets: PocketOpt[]; personal: PocketOpt[]; owner: boolean }) {
  const [mode, setMode] = useState<"" | "deposit" | "draw">("");
  const [s1, deposit] = useActionState<FormState, FormData>(depositHold, {});
  const [s2, draw] = useActionState<FormState, FormData>(drawHold, {});
  const state = mode === "deposit" ? s1 : s2;
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setMode(mode === "deposit" ? "" : "deposit")} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${mode === "deposit" ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
          🏦 Setor ke usaha
        </button>
        {owner && (
          <button type="button" onClick={() => setMode(mode === "draw" ? "" : "draw")} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${mode === "draw" ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
            🧑‍💼 Anggap sudah saya ambil
          </button>
        )}
      </div>
      {mode && (
        <form action={mode === "deposit" ? deposit : draw} className="mt-3 space-y-2.5 rounded-2xl bg-white p-3 ring-1 ring-line">
          <input type="hidden" name="book_id" value={bookId} />
          <MoneyInput name="amount" defaultValue={left} />
          {mode === "deposit" ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <PocketSelect pockets={personal} name="from" label="Diambil dari kantong pribadi" />
              <PocketSelect pockets={bizPockets} name="to" label="Masuk ke kas usaha" />
            </div>
          ) : (
            <p className="text-xs text-muted">Uang ini tidak disetor. Dianggap sudah Anda ambil dari usaha (seperti gaji diri), jadi tetap di kantong pribadi dan menjadi milik Anda.</p>
          )}
          <FormMessage state={state} />
          <SubmitButton className="btn-primary w-full py-2.5">Simpan</SubmitButton>
        </form>
      )}
    </div>
  );
}

type Hit = { code: string; name: string };

function InstrumentSearch({ type, onPick }: { type: "stock" | "crypto"; onPick: (h: Hit) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/keuangan/instrumen?type=${type}&q=${encodeURIComponent(q)}`, { signal: ctl.signal })
        .then((r) => r.json())
        .then((j) => setHits(j.hits ?? []))
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q, type]);
  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9" placeholder={type === "stock" ? "Cari kode atau nama saham, misal BBRI / Telkom" : "Cari koin, misal bitcoin"} />
      </div>
      <div className="mt-2 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
        {hits.map((h) => (
          <button key={h.code} type="button" onClick={() => onPick(h)} className="rounded-full border border-line bg-white px-2.5 py-1 text-xs hover:border-gold">
            <b className="text-heading">{type === "stock" ? h.code : h.name}</b>
            {type === "stock" && <span className="text-muted"> · {h.name}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AddAsset({ pockets, locked, plus, start }: { pockets: PocketOpt[]; locked: string | null; plus: boolean; start?: AssetGroup }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(addAsset, {});
  const [group, setGroup] = useState<AssetGroup>(start ?? "invest");
  const [kind, setKind] = useState<AssetKind>("gold");
  const [name, setName] = useState("");
  const [ticker, setTicker] = useState("");
  const [qty, setQty] = useState("");
  const [mode, setMode] = useState<"have" | "buy">("have");
  const [price, setPrice] = useState<number | null>(null);
  const [gold, setGold] = useState<{ buy: number | null; source: string | null } | null>(null);
  const info = KINDS[kind];
  useEffect(() => {
    setPrice(null);
    if (!plus || !info.live) return;
    if (info.live !== "gold" && !ticker) return;
    fetch(`/api/keuangan/instrumen?type=${info.live}${ticker ? `&code=${encodeURIComponent(ticker)}` : ""}`)
      .then((r) => r.json())
      .then((j) => {
        setPrice(j.price ?? null);
        setGold(info.live === "gold" ? { buy: j.buy ?? null, source: j.source ?? null } : null);
      })
      .catch(() => {});
  }, [kind, ticker, plus, info.live]);
  useEffect(() => {
    if (state?.message) {
      setOpen(false);
      setName("");
      setTicker("");
      setQty("");
    }
  }, [state]);
  const q = Number(qty.replace(",", ".")) || 0;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-primary w-full py-3">
        + Catat aset atau investasi
      </button>
    );
  if (locked)
    return (
      <div className="rounded-2xl border border-gold bg-gold-soft/50 p-4 text-sm">
        <p className="text-heading">{locked}</p>
        <a href="/paket" className="btn-gold mt-3 w-full">Upgrade ke Plus</a>
      </div>
    );
  return (
    <form action={action} className="space-y-3 rounded-3xl border border-line bg-paper p-4">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="mode" value={group === "asset" ? "have" : mode} />
      <input type="hidden" name="ticker" value={ticker} />
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1">
        {(["invest", "asset", "debt"] as AssetGroup[]).map((g) => g === "debt" ? (
          <a key={g} href="/keuangan/tagihan#tambah" className="rounded-xl py-2 text-center text-sm font-semibold text-muted">💳 Utang</a>
        ) : (
          <button
            key={g}
            type="button"
            onClick={() => {
              setGroup(g);
              setKind((Object.keys(KINDS) as AssetKind[]).find((k) => KINDS[k].group === g)!);
              setTicker("");
              setName("");
            }}
            className={`rounded-xl py-2 text-sm font-semibold ${group === g ? "bg-brand text-white" : "text-muted"}`}
          >
            {g === "invest" ? "📈 Investasi" : g === "asset" ? "🏠 Aset" : "💳 Utang"}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(KINDS) as AssetKind[])
          .filter((k) => KINDS[k].group === group && k !== "receivable")
          .map((k) => (
            <button key={k} type="button" onClick={() => { setKind(k); setTicker(""); setName(""); }} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${kind === k ? "border-brand bg-white text-heading" : "border-line bg-white/60 text-ink"}`}>
              {KINDS[k].emoji} {KINDS[k].label}
            </button>
          ))}
      </div>
      <p className="text-xs text-muted">{info.hint}</p>

      {(kind === "stock" || kind === "crypto") && (
        <InstrumentSearch
          type={kind}
          onPick={(h) => {
            setTicker(h.code);
            setName(kind === "stock" ? `${h.code} · ${h.name}` : h.name);
          }}
        />
      )}
      {(kind === "gold" || kind === "fund" || kind === "bond") && (
        <div className="flex flex-wrap gap-1.5">
          {(kind === "gold" ? GOLD_TYPES : kind === "fund" ? FUND_TYPES : BOND_TYPES).map((t) => (
            <button key={t} type="button" onClick={() => setName(t)} className={`rounded-full border px-2.5 py-1 text-xs ${name === t ? "border-brand bg-white font-semibold" : "border-line bg-white/60"}`}>
              {t}
            </button>
          ))}
        </div>
      )}
      <input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="input" placeholder={kind === "stock" ? "Pilih saham di atas" : `Nama, misal: ${kind === "deposit" ? "Deposito BRI 6 bulan" : kind === "vehicle" ? "Motor Vario 2021" : kind === "loan" ? "KPR rumah" : info.label}`} />
      {info.qty && (
        <label className="block">
          <span className="text-xs font-medium text-muted">Jumlah ({info.unit}){kind === "stock" ? " · 1 lot = 100 lembar" : ""}</span>
          <input name="quantity" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} className="input mt-1" placeholder="0" />
        </label>
      )}
      {price && (
        <p className="rounded-xl bg-white px-3 py-2 text-xs text-heading">
          {kind === "gold" ? (
            <>
              Harga Antam hari ini: beli <b>{rp(gold?.buy ?? price)}</b>/gram · buyback <b>{rp(price)}</b>/gram
              {q > 0 && <> · nilai emas Anda (buyback) ≈ <b>{rp(price * q)}</b></>}
              {gold?.source && <span className="block text-muted">Sumber: {gold.source}</span>}
            </>
          ) : (
            <>
              Harga terkini: <b>{rp(price)}</b> per {info.unit}
              {q > 0 && <> · nilai sekarang ≈ <b>{rp(price * q)}</b></>}
            </>
          )}
        </p>
      )}

      {group !== "asset" && (
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 text-xs font-semibold">
          <button type="button" onClick={() => setMode("have")} className={`rounded-xl py-2 ${mode === "have" ? "bg-heading text-white" : "text-muted"}`}>
            {group === "debt" ? "Utang yang sudah ada" : "Sudah punya"}
          </button>
          <button type="button" onClick={() => setMode("buy")} className={`rounded-xl py-2 ${mode === "buy" ? "bg-heading text-white" : "text-muted"}`}>
            {group === "debt" ? "Baru pinjam, uang masuk kantong" : "Beli sekarang dari kantong"}
          </button>
        </div>
      )}
      <label className="block">
        <span className="text-xs font-medium text-muted">
          {group === "debt" ? (mode === "buy" ? "Uang pinjaman yang diterima" : "Sisa utang saat ini") : mode === "buy" && group === "invest" ? "Uang yang dipakai membeli" : "Nilai saat ini (perkiraan harga jual)"}
        </span>
        <div className="mt-1">
          <MoneyInput name="amount" key={price && q && mode === "have" ? `p${price}-${q}` : "m"} defaultValue={price && q && mode === "have" && group === "invest" ? Math.round(price * q) : undefined} />
        </div>
      </label>
      {group === "invest" && mode === "have" && (
        <label className="block">
          <span className="text-xs font-medium text-muted">Dulu dibeli seharga (total modal) · untuk menghitung untung/rugi</span>
          <div className="mt-1">
            <MoneyInput name="cost" placeholder="Kosongkan bila sama dengan nilai sekarang" />
          </div>
        </label>
      )}
      {mode === "buy" && group !== "asset" && <PocketSelect pockets={pockets} label={group === "debt" ? "Masuk ke kantong" : "Diambil dari kantong"} />}
      {(kind === "deposit" || kind === "bond" || kind === "loan") && (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-xs font-medium text-muted">{kind === "bond" ? "Kupon" : "Bunga"} % per tahun</span>
            <input name="rate" inputMode="decimal" className="input mt-1" placeholder="Misal 4,5" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted">{kind === "loan" ? "Lunas pada" : "Jatuh tempo"}</span>
            <input name="maturity_date" type="date" className="input mt-1" />
          </label>
        </div>
      )}
      <FormMessage state={state} />
      <div className="flex gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost flex-1">Batal</button>
        <SubmitButton className="btn-primary flex-1">Simpan</SubmitButton>
      </div>
    </form>
  );
}

type Act = "" | "value" | "add" | "income" | "sell" | "pay";

export function AssetRow({ a, pockets }: { a: Asset; pockets: PocketOpt[] }) {
  const [act, setAct] = useState<Act>("");
  const [s1, fValue] = useActionState<FormState, FormData>(updateAssetValue, {});
  const [s2, fAdd] = useActionState<FormState, FormData>(topUpAsset, {});
  const [s3, fIncome] = useActionState<FormState, FormData>(assetIncome, {});
  const [s4, fSell] = useActionState<FormState, FormData>(sellAsset, {});
  const [all, setAll] = useState(true);
  const info = KINDS[a.kind];
  const g = groupOf(a);
  const v = nowValue(a);
  const gain = paperGain(a);
  const pct = a.cost > 0 ? Math.round((gain / a.cost) * 1000) / 10 : 0;
  const state = act === "value" ? s1 : act === "add" || act === "pay" ? s2 : act === "income" ? s3 : act === "sell" ? s4 : {};
  const daysLeft = a.maturity_date ? Math.ceil((new Date(a.maturity_date + "T00:00:00+07:00").getTime() - Date.now()) / 86_400_000) : null;
  const acts: [Act, string][] =
    g === "debt"
      ? [["pay", "Bayar cicilan"], ["value", "Ubah sisa utang"]]
      : g === "invest"
        ? [["value", "Perbarui nilai"], ["add", "Beli lagi"], ["income", a.kind === "deposit" ? "Catat bunga" : a.kind === "bond" ? "Catat kupon" : "Catat hasil (dividen/bunga)"], ["sell", a.kind === "deposit" || a.kind === "bond" ? "Cairkan" : "Jual"]]
        : [["value", "Perbarui nilai"], ["sell", "Jual"]];
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-xl">{info.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-heading">{a.name}</span>
          <span className="block text-xs text-muted">
            {[info.label, a.quantity ? `${fmtQty(a.quantity)} ${a.unit ?? ""}` : null, a.rate ? `${String(a.rate).replace(".", ",")}%/thn` : null, daysLeft != null ? (daysLeft > 0 ? `jatuh tempo ${daysLeft} hari lagi` : "sudah jatuh tempo") : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {a.live && (
            <span className="mt-0.5 block text-[11px] text-success">
              ● {rp(a.live.price)}/{a.unit} · {a.live.source}
            </span>
          )}
        </span>
        <span className="text-right">
          <span className={`block text-sm font-bold ${g === "debt" ? "text-danger" : "text-heading"}`}>{g === "debt" ? "−" : ""}{rp(v)}</span>
          {g === "invest" && a.cost > 0 && (
            <span className={`block text-[11px] font-semibold ${gain >= 0 ? "text-success" : "text-danger"}`}>
              {gain >= 0 ? "▲" : "▼"} {rp(Math.abs(gain))} ({pct >= 0 ? "+" : ""}{String(pct).replace(".", ",")}%)
            </span>
          )}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 pl-[52px]">
        {acts.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setAct(act === k ? "" : k)} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${act === k ? "border-brand bg-brand text-white" : "border-line text-ink hover:bg-paper"}`}>
            {l}
          </button>
        ))}
        <form action={deleteAsset} data-confirm="Yakin hapus catatan ini? Riwayat transaksi di kantong tetap ada.">
          <input type="hidden" name="id" value={a.id} />
          <button className="rounded-full px-2.5 py-1 text-[11px] text-muted hover:text-danger">
            Hapus
          </button>
        </form>
      </div>
      {act && (
        <form action={act === "value" ? fValue : act === "add" || act === "pay" ? fAdd : act === "income" ? fIncome : fSell} className="mt-2 ml-[52px] space-y-2 rounded-2xl bg-paper p-3">
          <input type="hidden" name="id" value={a.id} />
          {act === "value" &&
            (a.quantity ? (
              <label className="block">
                <span className="text-xs text-muted">Harga terbaru per {a.unit}{a.live ? ` (saat ini ${rp(a.live.price)})` : ""}</span>
                <MoneyInput name="price" defaultValue={a.live?.price} />
              </label>
            ) : (
              <label className="block">
                <span className="text-xs text-muted">{g === "debt" ? "Sisa utang sekarang" : "Nilai sekarang"}</span>
                <MoneyInput name="value" defaultValue={a.value} />
              </label>
            ))}
          {(act === "add" || act === "pay" || act === "income") && (
            <>
              <MoneyInput name="amount" placeholder={act === "pay" ? "Nominal cicilan" : act === "income" ? "Uang yang diterima" : "Uang yang dipakai membeli"} />
              {act === "add" && a.quantity != null && <input name="quantity" inputMode="decimal" className="input" placeholder={`Tambahan ${a.unit ?? "jumlah"}`} />}
              <PocketSelect pockets={pockets} label={act === "income" ? "Masuk ke kantong" : "Dari kantong"} />
              {act === "income" && <p className="text-[11px] text-muted">Dicatat sebagai penghasilan pasif (Hasil investasi).</p>}
            </>
          )}
          {act === "sell" && (
            <>
              {a.quantity ? (
                <div className="flex gap-2 text-xs">
                  <button type="button" onClick={() => setAll(true)} className={`rounded-full border px-3 py-1 ${all ? "border-brand bg-white font-semibold" : "border-line"}`}>Semua ({fmtQty(a.quantity)} {a.unit})</button>
                  <button type="button" onClick={() => setAll(false)} className={`rounded-full border px-3 py-1 ${!all ? "border-brand bg-white font-semibold" : "border-line"}`}>Sebagian</button>
                </div>
              ) : null}
              {all && <input type="hidden" name="all" value="1" />}
              {!all && <input name="quantity" inputMode="decimal" className="input" placeholder={`Jumlah ${a.unit} yang dijual`} />}
              <MoneyInput name="amount" placeholder="Uang yang Anda terima" defaultValue={all ? v : undefined} />
              <PocketSelect pockets={pockets} label="Masuk ke kantong" />
              <p className="text-[11px] text-muted">Selisih dengan harga beli otomatis dicatat sebagai untung (penghasilan pasif) atau rugi.</p>
            </>
          )}
          <FormMessage state={state} />
          <SubmitButton className="btn-primary w-full py-2">Simpan</SubmitButton>
        </form>
      )}
    </li>
  );
}
