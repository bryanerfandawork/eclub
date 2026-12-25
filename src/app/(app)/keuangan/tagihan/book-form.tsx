"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Camera, Sparkles } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { addBookDebt, moveOldLoans } from "@/app/actions/book-debts";
import { shrink } from "@/components/finance/smart-bar";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";
import type { BookKind, Cat } from "@/lib/finance";
import { PocketSelect, type PocketOpt } from "./client";

type Side = "owe" | "lend";
type Type = { key: string; emoji: string; label: string; hint: string; who: string; wa: string; loan?: boolean; only?: BookKind[] };
const TYPES: Record<Side, Type[]> = {
  owe: [
    { key: "supplier", emoji: "🧺", label: "Supplier / barang", hint: "Barang sudah diterima, uangnya belum dibayar.", who: "Nama supplier, misal: Bu Sri", wa: "", only: ["business"] },
    { key: "sewa", emoji: "🏪", label: "Sewa tempat", hint: "Sewa yang harus dibayar.", who: "Nama pemilik tempat", wa: "" },
    { key: "tagihan", emoji: "🧾", label: "Tagihan lain", hint: "Listrik, iklan, jasa, atau biaya lain yang belum dibayar.", who: "Dibayar ke siapa?", wa: "" },
    { key: "pinjaman", emoji: "🏦", label: "Pinjaman uang", hint: "Uang dari bank, koperasi, atau orang lain yang harus dikembalikan.", who: "Nama bank atau orangnya", wa: "", loan: true },
  ],
  lend: [
    { key: "pelanggan", emoji: "🧍", label: "Pelanggan belum bayar", hint: "Barang atau jasa sudah diberikan, uangnya belum diterima semua.", who: "Nama pelanggan", wa: "x", only: ["business"] },
    { key: "karyawan", emoji: "👷", label: "Kasbon karyawan", hint: "Bisa dipotong otomatis saat gajian.", who: "Nama karyawan", wa: "x", loan: true, only: ["business"] },
    { key: "iuran", emoji: "🧾", label: "Iuran belum dibayar", hint: "Anggota yang belum menyetor iuran.", who: "Nama anggota", wa: "x", only: ["fund"] },
    { key: "arisan", emoji: "🔄", label: "Arisan belum disetor", hint: "Anggota yang belum menyetor arisan.", who: "Nama anggota", wa: "x", only: ["fund"] },
    { key: "meminjamkan", emoji: "🤲", label: "Uang dipinjam orang", hint: "Uang buku ini yang harus dikembalikan.", who: "Dipinjam siapa?", wa: "x", loan: true },
  ],
};
type Parsed = { party?: string; amount?: number; due?: string; name?: string; wa?: string };
type Start = { side: Side; type?: string; staff?: string };

