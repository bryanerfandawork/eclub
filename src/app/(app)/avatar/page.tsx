import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { getAvatarState } from "@/lib/avatar-server";
import { getAvatarShop, getGrowth } from "@/lib/game-server";
import { getFaith } from "@/lib/ikhtiar-server";
import { AvatarForm } from "./form";

export const metadata = { title: "Teman Tumbuh" };

export default async function AvatarPage() {
  const [st, shop, g, faith] = await Promise.all([getAvatarState(), getAvatarShop(), getGrowth(), getFaith()]);
  return (
    <>
      <PageHeader eyebrow="Teman Tumbuh" title={`Ubah tampilan ${st.avatar.name}`} />
      <p className="-mt-2 mb-5 max-w-xl text-sm text-muted">
        Teman Tumbuh ikut senang setiap Anda mengisi laporan harian di Hari ini, dan lesu kalau seharian belum diisi. Atur tampilannya supaya terasa milik Anda.
      </p>
      {!st.ready && <p className="mb-4 rounded-2xl bg-gold-soft px-4 py-3 text-sm text-heading">Pengaturan avatar belum bisa disimpan: admin perlu menjalankan SQL 081.</p>}
      <Link href="/avatar/toko" className="mb-5 flex items-center justify-between rounded-2xl border border-gold/50 bg-gold-soft/40 px-4 py-3 text-sm font-semibold text-heading hover:bg-gold-soft">
        🛍️ Toko Avatar: topi, kacamata & barang lucu dari poin <span className="text-brand">Buka ›</span>
      </Link>
      <AvatarForm hijabOk={!faith || faith === "islam" || st.owned.includes("style_hijab")} init={st.avatar} owned={st.owned} points={shop.balance} scale={g.scale} />
    </>
  );
}
