"use client";

import { safe } from "@/lib/safe-action";
import Link from "next/link";
import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { deleteTaskMoney, recordTaskMoney, saveBookLinks, saveWsMoney, taskMoneyNone } from "@/app/actions/ws-money";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { PendingButton } from "@/components/pending-button";
import { FormMessage } from "@/components/ui";
import { rupiah } from "@/lib/format";
import type { Cat } from "@/lib/finance";
import { ASK_LABEL, type MoneyAsk, type MoneyRoute, type TaskMoney } from "@/lib/ws-money";
import { MoneyTarget } from "@/components/team/money-target";
import type { FormState } from "@/app/actions/auth";

/**
 * Kartu "Ada uang masuk/keluar dari tugas ini?" (SQL 070).
 * Yang mengisi hanya melihat NAMA kantong, tidak pernah saldo atau isi buku.
 */
export function TaskMoneyCard({
  ws,
  task,
  bookName,
  ask,
  pockets,
  routes = [],
  cats,
  records,
  answered,
  canRecord,
  finish,
  highlight,
  names,
  me,
  manage,
}: {
  ws: string;
  task: string;
  bookName: string;
  ask: MoneyAsk;
  pockets: { id: string; name: string }[];
  routes?: MoneyRoute[];
  cats: { in: Cat[]; out: Cat[] };
  records: TaskMoney[];
  answered: "none" | "recorded" | null;
  canRecord: boolean;
  finish: boolean;
  highlight: boolean;
  names: Record<string, string>;
  me: string;
  manage: boolean;
}) {
  const [dir, setDir] = useState<"in" | "out" | null>(null);
  const [state, action] = useActionState<FormState, FormData>(safe(recordTaskMoney), {});
  const [noneState, noneAction] = useActionState<FormState, FormData>(safe(taskMoneyNone), {});
  const must = ask === "must";
  const open = !answered;
  const hidden = (
    <>
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="task" value={task} />
      {finish && <input type="hidden" name="finish" value="1" />}
    </>
  );
  return (
    <section id="uang" className={`scroll-mt-24 rounded-2xl border p-4 ${highlight && open ? "border-gold bg-gold-soft/70" : "border-line bg-white"}`}>
      <h2 className="font-bold text-heading">
        💰 Ada uang masuk/keluar dari tugas ini?{" "}
        {open && <span className={`ml-1 rounded-full px-2 py-0.5 align-middle text-[11px] font-semibold ${must ? "bg-danger/10 text-danger" : "bg-paper text-muted"}`}>{must ? "Wajib dijawab" : "Opsional"}</span>}
      </h2>
      <p className="mt-1 text-xs text-muted">
        Tercatat di buku <b className="text-heading">{bookName}</b>{routes.length > 0 ? ", yang lewat QRIS setelah di-ACC pemegang rekening" : ""}. Saldo dan isi buku hanya dilihat pemilik/pengelola buku.
      </p>
      {highlight && open && finish && <p className="mt-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-heading">Jawab dulu ya, lalu tugas otomatis ditandai selesai.</p>}

      {records.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {records.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2 text-sm">
              <span className={`font-bold ${r.status === "rejected" ? "text-muted line-through" : r.status === "pending" ? "text-heading" : r.kind === "in" ? "text-success" : "text-danger"}`}>
                {r.kind === "in" ? "+" : "−"}
                {rupiah(r.amount)}
              </span>
              <span className="min-w-0 flex-1 truncate text-ink">
                {r.note ?? "-"}
                <span className="block text-[11px] text-muted">
                  {r.pocket_name ?? "Kantong"} · {r.created_by ? (names[r.created_by] ?? "Anggota") : "Anggota"}
                </span>
                {r.status === "pending" && <span className="block text-[11px] font-semibold whitespace-normal text-heading">⏳ Menunggu ACC {r.holder_id === me ? "Anda, buka menu Keuangan" : (r.holder_id && names[r.holder_id]) || "pemegang rekening"}</span>}
                {r.status === "rejected" && <span className="block text-[11px] font-semibold whitespace-normal text-danger">↩️ Ditolak: {r.reason}. Perbaiki, lalu laporkan lagi.</span>}
                {r.status === "recorded" && r.holder_id && <span className="block text-[11px] font-semibold text-success">{r.tx_id ? "✓ Sudah di-ACC" : "Sudah dihapus dari buku"}</span>}
              </span>
              {(r.created_by === me || r.holder_id === me || manage) && !(r.status === "recorded" && r.holder_id && r.tx_id && r.holder_id !== me) && (
                <form action={deleteTaskMoney} data-confirm="Yakin hapus catatan uang ini? Catatannya di buku keuangan ikut terhapus.">
                  <input type="hidden" name="ws" value={ws} />
                  <input type="hidden" name="task" value={task} />
                  <input type="hidden" name="id" value={r.id} />
                  <PendingButton className="rounded-full px-2 py-1 text-xs font-semibold text-muted hover:text-danger">✕</PendingButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {answered === "none" && records.length === 0 && <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-sm text-ink">✓ Dijawab: tidak ada uang masuk/keluar.</p>}

      {canRecord && pockets.length + routes.length > 0 && (
        <div className="mt-3">
          <div className="flex flex-wrap gap-2">
            {open && (
              <form action={noneAction}>
                {hidden}
                <SubmitButton className="btn-ghost px-4 py-2 text-sm" pendingText="…">
                  Tidak ada
                </SubmitButton>
              </form>
            )}
            {(["out", "in"] as const).filter((d) => d === "in" || pockets.length > 0).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDir(dir === d ? null : d)}
                className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 ${dir === d ? "bg-brand text-white ring-brand" : "bg-white text-heading ring-line hover:ring-gold"}`}
              >
                {d === "out" ? "➖ Uang keluar" : "➕ Uang masuk"}
                {!open && " lagi"}
              </button>
            ))}
          </div>
          <FormMessage state={noneState} />
          {dir && (
            <form action={action} className="mt-3 space-y-2 rounded-2xl bg-paper p-3">
              {hidden}
              <input type="hidden" name="dir" value={dir} />
              <label className="block">
                <span className="text-xs text-muted">Berapa?</span>
                <MoneyInput name="amount" required placeholder="mis. 150.000" />
              </label>
              <label className="block">
                <span className="text-xs text-muted">{dir === "in" ? "Dari apa?" : "Untuk apa?"}</span>
                <input name="note" required maxLength={200} className="input" placeholder={dir === "in" ? "mis. Penjualan 20 cup" : "mis. Beli gelas plastik 2 slop"} />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <MoneyTarget dir={dir} pockets={pockets} routes={routes} />
                <label className="block">
                  <span className="text-xs text-muted">Jenis</span>
                  <select name="category" className="input text-sm" defaultValue="lain">
                    {cats[dir].map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.emoji} {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <SubmitButton className="btn-primary w-full">{finish ? "Catat & tandai selesai" : "Catat"}</SubmitButton>
              <FormMessage state={state} />
            </form>
          )}
        </div>
      )}
    </section>
  );
}

/** Pengaturan aktivitas: buku keuangan yang dipakai + wajib/ditanya/mati + kantong yang boleh dipakai. */
export function WsMoneyForm({
  ws,
  books,
  current,
  ask,
  pocketIds,
  routeIds = null,
  plus,
}: {
  ws: string;
  books: { id: string; name: string; kind: string; pockets: { id: string; name: string }[]; routes?: { id: string; name: string }[] }[];
  current: string | null;
  ask: MoneyAsk;
  pocketIds: string[] | null;
  routeIds?: string[] | null;
  plus: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(safe(saveWsMoney), {});
  const [book, setBook] = useState(current ?? "");
  const chosen = books.find((b) => b.id === book);
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="ws" value={ws} />
      <label className="block">
        <span className="text-xs font-medium text-muted">Buku keuangan</span>
        <select name="book" value={book} onChange={(e) => setBook(e.target.value)} className="input mt-1" disabled={!plus && !current}>
          <option value="">Tidak dihubungkan</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.kind === "fund" ? "🤝" : "🏪"} {b.name}
            </option>
          ))}
        </select>
      </label>
      {book && (
        <>
          <fieldset>
            <legend className="text-xs font-medium text-muted">Saat tugas selesai, tanyakan &quot;Ada uang masuk/keluar?&quot;</legend>
            <div className="mt-1 grid gap-1.5">
              {(["must", "ask", "off"] as const).map((k) => (
                <label key={k} className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2 text-sm">
                  <input type="radio" name="ask" value={k} defaultChecked={ask === k} className="accent-[var(--color-brand)]" />
                  {ASK_LABEL[k]}
                </label>
              ))}
            </div>
          </fieldset>
          {chosen && chosen.pockets.length > 0 && (
            <fieldset>
              <legend className="text-xs font-medium text-muted">Kantong yang boleh dipilih tim (kosongkan = semua)</legend>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {chosen.pockets.map((p) => (
                  <label key={p.id} className="flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-sm">
                    <input type="checkbox" name="pocket" value={p.id} defaultChecked={!!pocketIds?.includes(p.id) && current === book} className="accent-[var(--color-brand)]" />
                    {p.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {chosen && (chosen.routes ?? []).length > 0 && (
            <fieldset key={`qris-${book}`}>
              <legend className="text-xs font-medium text-muted">QRIS yang boleh dipilih tim (kosongkan = semua)</legend>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {chosen.routes!.map((r) => (
                  <label key={r.id} className="flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-sm">
                    <input type="checkbox" name="route" value={r.id} defaultChecked={!!routeIds?.includes(r.id) && current === book} className="accent-[var(--color-brand)]" />
                    📲 {r.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {books.find((b) => b.id === book)?.routes && (
            <Link href={`/keuangan/kantong#qris-${book}`} className="inline-block text-xs font-semibold text-brand">
              📲 Uang QRIS masuk ke rekening pribadi? Hubungkan di sini ›
            </Link>
          )}
        </>
      )}
      <PendingButton type="submit" className="btn-primary w-full" disabled={!plus && !current}>
        Simpan
      </PendingButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Halaman buku keuangan: centang aktivitas yang memakai buku ini (boleh lebih dari satu). */
export function BookLinksForm({ book, choices, linked }: { book: string; choices: { id: string; name: string; note?: string }[]; linked: string[] }) {
  const [state, action] = useActionState<FormState, FormData>(safe(saveBookLinks), {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="book" value={book} />
      {linked.map((id) => (
        <input key={id} type="hidden" name="had" value={id} />
      ))}
      <div className="grid gap-1.5">
        {choices.map((w) => (
          <label key={w.id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm">
            <input type="checkbox" name="ws" value={w.id} defaultChecked={linked.includes(w.id)} className="h-4 w-4 accent-[var(--color-brand)]" />
            <span className="flex-1 text-heading">
              {w.name}
              {w.note && <span className="block text-[11px] text-muted">{w.note}</span>}
            </span>
          </label>
        ))}
      </div>
      <SubmitButton className="btn-ghost w-full">Simpan aktivitas terhubung</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
