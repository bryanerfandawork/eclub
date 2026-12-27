import { PageHeader } from "@/components/ui";
import { DiaryApp } from "@/components/diary/diary-app";
import { aiConfigured } from "@/lib/ai";
import { getDiary } from "@/lib/diary-server";
import { getHajatCtx } from "@/lib/amalanku-server";
import { getAccount, isAdmin } from "@/lib/plans";

export const metadata = { title: "Diary" };

export default async function DiaryPage() {
  const [d, acc, ikhtiar] = await Promise.all([getDiary(), getAccount(), getHajatCtx()]);
  if (!d.status.ready) return <div className="card p-6 text-sm text-muted">Diary sedang disiapkan. Sebentar lagi bisa dipakai.</div>;
  const pro = aiConfigured() && (acc.tier === "pro" || isAdmin(acc.role));
  return (
    <>
      <PageHeader eyebrow="Ruang pribadi · Diary" title="Diary saya" desc="Tempat aman untuk bercerita, menggambar, dan menghias jurnal. Hanya Anda yang bisa membaca, kecuali Anda sendiri yang membagikan." />
      <DiaryApp ikhtiar={ikhtiar} status={d.status} entries={d.entries} flashback={d.flashback} full={d.full} pro={pro} ai={aiConfigured()} limit={d.limit} used={d.used} kLimit={d.kLimit} kUsed={d.kUsed} />
    </>
  );
}
