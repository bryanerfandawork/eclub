"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { oneStart } from "@/app/actions/shift";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import type { ShopActivity } from "@/lib/shift-server";

/** Pemilik: karyawan cukup Mulai shift sekali untuk Kasir dan tugas Aktivitas. */
export function OneStart({ list }: { list: ShopActivity[] }) {
  const [busy, start] = useTransition();
  const router = useRouter();
  const task = list.filter((w) => w.work_mode === "task");
  const shift = list.filter((w) => w.work_mode === "shift");
  const names = (l: ShopActivity[]) => l.map((w) => w.name).join(", ");
  if (!list.length)
    return <p className="mb-5 rounded-2xl border border-line p-4 text-sm text-muted">Tim juga mengerjakan tugas di Aktivitas? <Link href="/bisnis/terhubung" className="font-semibold text-brand">Hubungkan Aktivitasnya</Link>, supaya tugas yang selesai masuk ke laporan shift.</p>;
  if (!task.length && !shift.length) return null;
  if (!task.length)
    return <p className="mb-5 flex items-start gap-2 rounded-2xl border border-success/30 bg-success/5 p-4 text-sm text-muted"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span><b className="text-heading">Sekali mulai menyala.</b> Tim cukup menekan Mulai shift, juga untuk tugas di {names(shift)}. <Link href={`/tim/${shift[0].id}?tab=pengaturan#mode-jam`} className="font-semibold text-brand">Ubah</Link></span></p>;
  const on = async () => {
    if (!(await askConfirm(`Semua anggota ${names(task)} tidak perlu lagi menekan Mulai kerjakan. Jam kerjanya dihitung dari shift. Nyalakan?`, "Ya, nyalakan", "info"))) return;
    start(async () => {
      const r = await oneStart();
      toast(r.error ?? "Sekali mulai menyala ✓");
      router.refresh();
    });
  };
  return (
    <section className="card mb-5 p-5">
      <h2 className="font-bold text-heading">Cukup sekali tekan mulai</h2>
      <p className="mt-1 text-sm text-muted">Tim menekan Mulai shift satu kali, lalu bisa melayani Kasir dan mengerjakan tugas di <b className="text-heading">{names(task)}</b>. Penjualan dan tugas yang selesai masuk ke satu laporan shift.</p>
      <button type="button" disabled={busy} onClick={on} className="btn-primary mt-3 w-full sm:w-auto">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Nyalakan</button>
    </section>
  );
}