/** Catat yang harus dibayar atau harus diterima oleh satu buku (usaha, keluarga, kas). */
export function AddBookDebt({ book, pockets, staff, cats, locked, start, ai, gajiHref }: { book: { id: string; name: string; kind: BookKind }; pockets: PocketOpt[]; staff: { id: string; name: string }[]; cats: Cat[]; locked: string | null; start?: Start; /** Pro AI: foto nota mengisi formulir. */ ai: "on" | "upsell" | "off"; gajiHref: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(addBookDebt, {});
  const [open, setOpen] = useState(!!start);
  const [side, setSide] = useState<Side>(start?.side ?? "owe");
  const list = TYPES[side].filter((t) => !t.only || t.only.includes(book.kind));
  const [type, setType] = useState(start?.type ?? "");
  const t = list.find((x) => x.key === type) ?? list[0];
  const [monthly, setMonthly] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [staffId, setStaffId] = useState(start?.staff ?? "");
  const [fill, setFill] = useState<Parsed & { rev: number }>({ rev: 0 });
  const [busy, setBusy] = useState(false);
  const [aiErr, setAiErr] = useState("");
  useEffect(() => {
    if (state?.message) setOpen(false);
  }, [state]);

  const readPhoto = async (file: File) => {
    setBusy(true);
    setAiErr("");
    try {
      const img = await shrink(file);
      const res = await fetch("/api/ai/nota-utang", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: img.data, media: img.media }) });
      const j = (await res.json()) as { fields?: Parsed; error?: string };
      if (!res.ok || !j.fields?.amount) setAiErr(j.error ?? "Belum terbaca. Coba foto lebih dekat, atau isi manual.");
      else setFill((v) => ({ ...j.fields, rev: v.rev + 1 }));
    } catch {
      setAiErr("Koneksi terputus. Coba lagi.");
    }
    setBusy(false);
  };

  if (!open)
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setSide("owe"); setType(""); setOpen(true); }} className="btn-primary py-3">+ Harus dibayar</button>
          <button type="button" onClick={() => { setSide("lend"); setType(""); setOpen(true); }} className="btn-gold py-3">+ Harus diterima</button>
        </div>
        {state?.message && <FormMessage state={state} />}
      </div>
    );
  if (locked)
    return (
      <div className="rounded-2xl border border-gold bg-gold-soft/50 p-4 text-sm">
        <p className="text-heading">{locked}</p>
        <Link href="/paket" className="btn-gold mt-3 w-full">Lihat Plus</Link>
      </div>
    );
  const loan = !!t.loan;
  return (
    <form action={action} className="space-y-3 rounded-3xl border border-line bg-paper p-4">
      <input type="hidden" name="book" value={book.id} />
      <input type="hidden" name="type" value={t.key} />
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1">
        {([["owe", "🧾 Harus dibayar"], ["lend", "🤲 Harus diterima"]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setSide(k); setType(""); }} className={`rounded-xl py-2 text-sm font-semibold ${side === k ? "bg-brand text-white" : "text-muted"}`}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {list.map((x) => (
          <button key={x.key} type="button" onClick={() => setType(x.key)} className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm font-semibold ${t.key === x.key ? "border-brand bg-white text-heading ring-1 ring-brand" : "border-line bg-white/60 text-ink"}`}>
            <span className="text-xl" aria-hidden>{x.emoji}</span> <span className="leading-tight">{x.label}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">{t.hint}</p>
      {side === "owe" && gajiHref && (
        <p className="rounded-xl bg-white px-3 py-2 text-xs text-muted">👷 Gaji karyawan tidak perlu dicatat di sini. Siapkan di <Link href={gajiHref} className="font-semibold text-brand">Penggajian</Link>, lalu yang belum dibayar muncul sendiri di atas.</p>
      )}

      {side === "owe" && !loan && ai !== "off" && (
        <div className="rounded-2xl border border-gold/50 bg-gold-soft/40 p-3">
          {ai === "on" ? (
            <label className={`flex cursor-pointer items-center justify-center gap-2 text-sm font-semibold text-heading ${busy ? "opacity-60" : ""}`}>
              <Camera className="h-4 w-4 text-gold" /> {busy ? "Membaca nota…" : "Foto nota, isian terisi sendiri"}
              <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => e.target.files?.[0] && readPhoto(e.target.files[0])} />
            </label>
          ) : (
            <Link href="/paket" className="flex items-center justify-center gap-2 text-sm font-semibold text-heading"><Sparkles className="h-4 w-4 text-gold" /> Foto nota, isian terisi sendiri (Pro AI)</Link>
          )}
          {aiErr && <p className="mt-2 text-xs text-danger">{aiErr}</p>}
          {fill.rev > 0 && !aiErr && <p className="mt-2 text-xs text-muted">Sudah terisi. Periksa dulu sebelum menyimpan.</p>}
        </div>
      )}

      <div key={`f${fill.rev}`} className="space-y-3">
        {t.key === "karyawan" && staff.length > 0 && (
          <label className="block">
            <span className="text-xs text-muted">Karyawan</span>
            <select name="staff" value={staffId} onChange={(e) => setStaffId(e.target.value)} className="input mt-1">
              <option value="">Tulis nama sendiri</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        {t.key === "karyawan" && staffId ? (
          <input type="hidden" name="party_name" value={staff.find((s) => s.id === staffId)?.name ?? ""} />
        ) : (
          <input name="party_name" maxLength={60} defaultValue={fill.party} className="input" placeholder={t.who} />
        )}
        <label className="block">
          <span className="text-xs font-medium text-muted">{side === "owe" ? "Yang harus dibayar" : "Yang belum diterima"}</span>
          <MoneyInput name="amount" defaultValue={fill.amount} />
        </label>
        {t.key === "tagihan" && (
          <label className="block">
            <span className="text-xs text-muted">Kategori biaya</span>
            <select name="category" className="input mt-1" defaultValue="lain">
              {cats.map((c) => <option key={c.key} value={c.key}>{c.emoji} {c.label}</option>)}
            </select>
          </label>
        )}
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 text-xs">
          <button type="button" onClick={() => setMonthly(false)} className={`rounded-xl py-2 font-semibold ${!monthly ? "bg-paper text-heading" : "text-muted"}`}>🗓️ Sekali bayar</button>
          <button type="button" onClick={() => setMonthly(true)} className={`rounded-xl py-2 font-semibold ${monthly ? "bg-paper text-heading" : "text-muted"}`}>📅 Dicicil tiap bulan</button>
        </div>
        {monthly ? (
          <div className="grid grid-cols-2 gap-2">
            <input type="hidden" name="monthly" value="on" />
            <label className="col-span-2 block"><span className="text-xs text-muted">Cicilan per bulan</span><MoneyInput name="installment" /></label>
            <label className="block"><span className="text-xs text-muted">Tiap tanggal</span><input name="due_day" type="number" min={1} max={31} inputMode="numeric" required className="input mt-1" placeholder="Misal 25" /></label>
            <label className="block"><span className="text-xs text-muted">Berapa kali</span><input name="tenor" type="number" min={1} max={480} inputMode="numeric" className="input mt-1" placeholder="Misal 12" /></label>
          </div>
        ) : (
          <label className="block"><span className="text-xs text-muted">Jatuh tempo (opsional, supaya diingatkan)</span><input name="due_date" type="date" defaultValue={fill.due} className="input mt-1" /></label>
        )}
        <details className="rounded-2xl bg-white px-3 py-2" open={!!fill.name || !!t.wa}>
          <summary className="cursor-pointer text-xs font-semibold text-brand">Keterangan & nomor WA (opsional)</summary>
          <div className="mt-2 space-y-2 pb-1">
            <input name="name" maxLength={80} defaultValue={fill.name} className="input" placeholder={side === "owe" ? "Untuk apa? misal: 20 kg tepung" : "Keterangan, misal: katering 50 box"} />
            <input name="party_wa" inputMode="tel" defaultValue={fill.wa} className="input" placeholder="Nomor WA, 08…" />
          </div>
        </details>
        {loan && (
          <>
            <label className="flex items-start gap-2.5 rounded-xl bg-white p-3 text-sm">
              <input type="checkbox" name="fresh" checked={fresh} onChange={(e) => setFresh(e.target.checked)} className="mt-0.5 h-4 w-4" />
              <span>
                <b className="block text-heading">{side === "owe" ? "Uangnya baru saya terima" : "Uangnya baru saya berikan"}</b>
                <span className="text-xs text-muted">{side === "owe" ? "Saldo kantong bertambah. Bukan pemasukan, karena harus dikembalikan." : "Saldo kantong berkurang. Bukan biaya, karena uangnya akan kembali."}</span>
              </span>
            </label>
            {fresh && <PocketSelect pockets={pockets.filter((p) => !p.personal)} label={side === "owe" ? "Masuk ke kantong" : "Diambil dari kantong"} />}
          </>
        )}
      </div>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton className="btn-primary flex-1 py-2.5">Simpan</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">Batal</button>
      </div>
    </form>
  );
}

/** Pinjaman lama yang dicatat lewat Catat: pindahkan supaya bisa diberi jatuh tempo & diingatkan. */
export function MoveLoans({ book }: { book: string }) {
  const [state, action] = useActionState<FormState, FormData>(moveOldLoans, {});
  return (
    <form action={action} className="mt-2">
      <input type="hidden" name="book" value={book} />
      <SubmitButton className="btn-ghost w-full text-xs">Pindahkan ke sini supaya bisa diberi jatuh tempo</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
