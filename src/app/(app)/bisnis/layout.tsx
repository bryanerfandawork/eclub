import { BizTabs } from "@/components/shop/biz-tabs";
import { countNewOrders, getMyShop } from "@/lib/shop-server";

export default async function BizLayout({ children }: { children: React.ReactNode }) {
  const [{ shop }, n] = await Promise.all([getMyShop(), countNewOrders()]);
  return (
    <>
      {shop && <BizTabs newOrders={n} />}
      {children}
    </>
  );
}
