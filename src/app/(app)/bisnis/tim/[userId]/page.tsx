import Link from "next/link";
import { notFound } from "next/navigation";
import { Go } from "@/components/go";
import { ClipboardList, UserCog } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { NoAccess } from "@/components/shop/no-access";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { getMyShop } from "@/lib/shop-server";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/format";
import { ROLE_LABEL, TIER_LABEL, getTeamPeople, usesSlot } from "@/lib/biz-team";
import { releaseCrew } from "@/app/actions/bisnis-tim";
import { OperatorForm } from "../operator-form";
import { GiveTaskForm } from "./give-task-form";

export const metadata = { title: "Anggota tim · Bisnisku" };

type Task = { id: string; workspace_id: string; title: string; status: string; due_date: string | null };

export default async function AnggotaTimPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const [{ ready, shop, access }, account, limit] = await Promise.all([getMyShop(), getAccount(), getLimit("shop_crew_free")]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  if (!access.owner) return <NoAccess what="Tim" />;
  if (!(account.plan === "plus" || isAdmin(account.role))) return <BizPitch />;
  const team = await getTeamPeople(shop.id);
  if (!team) return <NeedSql n="134" />;
  const p = team.find((x) => x.user_id === userId);
  if (!p) notFound();
  const supabase = await createClient();
  const { data } = p.ws_ids.length
    ? await supabase.from("ws_tasks").select("id, workspace_id, title, status, due_date").in("workspace_id", p.ws_ids).eq("assignee_id", p.user_id).in("status", ["open", "review"]).eq("archived", false).order("due_date", { ascending: true, nullsFirst: false }).limit(30)
    : { data: [] };
  const tasks = (data ?? []) as Task[];
  const wsName = new Map(p.ws_ids.map((id, i) => [id, p.ws_names[i]]));
  const used = team.filter(usesSlot).length;
  const full = p.tier === "free" && !usesSlot(p) && limit !== null && used >= limit;
  const name = p.full_name || p.username || "Anggota";
  const today = todayJakarta();
  return (
    <>
      <PageHeader eyebrow={`${shop.name} · Tim`} title={name} desc={`${TIER_LABEL[p.tier] ?? p.tier}${p.username ? ` · @${p.username}` : ""}${p.ws_names.length ? ` · ${p.ws_names.join(", ")}` : ""}`} />
      <p className="mb-4 text-sm"><Link href="/bisnis/tim" className="font-semibold text-brand">← Semua anggota tim</Link></p>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><ClipboardList className="h-4 w-4 text-gold" /> Beri tugas</h2>
          {!p.ws_ids.length ? (
            <p className="mt-3 rounded-xl bg-paper p-4 text-sm text-muted">{name} bukan anggota Aktivitas yang terhubung ke bisnis ini. Undang dia ke salah satu aktivitasnya dulu.</p>
          ) : full ? (
            <p className="mt-3 rounded-xl bg-paper p-4 text-sm text-muted">Kuota akun gratis di tim bisnis ini sudah penuh ({used} / {limit}). Ajak {name} upgrade ke Plus, lepas anggota gratis lain, atau naik ke Pro AI supaya kuotanya lebih banyak. Batas ini diatur di Paket.</p>
          ) : (
            <div className="mt-3">
              <GiveTaskForm user={p.user_id} acts={p.ws_ids.map((id, i) => ({ id, name: p.ws_names[i] }))} today={today} />
              {p.tier === "free" && !usesSlot(p) && limit !== null && <p className="mt-2 text-xs text-muted">{name} akun gratis: memakai 1 dari {limit} kuota akun gratis bisnis ini (terpakai {used}).</p>}
            </div>
          )}
          <h3 className="mt-5 text-sm font-bold text-heading">Tugas berjalan ({tasks.length})</h3>
          {tasks.length ? (
            <ul className="mt-2 divide-y divide-line">
              {tasks.map((t) => (
                <li key={t.id}>
                  <Link href={`/tim/${t.workspace_id}/tugas/${t.id}`} className="flex items-center gap-2 py-2.5 text-sm">
                    <span className="min-w-0 flex-1 truncate font-semibold text-heading">{t.title}</span>
                    <span className={`shrink-0 text-xs ${t.due_date && t.due_date < today ? "font-bold text-danger" : "text-muted"}`}>
                      {t.status === "review" ? "Menunggu ACC" : t.due_date ? `s.d. ${t.due_date.slice(8, 10)}/${t.due_date.slice(5, 7)}` : ""} · {wsName.get(t.workspace_id)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">Belum ada tugas yang berjalan.</p>
          )}
        </section>
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><UserCog className="h-4 w-4 text-gold" /> Peran di bisnis</h2>
          <p className="mt-1 text-xs text-muted">{p.roles.length ? `Sekarang: ${p.roles.map((r) => ROLE_LABEL[r] ?? r).join(", ")}.` : "Belum punya peran."} Peran membuka kasir, stok, laporan, produk, atau gaji dari HP {name}.</p>
          {p.username ? (
            full && !p.roles.length ? null : <div className="mt-3"><OperatorForm people={[]} initial={{ username: p.username, roles: p.roles }} /></div>
          ) : (
            <p className="mt-3 text-sm text-muted">Orang ini belum punya username EClub.</p>
          )}
          {(p.roles.length > 0 || p.crew) && (
            <form action={releaseCrew} data-confirm={`Yakin lepas ${name} dari tim bisnis? Perannya dicabut; tugas yang sudah ada tetap.`} className="mt-4 border-t border-line pt-3">
              <input type="hidden" name="user_id" value={p.user_id} />
              <button className="text-xs font-semibold text-danger">Lepas dari tim bisnis{p.tier === "free" ? " (kuota akun gratis kosong lagi)" : ""}</button>
            </form>
          )}
        </section>
      </div>
    </>
  );
}
