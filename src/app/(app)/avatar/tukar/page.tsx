import { PageHeader } from "@/components/ui";
import { getAvatarState } from "@/lib/avatar-server";
import { getAvatarShop, getMarket } from "@/lib/game-server";
import { MarketView } from "./market";

export const metadata = { title: "Tukar Koleksi" };

export default async function MarketPage() {
  const [st, shop, market] = await Promise.all([getAvatarState(), getAvatarShop(), getMarket()]);
  return (
    <>
      <PageHeader eyebrow="Taman Tumbuh" title="Tukar Koleksi" desc="Tawarkan barang koleksimu dan tukar dengan milik member lain memakai poin. Pemilik barang menerima 90% poinnya." />
      <MarketView a={st.avatar} shop={shop} market={market} />
    </>
  );
}
