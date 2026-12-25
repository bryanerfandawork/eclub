import { adminProcessPayout } from "@/app/actions/affiliate";
import { rupiah } from "@/lib/format";
import { PRODUCT_LABEL } from "@/lib/affiliate";
import { RowReferrerForm, SetReferrerForm } from "./set-referrer";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Admin · Affiliate" };

type Payout = { id: string; name: string | null; whatsapp: string | null; amount: number; bank: string; status: string; note: string | null; created_at: string; processed_at: string | null };
type Top = { name: string | null; code: string | null; referrals: number; earned: number };
type Data = { payouts: Payout[]; top: Top[]; total_commission: number; total_paid: number };
type Friend = { name: string | null; joined: string; bought: boolean; locked_days: number | null; plus: boolean; sub: number; by_admin?: boolean };
type Change = { at: string; member: string | null; old: string | null; new: string | null; by: string | null; note: string | null };
type Aff = {
  id: string; name: string | null; code: string | null; whatsapp: string | null; plus: boolean; upline: string | null; upline_code?: string | null;
  l1: number; l2: number; l3: number; in_window: number;
  earned_l1: number; earned_l2: number; earned_l3: number; earned_total: number;
  pending: number; available: number; requested: number; paid: number; friends: Friend[];
};
type Recent = { created_at: string; level: number; product: string; amount: number; order_amount: number; status: string; earner: string | null; buyer: string | null };
type MemberRow = {
  id: string; name: string | null; username: string | null; email: string | null; code: string | null; joined: string;
  tier: "free" | "trial" | "plus" | "pro"; referrer: string | null; referrer_code: string | null;
  status: "admin" | "fixed_admin" | "bought" | "locked" | "open"; locked_days: number | null; friends: number;
};
type MemberList = { total: number; rows: MemberRow[]; counts: { all: number; none: number } };
const TIER: Record<MemberRow["tier"], { l: string; c: string }> = {
  free: { l: "Gratis", c: "bg-paper text-muted" },
  trial: { l: "Trial", c: "bg-paper text-heading" },
  plus: { l: "Plus", c: "bg-gold-soft text-brand" },
  pro: { l: "Pro AI", c: "bg-brand text-white" },
};
const MSTATUS: Record<MemberRow["status"], string> = {
  admin: "Di bawah Admin EClub (otomatis)",
  fixed_admin: "Dipasang admin",
  bought: "Sudah bayar · tetap",
  locked: "Terkunci",
  open: "Kunci lepas",
};
type Report = { affiliates: Aff[]; recent: Recent[]; changes?: Change[] };

