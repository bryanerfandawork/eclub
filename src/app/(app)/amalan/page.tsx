import { PageHeader } from "@/components/ui";
import { AmalanPlay } from "@/components/amalan/amalan-play";
import { getAvatarState } from "@/lib/avatar-server";
import { getAmalanState } from "@/lib/amalan-server";
import { getMe } from "@/lib/me";
import { getLimit } from "@/lib/plans";
import { aiConfigured } from "@/lib/ai";
import { isDemoMode } from "@/lib/supabase/config";

export const metadata = { title: "Doa & Afirmasi" };

export default async function AmalanPage() {
  const [av, st, me, aiLimit] = await Promise.all([getAvatarState(), getAmalanState(), isDemoMode ? Promise.resolve({ user: null, row: null }) : getMe(), getLimit("ai_messages")]);
  const first = (isDemoMode ? "Nisa" : me.row?.full_name ?? me.user?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  return (
    <>
      <PageHeader eyebrow="Taman Tumbuh" title={st.mode === "umum" ? "Afirmasi" : "Doa & Afirmasi"} desc={`Ucapkan ${st.mode === "umum" ? "kalimat positif" : "dzikir, doa, atau afirmasi"}. Setiap ucapan, ${av.avatar.name} ikut bermain. Selesai = Amalan Baik tercatat + poin.`} />
      {!st.ready && <p className="mb-4 rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">Permainan sudah bisa dicoba. Pencatatan Amalan Baik aktif setelah admin menjalankan SQL 100.</p>}
      <AmalanPlay mode={st.mode} a={av.avatar} first={first} full={st.full} limit={st.limit} playedToday={st.playedToday} tasks={st.tasks} dreams={st.dreams} report={st.report} ai={!aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on"} />
    </>
  );
}
