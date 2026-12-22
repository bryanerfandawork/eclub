import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { DoneBox, ReminderManage, type PayPocket } from "@/components/reminder/actions";
import { ReminderForm } from "@/components/reminder/form";
import { getReminderAccess, getReminderLogs, getReminders } from "@/lib/reminder-server";
import { getBooks, getCustomCats, getPockets } from "@/lib/finance-server";
import { dueText, everyText, offsetLabel } from "@/lib/reminder";
import { rupiah, todayJakarta } from "@/lib/format";

export const metadata = { title: "Pengingat" };

const tgl = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function PengingatDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const today = todayJakarta();
  const [{ list, locked }, access, logs, pockets, books, cats] = await Promise.all([getReminders(), getReminderAccess(), getReminderLogs(id), getPockets(), getBooks(), getCustomCats()]);
  const r = list.find((x) => x.id === id);
  if (!r) notFound();
  // Rekening yang boleh dipakai: pribadi + buku usaha yang saya kelola.
  const pay: PayPocket[] = pockets.flatMap<PayPocket>((p) => {
    if (!p.book_id) return p.own === false ? [] : [{ id: p.id, name: p.name, wallet: p.wallet, book_id: null, bookKind: null }];
    const b = books.find((x) => x.id === p.book_id);
    return b && b.kind === "business" && b.status === "active" && (b.role === "owner" || b.role === "manager") ? [{ id: p.id, name: `${b.name}: ${p.name}`, wallet: p.wallet, book_id: b.id, bookKind: b.kind }] : [];
  });
  const due = dueText(today, r.due_date);
  const isLocked = locked.has(r.id);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/pengingat" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ArrowLeft className="h-4 w-4" /> Pengingat
      </Link>
      <div className="card p-5">
        <p className="text-3xl">{r.emoji}</p>
        <h1 className="mt-1 text-xl font-bold text-heading">{r.title}</h1>
        <p className="text-sm text-muted">
          {r.category} · {everyText(r.every, r.every_n)}
          {r.amount && r.flow !== "none" ? ` · ${rupiah(r.amount)}` : ""}
        </p>
        <p className="mt-2 text-sm text-ink">
          {r.status === "done" ? "Sudah selesai." : (
            <>
              Jatuh tempo <b>{tgl(r.due_date)}</b> ({due.text.toLowerCase()})
            </>
          )}
        </p>
        {r.status === "active" && !isLocked && (
          <p className="mt-1 text-xs text-muted">
            Diingatkan: {access.smart ? `${r.offsets.map(offsetLabel).join(", ")} pukul ${String(r.remind_hour).padStart(2, "0")}.00` : "hari H pukul 07.00"}
          </p>
        )}
        {r.note && <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-sm text-ink">{r.note}</p>}
      </div>

      {isLocked && (
        <Link href="/paket" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm">
          <Lock className="h-5 w-5 shrink-0 text-brand" />
          <span>
            <b className="block text-heading">Pengingat ini dijeda</b>
            <span className="text-muted">Paket Gratis hanya mengingatkan {access.max} pengingat. Buka Plus supaya semuanya aktif lagi.</span>
          </span>
        </Link>
      )}

      {r.status === "active" && !isLocked && <DoneBox r={r} pockets={pay} cats={cats} today={today} smart={access.smart} />}

      {logs.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold text-heading">Riwayat</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {logs.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  {tgl(l.due_date)}
                  <span className="block text-xs text-muted">{l.action === "skip" ? "Dilewati" : l.recorded ? "Selesai, tercatat di Keuangan" : "Selesai"}</span>
                </span>
                <span className="text-right">
                  {l.amount && l.action === "done" ? <b className="block text-heading">{rupiah(l.amount)}</b> : null}
                  {l.proof_url && (
                    <a href={l.proof_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand">
                      📎 Bukti
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="card p-5">
        <summary className="cursor-pointer font-bold text-heading">Ubah pengingat</summary>
        <div className="mt-4">
          <ReminderForm key={`${r.due_date}-${r.every}`} edit={r} today={today} smart={access.smart} />
        </div>
      </details>
      <ReminderManage id={r.id} status={r.status} />
    </div>
  );
}
