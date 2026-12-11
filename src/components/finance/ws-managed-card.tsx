import Link from "next/link";
import { getBooks } from "@/lib/finance-server";
import { setBookManaged } from "@/app/actions/finance-books";
import { PendingButton } from "@/components/pending-button";

/** Pengaturan Aktivitas: "Saya hanya mengelola, bukan pemilik usaha ini" untuk buku Usaha yang terhubung (milik saya). Data tetap satu: fin_books.managed_only. */
export async function WsManagedCard({ ws }: { ws: string }) {
  const book = (await getBooks()).find((b) => b.status === "active" && b.kind === "business" && b.mine && b.workspace_id === ws);
  if (!book) return null;
  const on = !!book.managed;
  return (
    <section className="card h-fit p-5">
      <h2 className="font-bold text-heading">💰 Uang usaha ini</h2>
      <p className="mt-1 text-sm text-muted">
        Terhubung ke buku <b className="text-heading">{book.name}</b>.{" "}
        {on ? (
          <>Saat ini: <b className="text-heading">Saya hanya mengelola</b>. Uangnya tidak dihitung ke kekayaan Anda dan tidak bisa untuk tabungan mimpi. Laba rugi tetap ada.</>
        ) : (
          <>Saat ini: <b className="text-heading">usaha milik saya</b>. Uangnya ikut dihitung ke kekayaan Anda.</>
        )}
      </p>
      <form action={setBookManaged} className="mt-3">
        <input type="hidden" name="id" value={book.id} />
        <input type="hidden" name="managed_only" value={on ? "0" : "1"} />
        <PendingButton className="btn-ghost">{on ? "Ubah: ini usaha milik saya" : "Saya hanya mengelola, bukan pemilik"}</PendingButton>
      </form>
      <Link href={`/keuangan/buku#${book.id}`} className="mt-2 inline-block text-xs font-semibold text-muted hover:text-brand">
        Pengaturan buku lainnya ›
      </Link>
    </section>
  );
}
