import { Go } from "@/components/go";
import { getOldYear } from "@/lib/dream-pace-server";

/** Alamat lama Tantangan Tahunan / Wujudkan mimpi: sekarang di halaman mimpinya. */
export default async function MimpiLamaPage() {
  const old = await getOldYear();
  return <Go to={old ? `/goals/${old.dream_id}` : "/goals"} />;
}
