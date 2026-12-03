"use client";

import { useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { saveTx } from "@/app/actions/finance";
import { BOOK_EMOJI, LINKED_CATS, WALLET_LABEL, bookWallet, catList, isEntrusted, type Book, type BookKind, type Wallet } from "@/lib/finance";
import type { Draft } from "@/lib/fin-parse";
import type { Pocket } from "@/lib/pockets";
import { AssistantBubble, UserBubble } from "./smart-bar";

export type Group = { key: string; label: string; emoji: string; wallet: Wallet; pockets: Pocket[]; book?: BookKind; entrusted?: boolean };

/** Dompet = Pribadi + buku usaha/keluarga/kas (SQL 029). Sebelum itu: Pribadi & Usaha seperti dulu. */
export function buildGroups(books: Book[], pockets: Pocket[]): Group[] {
  return books.length
    ? [
        { key: "", label: "Pribadi", emoji: "🙂", wallet: "personal", pockets: pockets.filter((p) => !p.book_id && p.own !== false) },
        ...books.map((b) => ({ key: b.id, label: b.name, emoji: BOOK_EMOJI[b.kind], wallet: bookWallet(b.kind), book: b.kind, entrusted: isEntrusted(b), pockets: pockets.filter((p) => p.book_id === b.id) })),
      ]
    : (["personal", "business"] as Wallet[]).map((w) => ({ key: w, label: WALLET_LABEL[w], emoji: w === "personal" ? "🙂" : "🏪", wallet: w, pockets: pockets.filter((p) => p.wallet === w) }));
}

type Row = { id: number; kind: "in" | "out"; amount: number; note: string; group: string; category: string; pocket: string; pay: string; date: string; err?: string };

const rp = (n: number) => `Rp${Math.max(0, n).toLocaleString("id-ID")}`;

/**
 * Beberapa transaksi dari satu cerita ("beli bawang 5rb, cabe 10rb, bensin 50rb"): tampil sebagai daftar,
 * tiap baris bisa diubah (nominal, kategori, dompet, kantong, talangan), lalu "Simpan semua".
 */
export function BatchSheet({
  drafts, said, source, books, pockets, groupOf, onClose, onDone, onForm,
}: {
  drafts: Draft[];
  said?: string;
  source: "scan" | "chat";
  books: Book[];
  pockets: Pocket[];
  groupOf: (d: Draft) => string;
  onClose: () => void;
  onDone: () => void;
  /** Baris yang perlu langkah tambahan (mis. uang mimpi): lanjutkan satu per satu lewat formulir biasa. */
  onForm: (d: Draft[]) => void;
}) {
  const groups = buildGroups(books, pockets);
  const managed = new Set(books.filter((b) => b.role !== "recorder").map((b) => b.id));
  const personal = pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal");
  const gOf = (key: string) => groups.find((x) => x.key === key) ?? groups[0];
  const catsOf = (r: Pick<Row, "group" | "kind">) => catList(gOf(r.group).wallet, r.kind, gOf(r.group).book).filter((c) => !LINKED_CATS.includes(c.key));
  const fixCat = (r: Row): Row => {
    const cats = catsOf(r);
    if (cats.some((c) => c.key === r.category)) return r;
    const fb = cats.find((c) => c.key === "operasional" || c.key === "lain") ?? cats[0];
    return { ...r, category: fb?.key ?? "" };
  };
  const [rows, setRows] = useState<Row[]>(() =>
    drafts.map((d, i) => {
      const group = groupOf(d);
      const g = gOf(group);
      const pocket = d.pocket_id && g.pockets.some((p) => p.id === d.pocket_id) ? d.pocket_id : (g.pockets[0]?.id ?? "");
      const pay = d.pay_personal && personal.some((p) => p.id === d.pay_personal) ? d.pay_personal : "";
      return fixCat({ id: i, kind: d.kind === "in" ? "in" : "out", amount: d.amount, note: d.note, group: g.key, category: d.category, pocket, pay, date: d.date });
    }),
  );
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(0);
  const [allDone, setAllDone] = useState(false);
  const set = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? fixCat({ ...r, ...patch, err: undefined }) : r)));
  const canPay = (r: Row) => r.kind === "out" && !!r.group && managed.has(r.group) && personal.length > 0;
  const total = (k: "in" | "out") => rows.filter((r) => r.kind === k).reduce((n, r) => n + r.amount, 0);

  const toDraft = (r: Row): Draft => ({
    kind: r.kind, amount: r.amount, category: r.category, wallet: gOf(r.group).wallet, pocket_id: r.pocket || null, date: r.date, note: r.note,
    pay_personal: canPay(r) ? r.pay || null : null, book_id: books.length && r.group ? r.group : null,
  });

  const saveAll = async () => {
    if (busy || !rows.length) return;
    if (rows.some((r) => !r.amount)) return setRows((rs) => rs.map((r) => (r.amount ? r : { ...r, err: "Isi nominalnya dulu." })));
    setBusy(true);
    const left: Row[] = [];
    let ok = 0;
    for (const r of rows) {
      const g = gOf(r.group);
      const f = new FormData();
      f.set("kind", r.kind);
      f.set("wallet", g.wallet);
      f.set("category", r.category);
      f.set("amount", String(r.amount));
      f.set("tx_date", r.date);
      f.set("note", r.note);
      f.set("source", source);
      if (r.pocket) f.set("pocket_id", r.pocket);
      if (canPay(r) && r.pay) f.set("pay_personal", r.pay);
      try {
        const res = await saveTx({}, f);
        if (res?.error) left.push({ ...r, err: res.error });
        else ok++;
      } catch {
        left.push({ ...r, err: "Koneksi terputus. Coba simpan lagi." });
      }
    }
    setSaved((n) => n + ok);
    setRows(left);
    setBusy(false);
    if (!left.length) {
      setAllDone(true);
      setTimeout(onDone, 900);
    }
  };

  if (allDone)
    return (
      <div className="py-10 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success/10 text-3xl">✓</div>
        <p className="mt-4 text-lg font-bold text-heading">{saved} transaksi tersimpan</p>
        <p className="text-sm text-muted">Laporan keuangan Anda sudah diperbarui.</p>
      </div>
    );

  const needsForm = rows.some((r) => r.err && /mimpi/i.test(r.err));

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-heading">Catat {rows.length} transaksi</h2>
        <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Tutup">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mb-4 space-y-2 rounded-3xl bg-gold-soft/40 p-3 ring-1 ring-gold/40">
        {said && <UserBubble>{said}</UserBubble>}
        <AssistantBubble>
          {saved > 0 ? (
            <>{saved} sudah tersimpan ✓. Sisanya perlu dicek dulu, lihat keterangan merah di bawah.</>
          ) : (
            <>Siap, aku pecah jadi <b>{drafts.length} transaksi</b> ✍️ Cek sebentar, ubah bila perlu, lalu tekan <b>Simpan semua</b>.</>
          )}
        </AssistantBubble>
      </div>

      <div className="space-y-3">
        {rows.map((r, i) => {
          const g = gOf(r.group);
          const cats = catsOf(r);
          const pay = canPay(r);
          return (
            <div key={r.id} className={`rounded-2xl border p-3 ${r.err ? "border-brand/50 bg-brand/5" : "border-line bg-white"}`}>
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-paper text-[11px] font-bold text-muted">{i + 1}</span>
                <input value={r.note} maxLength={200} onChange={(e) => set(r.id, { note: e.target.value })} placeholder="Keterangan" className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-heading outline-none" />
                <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} aria-label="Hapus baris" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-paper hover:text-brand">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="grid shrink-0 grid-cols-2 gap-0.5 rounded-xl bg-paper p-0.5 text-xs font-semibold">
                  {(["out", "in"] as const).map((k) => (
                    <button key={k} type="button" onClick={() => set(r.id, { kind: k })} className={`rounded-lg px-2.5 py-1.5 transition ${r.kind === k ? `bg-white shadow-soft ${k === "in" ? "text-success" : "text-brand"}` : "text-muted"}`}>
                      {k === "out" ? "Keluar" : "Masuk"}
                    </button>
                  ))}
                </div>
                <div className={`flex min-w-0 flex-1 items-baseline gap-1 border-b-2 border-line pb-0.5 focus-within:border-brand ${r.kind === "in" ? "text-success" : "text-brand"}`}>
                  <span className="text-sm font-semibold">Rp</span>
                  <input
                    inputMode="numeric"
                    value={r.amount ? r.amount.toLocaleString("id-ID") : ""}
                    placeholder="0"
                    onChange={(e) => set(r.id, { amount: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })}
                    className="w-full min-w-0 bg-transparent text-xl font-bold outline-none placeholder:text-line"
                  />
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] font-medium text-muted">Dompet</span>
                  <select value={r.group} onChange={(e) => set(r.id, { group: e.target.value, pocket: gOf(e.target.value).pockets[0]?.id ?? "", pay: "" })} className="input mt-0.5 py-2 text-sm">
                    {groups.map((x) => (
                      <option key={x.key} value={x.key}>{x.emoji} {x.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-muted">Kategori</span>
                  <select value={r.category} onChange={(e) => set(r.id, { category: e.target.value })} className="input mt-0.5 py-2 text-sm">
                    {cats.map((c) => (
                      <option key={c.key} value={c.key}>{c.emoji} {c.label}</option>
                    ))}
                  </select>
                </label>
              </div>
              {(g.pockets.length > 1 || pay) && (
                <label className="mt-2 block">
                  <span className="text-[11px] font-medium text-muted">{r.kind === "in" ? "Masuk ke" : "Dibayar pakai"}</span>
                  <select
                    value={pay && r.pay ? `p:${r.pay}` : r.pocket}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v.startsWith("p:")) set(r.id, { pay: v.slice(2) });
                      else set(r.id, { pocket: v, pay: "" });
                    }}
                    className="input mt-0.5 py-2 text-sm"
                  >
                    {g.pockets.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                    {pay && personal.map((p) => (
                      <option key={p.id} value={`p:${p.id}`}>{p.name} · uang pribadi (talangan)</option>
                    ))}
                  </select>
                </label>
              )}
              {pay && r.pay && rows.findIndex((x) => canPay(x) && x.pay) === i && <p className="mt-1.5 text-[11px] text-muted">🤝 Talangan: tetap masuk laporan {g.label}, dan {g.label} tercatat berutang ke Anda.</p>}
              {r.err && <p className="mt-2 text-xs font-semibold text-brand">{r.err}</p>}
            </div>
          );
        })}
      </div>

      {rows.length > 0 && (
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-paper px-4 py-2.5 text-sm">
          <span className="text-muted">Total</span>
          <span className="font-bold">
            {total("out") > 0 && <span className="text-brand">−{rp(total("out"))}</span>}
            {total("out") > 0 && total("in") > 0 && <span className="text-muted"> · </span>}
            {total("in") > 0 && <span className="text-success">+{rp(total("in"))}</span>}
          </span>
        </div>
      )}
      {needsForm && (
        <button type="button" onClick={() => onForm(rows.map(toDraft))} className="mt-3 w-full rounded-2xl border border-brand py-3 text-sm font-bold text-brand">
          Lanjutkan sisanya lewat formulir
        </button>
      )}
      <button type="button" disabled={busy || !rows.length} onClick={saveAll} className="btn-primary mt-3 w-full py-3.5 disabled:opacity-60">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan…</> : rows.length ? `Simpan semua (${rows.length})` : "Tidak ada transaksi"}
      </button>
    </div>
  );
}
