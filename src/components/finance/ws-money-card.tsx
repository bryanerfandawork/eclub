import Link from "next/link";
import { getBooks, getPockets } from "@/lib/finance-server";
import { hasBook } from "@/lib/activity";
import { getBookRoutes, getNeedAcc, getWsMoney } from "@/lib/ws-money-server";
import { WsMoneyForm } from "@/components/team/task-money";

/**
 * Pengaturan Aktivitas › "Uang dari tugas" (SQL 070). Satu buku keuangan boleh dipakai beberapa aktivitas.
 * Tim hanya melihat nama kantong saat mengisi, tidak pernah saldo.
 */
export async function WsMoneyCard({ ws, kind, plus }: { ws: string; kind: string; plus: boolean }) {
  if (!hasBook(kind)) return null;
  const [books, pockets, money, routes, acc] = await Promise.all([getBooks(), getPockets(), getWsMoney(ws), getBookRoutes(), getNeedAcc(ws)]);
  const mine = books.filter((b) => b.status === "active" && (b.kind === "business" || b.kind === "fund") && (b.role === "owner" || b.role === "manager"));
  const list: { id: string; name: string; kind: string; pockets: { id: string; name: string }[]; routes?: { id: string; name: string }[] }[] = mine.map((b) => ({ id: b.id, name: b.name, kind: b.kind, pockets: pockets.filter((p) => p.book_id === b.id).map((p) => ({ id: p.id, name: p.name })), routes: routes?.filter((r) => r.book_id === b.id && r.live).map((r) => ({ id: r.id, name: r.name })) }));
  // Buku milik orang lain yang sudah terhubung tetap tampil namanya.
  if (money && !list.some((b) => b.id === money.book_id)) list.unshift({ id: money.book_id, name: money.book_name, kind: money.book_kind, pockets: money.pockets.map((p) => ({ id: p.id, name: p.name })) });
  return (
    <section className="card h-fit p-5" id="uang-tugas">
      <h2 className="font-bold text-heading">💰 Uang dari tugas</h2>
      <p className="mt-1 text-sm text-muted">
        Hubungkan ke buku keuangan (boleh buku yang sama dengan aktivitas lain). Saat tugas selesai, yang ditugaskan mengisi uang masuk/keluar. Tim juga bisa mengirim laporan uang terpisah tanpa tugas. Tim <b className="text-heading">tidak bisa melihat saldo</b> atau isi buku.
      </p>
      {list.length === 0 ? (
        <Link href="/keuangan/buku" className="btn-ghost mt-3 inline-flex">
          Buat buku keuangan usaha / kas bersama dulu ›
        </Link>
      ) : (
        <WsMoneyForm ws={ws} books={list} current={money?.book_id ?? null} ask={money?.ask ?? "must"} pocketIds={money?.pocket_ids ?? null} routeIds={money?.route_ids ?? null} needAcc={mine.some((b) => b.id === money?.book_id) ? acc : null} plus={plus} />
      )}
      {!plus && !money && (
        <Link href="/fitur-plus" className="mt-2 inline-block text-xs font-semibold text-brand">
          🔒 Fitur Plus · Lihat fitur Plus ›
        </Link>
      )}
    </section>
  );
}
