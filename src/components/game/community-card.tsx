import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { latestPosts, type MiniPost } from "@/lib/community";
import { communityWaUrl, getSettings } from "@/lib/plans";

const KIND: Record<string, string> = { cerita: "💬", menang: "🎉", tanya: "❓", insight: "💡" };

/** 3 obrolan terbaru dari ruang diskusi member, di Linimasa. */
export async function CommunityTalk() {
  const [posts, settings] = await Promise.all([latestPosts(3).catch(() => []), getSettings().catch(() => ({}) as Record<string, unknown>)]);
  return <CommunityCard posts={posts} waUrl={communityWaUrl(settings)} />;
}

/** Rekap singkat di Taman: 2 obrolan terbaru, satu baris saja. Ruangnya sama, yang lengkap tetap di Aktivitas › Diskusi (Ridha, 1 Jan 2027). */
export async function TalkRecap() {
  const posts = await latestPosts(2).catch(() => []);
  return (
    <section id="obrolan" className="card scroll-mt-24 px-4 py-3" aria-label="Obrolan member">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-heading">💬 Obrolan member</h2>
        <Link href="/komunitas" className="text-xs font-bold text-brand">Buka diskusi ›</Link>
      </div>
      {posts.length ? (
        <ul className="divide-y divide-line">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/komunitas/${p.id}`} className="flex min-h-11 items-center gap-2 text-sm">
                <span aria-hidden>{KIND[p.kind] ?? "💬"}</span>
                <span className="min-w-0 flex-1 truncate text-ink"><b className="text-heading">{(p.author_name || "Member").split(" ")[0]}</b> {p.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pb-1 text-sm text-muted">Belum ada obrolan. Jadilah yang pertama menyapa!</p>
      )}
    </section>
  );
}

function CommunityCard({ posts, waUrl }: { posts: MiniPost[]; waUrl: string | null }) {
  return (
    <section id="komunitas" className="card scroll-mt-24 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-heading">💬 Ruang diskusi member</h2>
        <Link href="/komunitas" className="text-xs font-semibold text-brand">Buka ›</Link>
      </div>
      {posts.length ? (
        <ul className="mt-3 space-y-2">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/komunitas/${p.id}`} className="flex gap-2 rounded-xl bg-paper px-3 py-2 text-xs hover:bg-gold-soft/40">
                <span>{KIND[p.kind] ?? "💬"}</span>
                <span className="min-w-0 flex-1">
                  <b className="text-heading">{(p.author_name || "Member").split(" ")[0]}</b> <span className="line-clamp-2 text-ink">{p.body}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">Belum ada obrolan. Jadilah yang pertama menyapa!</p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold">
        <Link href="/komunitas" className="flex items-center justify-center gap-1 rounded-full bg-brand py-2 text-white">
          Tulis cerita <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        {waUrl ? (
          <a href={waUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center rounded-full border border-line py-2 text-heading">🟢 Grup WhatsApp</a>
        ) : (
          <Link href="/event" className="flex items-center justify-center rounded-full border border-line py-2 text-heading">📅 Event EClub</Link>
        )}
      </div>
    </section>
  );
}
