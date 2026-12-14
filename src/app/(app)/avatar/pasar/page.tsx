import { PageHeader } from "@/components/ui";
import { getAvatarState } from "@/lib/avatar-server";
import { getAvatarShop, getMarket } from "@/lib/game-server";
import { MarketView } from "./market";

export const metadata = { title: "Pasar Koleksi" };

export default async function MarketPage() {
  const [st, shop, market] = await Promise.all([getAvatarState(), getAvatarShop(), getMarket()]);
  return (
    <>
      <PageHeader eyebrow="Taman Tumbuh" title="Pasar Koleksi" desc="Jual-beli barang koleksi antar member dengan poin. Penjual menerima 90%. Poin tidak bisa dibeli dengan uang." />
      <MarketView a={st.avatar} shop={shop} market={market} />
    </>
  );
}
