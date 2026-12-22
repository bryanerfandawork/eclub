import { redirect } from "next/navigation";
import { getOldYear } from "@/lib/dream-pace-server";

/** Alamat lama Tantangan Tahunan / Wujudkan mimpi: sekarang di halaman mimpinya. */
export default async function MimpiLamaPage() {
  const old = await getOldYear();
  redirect(old ? `/goals/${old.dream_id}` : "/goals");
}
