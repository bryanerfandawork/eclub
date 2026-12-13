import { PageHeader } from "@/components/ui";
import { getAvatarState } from "@/lib/avatar-server";
import { AvatarForm } from "./form";

export const metadata = { title: "Teman Tumbuh" };

export default async function AvatarPage() {
  const st = await getAvatarState();
  return (
    <>
      <PageHeader eyebrow="Teman Tumbuh" title={`Ubah tampilan ${st.avatar.name}`} />
      <p className="-mt-2 mb-5 max-w-xl text-sm text-muted">
        Teman Tumbuh ikut senang setiap Anda mengisi laporan harian di Hari ini, dan lesu kalau seharian belum diisi. Atur tampilannya supaya terasa milik Anda.
      </p>
      {!st.ready && <p className="mb-4 rounded-2xl bg-gold-soft px-4 py-3 text-sm text-heading">Pengaturan avatar belum bisa disimpan: admin perlu menjalankan SQL 081.</p>}
      <AvatarForm init={st.avatar} full={st.full} />
    </>
  );
}
