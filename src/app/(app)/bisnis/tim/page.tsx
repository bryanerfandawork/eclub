import { Info } from "@/components/info";
import Link from "next/link";
import { Go } from "@/components/go";
import { ChevronRight, UserCog, Users } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { NoAccess } from "@/components/shop/no-access";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { getMyShop } from "@/lib/shop-server";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL, TIER_LABEL, getTeamPeople, usesSlot } from "@/lib/biz-team";
import { removeOperator } from "@/app/actions/bisnis";
import { OperatorForm } from "./operator-form";

export const metadata = { title: "Tim · Bisnisku" };

export default async function TimBisnisPage() {
  const [{ ready, shop, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  if (!access.owner) return <NoAccess what="Tim" />;
  if (!(account.plan === "plus" || isAdmin(account.role))) return <BizPitch />;
  const supabase = await createClient();
  const [list, people, team, limit] = await Promise.all([
    supabase.rpc("shop_operator_list", { p_shop: shop.id }),
    shop.workspace_id ? supabase.rpc("shop_ws_people", { p_shop: shop.id }) : Promise.resolve({ data: [], error: null }),
    getTeamPeople(shop.id),
    getLimit("shop_crew_free"),
  ]);
  if (list.error) return <NeedSql n="098" />;
  const ops = (list.data ?? []) as { user_id: string; full_name: string | null; username: string | null; roles: string[] }[];
  const taken = new Set(ops.map((o) => o.username));
  const fromTeam = (team ?? []).filter((p) => p.username).map((p) => ({ username: p.username as string, full_name: p.full_name }));
  const base = team ? fromTeam : ((people.data ?? []) as { full_name: string | null; username: string }[]);
  const pick = base.filter((p) => !taken.has(p.username)).map((p) => ({ username: p.username, name: p.full_name || p.username }));
  const used = (team ?? []).filter(usesSlot).length;
  return (
    <>
      <PageHeader eyebrow={shop.name} title="Tim bisnis" desc="Semua anggota Aktivitas yang terhubung ada di sini. Ketuk orangnya untuk memberi tugas atau peran. Mereka bekerja dengan akun EClub masing-masing." />
      <div className="grid gap-5 lg:grid-cols-2">
        {team ? (
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-bold text-heading"><Users className="h-4 w-4 text-gold" /> Anggota tim ({team.length})</h2>
            <p className="mt-1 text-xs text-muted">
              Akun gratis yang ikut bekerja: <b className="text-heading">{used}{limit === null ? "" : ` / ${limit}`}</b>. Anggota Plus & Pro AI tidak dihitung.
            </p>
            {team.length ? (
              <ul className="mt-3 divide-y divide-line">
                {team.map((p) => (
                  <li key={p.user_id}>
                    <Link href={`/bisnis/tim/${p.user_id}`} className="flex items-center gap-3 py-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-bold text-brand">{(p.full_name || p.username || "?").slice(0, 1).toUpperCase()}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-sm font-semibold text-heading">
                          {p.full_name || p.username}
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${p.tier === "free" ? "bg-paper text-muted" : "bg-gold/15 text-gold"}`}>{TIER_LABEL[p.tier] ?? p.tier}</span>
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {[p.ws_names.join(", ") || "Bukan anggota aktivitas terhubung", p.roles.map((r) => ROLE_LABEL[r] ?? r).join(", "), p.open_tasks ? `${p.open_tasks} tugas berjalan` : ""].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl bg-paper p-4 text-sm text-muted">
                Belum ada anggota. Hubungkan Aktivitas tim (produksi, marketing, dll.) di <Link href="/bisnis/terhubung" className="font-semibold text-brand">Bisnis terhubung</Link>, nanti semua anggotanya muncul di sini.
              </p>
            )}
          </section>
        ) : (
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-bold text-heading"><UserCog className="h-4 w-4 text-gold" /> Operator ({ops.length})</h2>
            {ops.length ? (
              <ul className="mt-3 divide-y divide-line">
                {ops.map((o) => (
                  <li key={o.user_id} className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-heading">{o.full_name || o.username}</span>
                      <span className="block text-xs text-muted">@{o.username} · {o.roles.map((r) => ROLE_LABEL[r] ?? r).join(", ")}</span>
                    </span>
                    <form action={removeOperator} data-confirm={`Yakin hapus ${o.full_name || o.username} dari operator?`}>
                      <input type="hidden" name="user_id" value={o.user_id} />
                      <button className="text-xs font-semibold text-danger">Hapus</button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl bg-paper p-4 text-sm text-muted">Belum ada operator. Tambahkan karyawan.</p>
            )}
            <p className="mt-3 text-xs text-muted">Ubah peran: simpan lagi username yang sama dengan peran baru.</p>
          </section>
        )}
        <section className="card p-5">
          <h2 className="font-bold text-heading">Tambah operator<Info>Operator bisa membuka kasir, stok, laporan, atau gaji bisnis ini dari HP sendiri. Peran Produk: boleh mengajukan tambah atau hapus produk, dan baru berlaku setelah Anda ACC. Untuk tugas biasa (produksi, posting, antar barang), cukup ketuk orangnya di daftar tim.</Info></h2>
          <div className="mt-3"><OperatorForm people={pick} /></div>
          {!shop.workspace_id && !team?.length && <p className="mt-3 text-xs text-muted">Tip: hubungkan Aktivitas tim di <Link href="/bisnis/terhubung" className="font-semibold text-brand">Bisnis terhubung</Link> supaya anggota tim bisa dipilih sekali ketuk.</p>}
          <p className="mt-2 text-xs text-muted">Uang dari kasir operator masuk ke kantong yang Anda pilih di Pengaturan toko. Pilih kantong di <b>buku usaha</b> (bukan pribadi) supaya tercatat; operator tidak bisa melihat saldo.</p>
        </section>
      </div>
    </>
  );
}
