import { BizTabs } from "@/components/shop/biz-tabs";
import { countNewOrders, getMyShop } from "@/lib/shop-server";
import { lowStock } from "@/lib/shop";

export default async function BizLayout({ children }: { children: React.ReactNode }) {
  const [{ shop, products }, n] = await Promise.all([getMyShop(), countNewOrders()]);
  return (
    <>
      {shop && <BizTabs newOrders={n} lowStock={products.filter(lowStock).length} />}
      {children}
    </>
  );
}
