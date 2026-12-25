import { BizTabs } from "@/components/shop/biz-tabs";
import { countNewOrders, getMyShop } from "@/lib/shop-server";
import { getAccount, isAdmin } from "@/lib/plans";
import { getShopDebtBook } from "@/lib/payroll-server";
import { lowStock } from "@/lib/shop";

export default async function BizLayout({ children }: { children: React.ReactNode }) {
  const [{ shop, products, access, shops }, n, account] = await Promise.all([getMyShop(), countNewOrders(), getAccount()]);
  const debtBook = shop && access.owner ? await getShopDebtBook(shop.id) : null;
  // Tombol "Tambah bisnis" untuk pemilik Plus/admin; batasnya dicek saat menyimpan (Admin > Paket, fitur shop_multi).
  const canAdd = shops.some((x) => x.mine) && (account.plan === "plus" || isAdmin(account.role));
  return (
    <>
      {shop && (
        <BizTabs
          newOrders={n}
          lowStock={products.filter(lowStock).length}
          owner={access.owner}
          perms={access.perms}
          shops={shops.map((x) => ({ id: x.id, name: x.name, mine: x.mine }))}
          activeId={shop.id}
          canAdd={canAdd}
          debtBook={debtBook}
        />
      )}
      {children}
    </>
  );
}
