import { redirect } from "next/navigation";
import { Crown, Repeat, Users, Wallet } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { getAccount, isAdmin } from "@/lib/plans";
import { getCustomers, getMyOrders, getMyShop } from "@/lib/shop-server";
import { canShop } from "@/lib/shop-server";
import { NoAccess } from "@/components/shop/no-access";
import { rupiah } from "@/lib/format";
import { CustomerList } from "./customer-list";

export const metadata = { title: "Pelanggan · Bisnisku" };

export default async function PelangganPage() {
  const [{ ready, shop, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) redirect("/bisnis");
  if (access.owner ? !(account.plan === "plus" || isAdmin(account.role)) : !canShop(access, "kasir")) return access.owner ? <BizPitch /> : <NoAccess what="Pelanggan" />;
  const [customers, orders] = await Promise.all([getCustomers(1000), getMyOrders(500)]);
  if (customers === null) return <NeedSql n="057" />;
  const loyal = customers.filter((c) => c.visits >= 2).length;
  const members = customers.filter((c) => c.member_id).length;
  const avg = customers.length ? customers.reduce((n, c) => n + c.total_spent, 0) / customers.length : 0;
  const history = orders
    .filter((o) => o.customer_id && o.status === "done")
    .map((o) => ({ customer_id: o.customer_id as string, code: o.code, total: o.total, at: o.done_at ?? o.created_at, channel: o.channel ?? "online", items: o.items.map((i) => `${i.qty}x ${i.name}`).join(", ") }));
  return (
    <>
      <div className="mb-4">
        <p className="eyebrow">Bisnisku</p>
        <h1 className="text-2xl font-bold text-heading">Pelanggan</h1>
        <p className="mt-1 max-w-xl text-sm text-muted">Tercatat otomatis dari Kasir dan pesanan etalase yang selesai. Sapa pelanggan lama lewat WhatsApp supaya mereka kembali.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: Users, label: "Pelanggan", value: String(customers.length) },
          { icon: Repeat, label: "Belanja lagi (2x+)", value: customers.length ? `${loyal} (${Math.round((loyal / customers.length) * 100)}%)` : "0" },
          { icon: Crown, label: "Member EClub", value: String(members) },
          { icon: Wallet, label: "Rata-rata belanja", value: rupiah(Math.round(avg)) },
        ].map((s) => (
          <div key={s.label} className="card p-4">
            <s.icon className="h-5 w-5 text-gold" />
            <p className="mt-2 text-lg font-extrabold text-heading">{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
          </div>
        ))}
      </div>
      <CustomerList customers={customers} history={history} shopName={shop.name} shopSlug={shop.published ? shop.slug : null} />
    </>
  );
}