export default async function AdminAffiliate({ searchParams }: { searchParams: Promise<{ q?: string; mq?: string; mf?: string; mp?: string }> }) {
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().toLowerCase();
  const mq = String(sp.mq ?? "").trim().slice(0, 80);
  const mf = ["all", "free", "paid", "none"].includes(String(sp.mf)) ? String(sp.mf) : "all";
  const mp = Math.max(0, Math.floor(Number(sp.mp) || 0));
  let members: MemberList | null = null;
  let data: Data = { payouts: [], top: [], total_commission: 0, total_paid: 0 };
  let report: Report | null = null;
  let ready = true;
  if (!isDemoMode) {
    const supabase = await createClient();
    // Laporan per affiliate (SQL 111). Sebelum SQL dijalankan: tetap tampil daftar "Affiliate teratas" lama.
    const [res, rep, mem] = await Promise.all([
      supabase.rpc("admin_payouts"),
      supabase.rpc("admin_affiliate_report"),
      // Daftar semua member + pengajak (SQL 131).
      supabase.rpc("admin_member_referrers", { p_q: mq || null, p_filter: mf, p_offset: mp * 50 }),
    ]);
    if (!rep.error) report = rep.data as Report;
    if (!mem.error) members = mem.data as MemberList;
    if (res.error) {
      ready = false;
      console.error("admin_payouts", res.error.message);
    }
    else data = res.data as Data;
  }
  const d = (iso: string) => new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const waiting = data.payouts.filter((p) => p.status === "requested");
  const tgl = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Jakarta" });
  const affs = (report?.affiliates ?? []).filter((a) => !q || [a.name, a.code, a.upline, ...a.friends.map((f) => f.name)].some((x) => (x ?? "").toLowerCase().includes(q)));

  if (!ready) return <section className="card p-6 text-sm text-muted">Data affiliate belum bisa dimuat. Pastikan SQL tahap 9 (WhatsApp) dan tahap 13 sudah dijalankan.</section>;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Total komisi tercatat", rupiah(data.total_commission)],
          ["Sudah ditransfer", rupiah(data.total_paid)],
          ["Menunggu diproses", `${waiting.length} permintaan · ${rupiah(waiting.reduce((s, p) => s + p.amount, 0))}`],
        ].map(([l, v]) => (
          <div key={l} className="card p-4">
            <p className="text-xs text-muted">{l}</p>
            <p className="mt-1 font-bold text-heading">{v}</p>
          </div>
        ))}
      </div>
      <section className="card p-5 lg:p-6">
        <h2 className="font-bold text-heading">Permintaan pencairan</h2>
        <p className="mt-1 text-sm text-muted">Transfer manual ke rekening member, lalu klik “Sudah ditransfer”. Member otomatis dikabari lewat WhatsApp.</p>
        {data.payouts.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">Belum ada permintaan.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {data.payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3.5 text-sm">
                <span className="min-w-[200px] flex-1">
                  <b className="text-heading">{p.name ?? "Member"}</b> · {rupiah(p.amount)}
                  <span className="block text-xs text-muted">
                    {p.bank} · {d(p.created_at)}
                    {p.whatsapp ? ` · WA ${p.whatsapp}` : ""}
                  </span>
                </span>
                {p.status === "requested" ? (
                  <span className="flex flex-wrap gap-2">
                    <form action={adminProcessPayout}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="status" value="paid" />
                      <button className="btn-primary py-1.5">Sudah ditransfer</button>
                    </form>
                    <form action={adminProcessPayout} className="flex gap-1">
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="status" value="rejected" />
                      <input name="note" className="input w-36 py-1.5 text-xs" placeholder="Alasan tolak" />
                      <button className="btn-ghost py-1.5">Tolak</button>
                    </form>
                  </span>
                ) : (
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.status === "paid" ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                    {p.status === "paid" ? "Ditransfer" : "Ditolak"}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card p-5 lg:p-6">
        <h2 className="font-bold text-heading">Atur pohon affiliate</h2>
        <p className="mt-1 text-sm text-muted">
          Pasang atau pindahkan pengajak seorang member, misalnya teman yang lupa memakai link saat daftar. Pengajak dari admin langsung tetap dan berlaku untuk transaksi berikutnya. Komisi lama tidak berubah. Pohon yang berputar otomatis ditolak.
        </p>
        <SetReferrerForm />
        {(report?.changes ?? []).length > 0 && (
          <details className="mt-4 rounded-xl border border-line p-3">
            <summary className="cursor-pointer text-sm font-semibold text-brand">Riwayat perubahan pengajak</summary>
            <ul className="mt-2 divide-y divide-line text-xs">
              {(report?.changes ?? []).map((c, i) => (
                <li key={i} className="py-2">
                  <b className="text-heading">{c.member ?? "Member"}</b>: {c.old ?? "tanpa pengajak"} → {c.new ?? "dilepas"}
                  <span className="block text-muted">
                    {tgl(c.at)} · {c.by ? `oleh ${c.by}` : "otomatis (kupon pribadi saat bayar)"}
                    {c.note ? ` · ${c.note}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
      {members && (
        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Semua member & pengajaknya</h2>
          <p className="mt-1 text-sm text-muted">
            Gratis maupun berbayar. Member tanpa pengajak otomatis berada di bawah Admin EClub: komisinya milik EClub, dan sebelum pembayaran pertama ia masih bisa beralih lewat link atau kupon member. Ketuk Ganti untuk memindahkan.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {[
              ["all", `Semua (${members.counts.all})`],
              ["free", "Gratis"],
              ["paid", "Berbayar"],
              ["none", `Di bawah Admin (${members.counts.none})`],
            ].map(([k, l]) => (
              <a key={k} href={`?mf=${k}${mq ? `&mq=${encodeURIComponent(mq)}` : ""}#member`} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${mf === k ? "bg-brand text-white" : "bg-paper text-muted hover:text-heading"}`}>
                {l}
              </a>
            ))}
            <form className="ml-auto flex gap-2" action="#member">
              <input type="hidden" name="mf" value={mf} />
              <input name="mq" defaultValue={mq} placeholder="Cari nama, email, username, kode" className="input w-56 py-1.5 text-sm" />
              <button className="btn-ghost py-1.5">Cari</button>
            </form>
          </div>
          <div id="member" className="scroll-mt-24" />
          {members.rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">Tidak ada member yang cocok.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {members.rows.map((m) => (
                <li key={m.id} className="py-2.5 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="min-w-[200px] flex-1">
                      <b className="text-heading">{m.name ?? "Member"}</b>
                      <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${TIER[m.tier].c}`}>{TIER[m.tier].l}</span>
                      <span className="block text-xs text-muted">
                        {[m.email, m.username ? `@${m.username}` : null, m.code ? `kode ${m.code}` : null, `daftar ${tgl(m.joined)}`, m.friends > 0 ? `mengajak ${m.friends}` : null].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="text-right text-xs">
                      <b className="block text-heading">{m.referrer ? `${m.referrer}${m.referrer_code ? ` (${m.referrer_code})` : ""}` : "Admin EClub"}</b>
                      <span className="text-muted">{m.status === "locked" && m.locked_days != null ? `Terkunci, sisa ${m.locked_days} hari` : MSTATUS[m.status]}</span>
                    </span>
                  </div>
                  <details className="mt-1">
                    <summary className="cursor-pointer text-xs font-semibold text-brand">Ganti pengajak</summary>
                    <RowReferrerForm memberId={m.id} current={m.referrer_code} />
                  </details>
                </li>
              ))}
            </ul>
          )}
          {members.total > 50 && (
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-muted">
                {mp * 50 + 1}–{Math.min(members.total, (mp + 1) * 50)} dari {members.total}
              </span>
              <span className="flex gap-2">
                {mp > 0 && <a href={`?mf=${mf}${mq ? `&mq=${encodeURIComponent(mq)}` : ""}&mp=${mp - 1}#member`} className="btn-ghost py-1.5">‹ Sebelumnya</a>}
                {(mp + 1) * 50 < members.total && <a href={`?mf=${mf}${mq ? `&mq=${encodeURIComponent(mq)}` : ""}&mp=${mp + 1}#member`} className="btn-ghost py-1.5">Berikutnya ›</a>}
              </span>
            </div>
          )}
        </section>
      )}
      {report && (
        <section className="card p-5 lg:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-bold text-heading">Laporan per affiliate</h2>
              <p className="mt-1 text-sm text-muted">Siapa mengajak siapa, jumlah orang per tingkat, hasil, dan saldo. Ketuk nama untuk melihat teman langsungnya.</p>
            </div>
            <form className="flex gap-2">
              <input name="q" defaultValue={q} placeholder="Cari nama atau kode" className="input w-48 py-1.5 text-sm" />
              <button className="btn-ghost py-1.5">Cari</button>
            </form>
          </div>
          {affs.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">{q ? "Tidak ada yang cocok." : "Belum ada affiliate."}</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {affs.map((a) => (
                <li key={a.id}>
                  <details className="rounded-xl border border-line">
                    <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
                      <span className="min-w-[180px] flex-1">
                        <b className="text-heading">{a.name ?? "Member"}</b> <span className="text-muted">({a.code ?? "-"})</span>
                        <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${a.plus ? "bg-gold-soft text-brand" : "bg-paper text-muted"}`}>{a.plus ? "Plus aktif" : "Tidak aktif"}</span>
                        <span className="block text-xs text-muted">
                          Tk1 {a.l1} · Tk2 {a.l2} · Tk3 {a.l3} orang{a.in_window > 0 ? ` · ${a.in_window} terkunci` : ""}{a.upline ? ` · diajak ${a.upline}${a.upline_code ? ` (${a.upline_code})` : ""}` : ""}
                        </span>
                      </span>
                      <b className="text-success">{rupiah(a.earned_total)}</b>
                    </summary>
                    <div className="border-t border-line p-3 text-sm">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <p className="rounded-lg bg-paper p-2.5 text-xs">
                          <b className="block text-heading">Hasil per tingkat</b>
                          Tk1 {rupiah(a.earned_l1)} · Tk2 {rupiah(a.earned_l2)} · Tk3 {rupiah(a.earned_l3)}
                        </p>
                        <p className="rounded-lg bg-paper p-2.5 text-xs">
                          <b className="block text-heading">Saldo</b>
                          Menunggu {rupiah(a.pending)} · Siap cair {rupiah(a.available)} · Diproses {rupiah(a.requested)} · Ditransfer {rupiah(a.paid)}
                        </p>
                      </div>
                      {a.whatsapp && <p className="mt-2 text-xs text-muted">WA {a.whatsapp}</p>}
                      {a.friends.length > 0 && (
                        <ul className="mt-2 divide-y divide-line">
                          {a.friends.map((f, i) => (
                            <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                              <span>
                                <b className="text-heading">{f.name ?? "Member"}</b> · daftar {tgl(f.joined)}
                                {f.sub > 0 && <span className="text-muted"> · mengajak {f.sub}</span>}
                                {f.by_admin && <span className="text-muted"> · dipasang admin</span>}
                              </span>
                              <span className={`rounded-full px-2 py-0.5 font-semibold ${f.bought ? "bg-success/10 text-success" : f.locked_days != null ? "bg-gold-soft text-heading" : "bg-paper text-muted"}`}>
                                {f.bought ? (f.plus ? "Sudah beli · Plus" : "Sudah beli") : f.by_admin ? "Tetap (admin)" : f.locked_days != null ? `Terkunci, sisa ${f.locked_days} hari` : "Kunci lepas"}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {report && report.recent.length > 0 && (
        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Komisi terbaru</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {report.recent.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="min-w-0">
                  <b className="text-heading">{r.earner ?? "Member"}</b>
                  <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${r.level > 1 ? "bg-gold-soft text-brand" : "bg-paper text-heading"}`}>{r.level > 1 ? `Bonus Bertumbuh tk. ${r.level}` : "Tingkat 1"}</span>
                  <span className="block text-xs text-muted">
                    dari {r.buyer ?? "Member"} · {PRODUCT_LABEL[r.product] ?? r.product} {rupiah(r.order_amount)} · {tgl(r.created_at)}
                  </span>
                </span>
                <b className={r.status === "cancelled" ? "text-muted line-through" : "text-success"}>{rupiah(r.amount)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!report && data.top.length > 0 && (
        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Affiliate teratas</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {data.top.map((t) => (
              <li key={t.code} className="flex justify-between py-2.5">
                <span>
                  <b className="text-heading">{t.name}</b> <span className="text-muted">({t.code}) · {t.referrals} teman</span>
                </span>
                <b className="text-success">{rupiah(t.earned)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
