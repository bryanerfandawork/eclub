import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { CreateWorkspaceForm } from "@/components/team/forms";
import { getCreateAllowance } from "@/lib/team";
import { getMyProjects } from "@/lib/project-money-server";
import { PAY_LABEL } from "@/lib/project-money";
import { rupiah, tanggalPendek, todayJakarta } from "@/lib/format";

export const metadata = { title: "Keuangan Project" };

/**
 * Keuangan › Project: semua project milik saya beserta nilai, laba bersih, dan sisa yang belum dibayar.
 * Satu sumber data dengan tab Keuangan di Ruang Kerja (project = ruang kerja jenis Project).
 */
export default async function ProjectMoneyPage() {
  const [list, allow] = await Promise.all([getMyProjects(), getCreateAllowance()]);
  const today = todayJakarta();
  const projects = (list ?? []).filter((p) => !p.archived || (!p.closed && p.left > 0));
  const open = projects.filter((p) => !p.closed && (p.status === "unpaid" || p.status === "partial"));
  const due = open.reduce((n, p) => n + p.left, 0);
  const net = projects.filter((p) => p.status !== "none").reduce((n, p) => n + p.net, 0);
  const tone = (p: (typeof projects)[number]) => (p.closed || p.status === "paid" ? "bg-success/10 text-success" : p.status === "partial" ? "bg-gold-soft text-brand" : p.status === "unpaid" ? "bg-danger/10 text-danger" : "bg-paper text-muted");

  return (
    <>
      <Link href="/keuangan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader eyebrow="Keuangan" title="Keuangan project" desc="Nilai tiap project, biaya, dan laba bersih. Project yang belum dibayar klien otomatis masuk ke Tagihan & Piutang. Pekerjaan & timnya diatur di Aktivitas yang sama." />
      {list === null && <p className="mb-5 rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">Fitur ini aktif setelah SQL 033 dijalankan.</p>}

      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-5 lg:col-span-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="card p-4">
              <p className="text-xs text-muted">Belum dibayar klien</p>
              <p className={`text-xl font-bold ${due > 0 ? "text-danger" : "text-heading"}`}>{rupiah(due)}</p>
              <p className="text-xs text-muted">{open.length} project</p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-muted">Total laba bersih</p>
              <p className={`text-xl font-bold ${net < 0 ? "text-danger" : "text-success"}`}>{rupiah(net)}</p>
              <p className="text-xs text-muted">dari {projects.filter((p) => p.status !== "none").length} project</p>
            </div>
          </div>

          <section className="card p-5 lg:p-6">
            <h2 className="font-bold text-heading">Project saya</h2>
            {projects.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Belum ada project. Buat yang pertama di samping.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {projects.map((p) => (
                  <li key={p.id}>
                    <Link href={`/tim/${p.id}?tab=keuangan`} className="flex items-center gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <b className="block text-heading">{p.name}</b>
                        <span className="block text-xs text-muted">
                          {[p.client, p.status !== "none" && `nilai ${rupiah(p.value)} · laba ${rupiah(p.net)}`, p.pay_due && !p.closed && p.left > 0 && `dibayar ${tanggalPendek(p.pay_due)}`].filter(Boolean).join(" · ") || "Nilai belum diisi"}
                        </span>
                        {p.pay_due && p.pay_due < today && p.left > 0 && !p.closed && <span className="text-xs font-semibold text-danger">Lewat perkiraan tanggal bayar</span>}
                      </span>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${tone(p)}`}>
                        {p.closed ? "Selesai" : p.left > 0 && p.status !== "none" ? `Sisa ${rupiah(p.left)}` : PAY_LABEL[p.status]}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="lg:col-span-2">
          <section className="card p-5">
            <h2 className="mb-1 font-bold text-heading">Project baru</h2>
            <p className="mb-3 text-xs text-muted">Form ini sama dengan form Buat aktivitas di menu Aktivitas. Project otomatis muncul di Aktivitas: Anda bisa memecah tugas, mengajak tim, dan mencatat pembayaran di tempat yang sama.</p>
            {allow.plus || allow.freeLeft > 0 ? (
              <>
                {!allow.plus && <p className="mb-3 rounded-xl bg-paper p-3 text-xs text-muted">Akun gratis bisa punya {allow.freeLimit} project berjalan.</p>}
                <CreateWorkspaceForm dreams={[]} kind="project" plus={allow.plus} freeLimit={allow.freeLimit} />
              </>
            ) : (
              <p className="rounded-xl bg-gold-soft p-3 text-sm text-heading">
                {allow.freeLimit > 0 ? `Jatah ${allow.freeLimit} project berjalan untuk akun gratis sudah terpakai. Arsipkan project yang selesai, atau upgrade ke Plus untuk project tanpa batas.` : "Mencatat keuangan project (nilai, klien, pembayaran, dan pembagian laba) khusus member Plus."} <Link href="/paket" className="font-semibold text-brand">Lihat paket Plus ›</Link>
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
