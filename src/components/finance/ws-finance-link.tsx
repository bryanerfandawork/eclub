import Link from "next/link";
import { getBooks } from "@/lib/finance-server";
import { hasBook } from "@/lib/activity";
import { getWsMoney } from "@/lib/ws-money-server";

/** Aktivitas (perusahaan, komunitas, pengajian, …) ↔ buku keuangan usaha / uang titipan (SQL 029/035). Hanya tampil untuk yang punya akses ke buku itu. */
export async function WsFinanceLink({ ws, kind, owner }: { ws: string; kind: string; owner: boolean }) {
  if (!hasBook(kind)) return null;
  const [all, money] = await Promise.all([getBooks(), getWsMoney(ws)]);
  const books = all.filter((b) => b.status === "active" && b.kind !== "family");
  // Satu buku bisa dipakai beberapa aktivitas (SQL 070). Chip hanya untuk yang memang anggota buku itu.
  const linked = books.find((b) => b.id === money?.book_id) ?? books.find((b) => b.workspace_id === ws);
  if (linked)
    return (
      <Link href={`/keuangan?b=${linked.id}`} className="mt-2 mr-2 inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-brand">
        💰 {linked.kind === "fund" ? "Kas bersama" : "Keuangan usaha"}: {linked.name} ›
      </Link>
    );
  if (!owner || (kind === "company" && !books.some((b) => b.mine))) return null;
  return (
    <Link href={`/tim/${ws}?tab=pengaturan#uang-tugas`} className="mt-2 mr-2 inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-muted hover:text-brand">
      💰 {kind === "company" ? "Hubungkan ke buku keuangan usaha" : "Catat kas / iuran / infaq bersama"} ›
    </Link>
  );
}
