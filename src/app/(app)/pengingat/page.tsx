import Link from "next/link";
import { ChevronRight, Lock, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { ReminderForm } from "@/components/reminder/form";
import { ReminderRow } from "@/components/reminder/row";
import { getReminderAccess, getReminders } from "@/lib/reminder-server";
import { getDueSoon } from "@/lib/networth-server";
import { daysUntil, monthlyCost } from "@/lib/reminder";
import { debtHref, dueAmount } from "@/lib/debts";
import { rupiah, todayJakarta } from "@/lib/format";
import { aiConfigured } from "@/lib/ai";

export const metadata = { title: "Pengingat" };

export default async function PengingatPage({ searchParams }: { searchParams: Promise<{ usaha?: string }> }) {
  const business = (await searchParams).usaha === "1";
  const today = todayJakarta();
  const [{ ready, list, locked }, access, debts] = await Promise.all([getReminders(), getReminderAccess(), getDueSoon(31).catch(() => ({ list: [] }))]);
  const shown = business ? list.filter((r) => r.is_business) : list;
  const active = shown.filter((r) => r.status === "active" && !locked.has(r.id));
  const soon = active.filter((r) => daysUntil(today, r.due_date) <= 7);
  const later = active.filter((r) => daysUntil(today, r.due_date) > 7);
  const rest = shown.filter((r) => r.status !== "active" || locked.has(r.id));
  const count = list.filter((r) => r.status === "active").length;
  const full = access.max !== null && count >= access.max;
  const cost = monthlyCost(shown);
  // Pengingat usaha hanya menampilkan utang, piutang, dan gajian milik buku usaha.
  const dueList = business ? debts.list.filter((d) => d.book_id) : debts.list;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title={business ? "Pengingat usaha" : "Pengingat"} desc="Langganan, pajak, sewa, dan dokumen: EClub yang mengingat, supaya tidak ada yang terlewat." />
      {!ready && <p className="card p-4 text-sm text-muted">Menu Pengingat aktif setelah admin menjalankan SQL 118.</p>}

      {soon.length > 0 && (
        <section className="card divide-y divide-line px-4">
          <h2 className="py-3 font-bold text-heading">Perlu diurus</h2>
          {soon.map((r) => (
            <ReminderRow key={r.id} r={r} today={today} />
          ))}
        </section>
      )}

      {ready &&
        (full ? (
          <Link href="/paket" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm">
            <Lock className="h-5 w-5 shrink-0 text-brand" />
            <span className="flex-1">
              <b className="block text-heading">Jatah Gratis sudah terpakai ({access.max} pengingat)</b>
              <span className="text-muted">Plus: tanpa batas, diingatkan sejak H-30, dan terus diingatkan sampai selesai.</span>
            </span>
            <ChevronRight className="h-4 w-4 text-brand" />
          </Link>
        ) : (
          <details className="card p-5" open={shown.length === 0}>
            <summary className="flex cursor-pointer items-center gap-2 font-bold text-heading">
              <Plus className="h-5 w-5 text-brand" /> Tambah pengingat
            </summary>
            <div className="mt-4">
              <ReminderForm today={today} smart={access.smart} ai={access.pro && aiConfigured()} business={business && access.smart} />
            </div>
          </details>
        ))}

      {later.length > 0 && (
        <section className="card divide-y divide-line px-4">
          <h2 className="py-3 font-bold text-heading">Nanti</h2>
          {later.map((r) => (
            <ReminderRow key={r.id} r={r} today={today} />
          ))}
        </section>
      )}

      {cost > 0 && (
        <div className="card p-4 text-sm">
          <b className="text-heading">Biaya rutin sekitar {rupiah(cost)} per bulan</b>
          <p className="mt-1 text-muted">Termasuk yang tahunan, dibagi 12. Sisihkan sebesar ini tiap bulan supaya tidak kaget saat jatuh tempo.</p>
        </div>
      )}

      {dueList.length > 0 && (
        <section className="card divide-y divide-line px-4">
          <h2 className="py-3 font-bold text-heading">
            Dari Tagihan &amp; Piutang <span className="text-xs font-normal text-muted">(otomatis, tidak memakai jatah)</span>
          </h2>
          {dueList.map((d) => (
            <a key={d.id} href={debtHref(d)} className="flex items-center gap-3 py-3 text-sm">
              <span className="text-xl">{d.kind === "receivable" ? "🤲" : "🧾"}</span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-heading">{d.name}</b>
                <span className="text-xs text-muted">
                  {new Date(`${d.due}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" })} · {rupiah(dueAmount(d))}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted" />
            </a>
          ))}
        </section>
      )}

      {rest.length > 0 && (
        <details className="card px-4">
          <summary className="cursor-pointer py-3 font-bold text-heading">Dijeda & selesai ({rest.length})</summary>
          <div className="divide-y divide-line">
            {rest.map((r) => (
              <ReminderRow key={r.id} r={r} today={today} locked={locked.has(r.id)} />
            ))}
          </div>
        </details>
      )}

      <p className="text-xs text-muted">
        Utang & cicilan dicatat di <Link href="/keuangan/tagihan" className="underline">Tagihan & Piutang</Link>, janji berjam di <Link href="/tim/acara" className="underline">Acara</Link>, membiasakan diri di{" "}
        <Link href="/tantangan" className="underline">Tantangan</Link>. Notifikasi belum menyala? <Link href="/profile#notifikasi" className="underline">Nyalakan di sini</Link>.
      </p>
    </div>
  );
}
