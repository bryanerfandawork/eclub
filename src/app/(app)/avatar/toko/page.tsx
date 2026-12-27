import { PageHeader } from "@/components/ui";
import { getAvatarState } from "@/lib/avatar-server";
import { getAvatarShop } from "@/lib/game-server";
import { getFaith } from "@/lib/ikhtiar-server";
import { ShopView } from "./shop";

export const metadata = { title: "Toko Avatar" };

export default async function AvatarShopPage() {
  const [st, shop, faith] = await Promise.all([getAvatarState(), getAvatarShop(), getFaith()]);
  return (
    <>
      <PageHeader eyebrow="Taman Tumbuh" title="Toko Avatar" desc={`Tukar poin dari laporan harian & misi dengan barang lucu untuk ${st.avatar.name}. Coba dulu sebelum menukar.`} />
      <ShopView islam={!faith || faith === "islam"} a={st.avatar} shop={shop} />
    </>
  );
}
