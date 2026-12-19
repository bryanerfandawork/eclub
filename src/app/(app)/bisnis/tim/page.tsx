import Link from "next/link";
import { redirect } from "next/navigation";
import { UserCog } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { NoAccess } from "@/components/shop/no-access";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMyShop } from "@/lib/shop-server";
import { createClient } from "@/lib/supabase/server";
import { removeOperator } from "@/app/actions/bisnis";
import { OperatorForm } from "./operator-form";

export const metadata = { title: "Tim · Bisnisku" };

const ROLE_LABEL: Record<string, string> = { kasir: "Kasir", stok: "Stok", laporan: "Laporan", gaji: "Gaji" };

export default async function TimBisnisPage() {
  const [{ ready, shop, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) redirect("/bisnis");
  if (!access.owner) return <NoAccess what="Tim" />;
  if (!(account.plan === "plus" || isAdmin(account.role))) return <BizPitch />;
  const supabase = await createClient();
  const [list, people] = await Promise.all([
    supabase.rpc("shop_operator_list", { p_shop: shop.id }),
    shop.workspace_id ? supabase.rpc("shop_ws_people", { p_shop: shop.id }) : Promise.resolve({ data: [], error: null }),
  ]);
  if (list.error) return <NeedSql n="098" />;
  const ops = (list.data ?? []) as { user_id: string; full_name: string | null; username: string | null; roles: string[] }[];
  const taken = new Set(ops.map((o) => o.username));
  const pick = ((people.data ?? []) as { full_name: string | null; username: string }[]).filter((p) => !taken.has(p.username)).map((p) => ({ username: p.username, name: p.full_name || p.username }));
  return (
    <>
      <PageHeader eyebrow={shop.name} title="Tim bisnis" desc="Karyawan bekerja dengan akun EClub masing-masing (boleh akun gratis). Anda tetap memantau semuanya." />
      <div className="grid gap-5 lg:grid-cols-2">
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
            <p className="mt-3 rounded-xl bg-paper p-4 text-sm text-muted">Belum ada operator. Tambahkan karyawan supaya mereka bisa menjalankan kasir atau stok dari HP sendiri.</p>
          )}
          <p className="mt-3 text-xs text-muted">Ubah peran: simpan lagi username yang sama dengan peran baru.</p>
        </section>
        <section className="card p-5">
          <h2 className="font-bold text-heading">Tambah operator</h2>
          <div className="mt-3"><OperatorForm people={pick} /></div>
          {!shop.workspace_id && <p className="mt-3 text-xs text-muted">Tip: hubungkan Aktivitas tim di <Link href="/bisnis/toko" className="font-semibold text-brand">Pengaturan toko</Link> supaya anggota tim bisa dipilih sekali ketuk.</p>}
          <p className="mt-2 text-xs text-muted">Uang dari kasir operator masuk ke kantong yang Anda pilih di Pengaturan toko. Pilih kantong di <b>buku usaha</b> (bukan pribadi) supaya tercatat; operator tidak bisa melihat saldo.</p>
        </section>
      </div>
    </>
  );
}
